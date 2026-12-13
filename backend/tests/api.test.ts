import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { sanitizeRepoFilePath } from '../src/services/github/githubApiService';
import {
  chunkSourceCode,
  isAllowedSourceFile,
  redactSecrets,
} from '../src/services/rag/codeChunker';
import { lexicalSearchChunks } from '../src/services/rag/lexicalRetriever';

const app = createApp();
const DEMO_AUTH = { Authorization: 'Bearer demo-test-user' };

describe('OpenSource Compass Backend API & Services', () => {
  it('returns health status and integration flags', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.integrations).toHaveProperty('aiProvider');
  });

  it('enforces authentication on private routes', async () => {
    const res = await request(app).get('/api/profile');
    expect(res.status).toBe(401);
  });

  it('retrieves and updates developer profile in demo persistence mode', async () => {
    const updateRes = await request(app)
      .put('/api/profile')
      .set(DEMO_AUTH)
      .send({
        programmingLanguages: ['TypeScript', 'Python'],
        frameworks: ['React', 'Express'],
        experienceLevel: 'intermediate',
        declaredSkills: ['TypeScript', 'React', 'REST APIs'],
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.programmingLanguages).toContain('TypeScript');

    const getRes = await request(app).get('/api/profile').set(DEMO_AUTH);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.profile.frameworks).toContain('Express');
  });

  it('calculates explainable issue match scores normalized between 0 and 100', async () => {
    const res = await request(app)
      .post('/api/recommendations/match')
      .set(DEMO_AUTH)
      .send({
        issue: {
          id: 101,
          number: 42,
          title: 'Fix TypeScript REST API validation error in Express middleware',
          body: 'Add unit tests and fix request schema validation using TypeScript.',
          labels: ['bug', 'good first issue'],
          commentsCount: 2,
          repositoryFullName: 'example/api-service',
          repositoryLanguage: 'TypeScript',
          repositoryTopics: ['typescript', 'express', 'rest-api'],
        },
      });

    expect(res.status).toBe(200);
    const breakdown = res.body.data;
    expect(breakdown.overallScore).toBeGreaterThanOrEqual(0);
    expect(breakdown.overallScore).toBeLessThanOrEqual(100);
    expect(breakdown.matchingSkills.length).toBeGreaterThan(0);
    expect(breakdown.disclaimer).toContain('not a scientifically validated prediction');
  });

  it('supports full contribution tracker CRUD lifecycle', async () => {
    const createRes = await request(app)
      .post('/api/contributions')
      .set(DEMO_AUTH)
      .send({
        repositoryName: 'expressjs/express',
        issueNumber: 5920,
        issueTitle: 'Improve router parameter error handling',
        issueUrl: 'https://github.com/expressjs/express/issues/5920',
        status: 'Planned',
        notes: 'Initial investigation',
      });

    expect(createRes.status).toBe(201);
    const id = createRes.body.data.documentId;

    const updateRes = await request(app)
      .put(`/api/contributions/${id}`)
      .set(DEMO_AUTH)
      .send({ status: 'In Progress', notes: 'Working on reproduction test' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.status).toBe('In Progress');

    const listRes = await request(app).get('/api/contributions').set(DEMO_AUTH);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.contributions.some((c: any) => c.documentId === id)).toBe(true);

    const delRes = await request(app).delete(`/api/contributions/${id}`).set(DEMO_AUTH);
    expect(delRes.status).toBe(200);
  });

  it('generates AI explain-code, tests, and PR descriptions via MockAIProvider fallback', async () => {
    const prevProvider = env.AI_PROVIDER;
    env.AI_PROVIDER = 'mock';
    try {
      const explainRes = await request(app)
        .post('/api/ai/explain-code')
        .set(DEMO_AUTH)
        .send({
          filePath: 'src/auth.ts',
          code: 'export function verifyToken(t: string) { return Boolean(t); }',
          question: 'What does this function do?',
        });
      expect(explainRes.status).toBe(200);
      expect(explainRes.body.data.isDemoResponse).toBe(true);

      const testsRes = await request(app)
        .post('/api/ai/generate-tests')
        .set(DEMO_AUTH)
        .send({
          filePath: 'src/auth.ts',
          code: 'export function verifyToken(t: string) { return Boolean(t); }',
          framework: 'Vitest',
        });
      expect(testsRes.status).toBe(200);
      expect(testsRes.body.data.testCode).toContain('verifyToken');

      const prRes = await request(app)
        .post('/api/ai/generate-pr-description')
        .set(DEMO_AUTH)
        .send({
          repositoryFullName: 'demo/repo',
          issueNumber: 12,
          issueTitle: 'Add token guard',
          changesSummary: 'Added null guard to verifyToken',
        });
      expect(prRes.status).toBe(200);
      expect(prRes.body.data.body).toContain('Fixes #12');
    } finally {
      env.AI_PROVIDER = prevProvider;
    }
  });

  it('enforces RAG security filters, secret redaction, path traversal protection, and lexical search', () => {
    expect(isAllowedSourceFile('.env.local').allowed).toBe(false);
    expect(isAllowedSourceFile('node_modules/react/index.js').allowed).toBe(false);
    expect(isAllowedSourceFile('logo.png').allowed).toBe(false);
    expect(isAllowedSourceFile('src/services/auth.ts', 2048).allowed).toBe(true);

    expect(() => sanitizeRepoFilePath('../../etc/passwd')).toThrow();
    expect(sanitizeRepoFilePath('/src/index.ts')).toBe('src/index.ts');

    const redacted = redactSecrets('const token = "ghp_1234567890abcdefghij123456";');
    expect(redacted).toContain('[REDACTED_GITHUB_TOKEN]');

    const chunks = chunkSourceCode({
      repository: 'org/repo',
      branch: 'main',
      filePath: 'src/validator.ts',
      content: 'export function validateEmail(email: string) {\n  return email.includes("@");\n}',
    });
    expect(chunks.length).toBe(1);
    expect(chunks[0].symbolName).toBe('validateEmail');

    const hits = lexicalSearchChunks(chunks, 'validateEmail email', 3);
    expect(hits.length).toBe(1);
    expect(hits[0].filePath).toBe('src/validator.ts');
  });

  it('answers free-form AI chat questions grounded in indexed RAG chunks and profile context', async () => {
    const prevProvider = env.AI_PROVIDER;
    env.AI_PROVIDER = 'mock';
    try {
      const chatRes = await request(app)
        .post('/api/ai/chat')
        .set(DEMO_AUTH)
        .send({
          question: 'What repository and issue should I work on and how do I start?',
          issueTitle: 'Add email validation helper',
          issueBody: 'Validate email format in src/validator.ts',
          history: [{ role: 'user', content: 'Hi' }],
        });
      expect(chatRes.status).toBe(200);
      expect(chatRes.body.data.answer).toBeTruthy();
      expect(chatRes.body.data.isDemoResponse).toBe(true);
    } finally {
      env.AI_PROVIDER = prevProvider;
    }
  });
});
