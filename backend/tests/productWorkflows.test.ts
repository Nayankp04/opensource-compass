import axios from 'axios';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { groqIntelligenceService } from '../src/services/ai/groqIntelligenceService';
import { githubApiService } from '../src/services/github/githubApiService';

const app = createApp();

function makeMockRepo(overrides: Record<string, any> = {}) {
  return {
    id: 1001,
    name: 'compass-sample-api',
    full_name: 'demo-org/compass-sample-api',
    owner: { login: 'demo-org', avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4' },
    description: 'TypeScript Express REST API starter with Vitest tests',
    html_url: 'https://github.com/demo-org/compass-sample-api',
    language: 'TypeScript',
    stargazers_count: 340,
    forks_count: 42,
    open_issues_count: 4,
    topics: ['typescript', 'express', 'rest-api'],
    updated_at: new Date().toISOString(),
    pushed_at: new Date().toISOString(),
    default_branch: 'main',
    archived: false,
    license: { spdx_id: 'MIT' },
    ...overrides,
  };
}

function makeMockIssue(overrides: Record<string, any> = {}) {
  return {
    id: 5001,
    number: 17,
    title: 'Validate query strings in middleware',
    body: 'Ensure empty query values return HTTP 400 with unit tests using Vitest in src/middleware/validate.ts.',
    state: 'open',
    html_url: 'https://github.com/demo-org/compass-sample-api/issues/17',
    labels: [{ name: 'bug' }, { name: 'good first issue' }],
    comments: 2,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    user: { login: 'maintainer', avatar_url: '' },
    ...overrides,
  };
}

describe('Section 16 End-to-End Product Acceptance Scenarios (Scenarios 1–20)', () => {
  afterEach(() => {
    groqIntelligenceService.resetRateLimitCooldown();
    vi.restoreAllMocks();
  });

  it('Scenarios 1 & 2: Handles new GitHub user login and existing returning user state', async () => {
    const newUserToken = { Authorization: 'Bearer demo-scenario-new-user' };
    const profileRes = await request(app).get('/api/developer/profile').set(newUserToken);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.user.uid).toBe('scenario-new-user');

    const contribRes = await request(app).get('/api/contributions').set(newUserToken);
    expect(contribRes.status).toBe(200);
    expect(contribRes.body.data.contributions).toEqual([]);

    await request(app)
      .patch('/api/developer/preferences')
      .set(newUserToken)
      .send({
        preferredLanguages: ['TypeScript'],
        interests: ['web', 'developer-tools'],
        learningGoals: ['React Testing'],
        experienceLevel: 'beginner',
      });

    const returningRes = await request(app).get('/api/developer/profile').set(newUserToken);
    expect(returningRes.status).toBe(200);
    expect(returningRes.body.data.profile.learningGoals).toContain('React Testing');
    expect(returningRes.body.data.profile.interests).toContain('web');
  });

  it('Scenarios 3, 4 & 5: Analyzes sparse repo profile, multi-language profile, and incomplete GitHub profile cautiously', async () => {
    const prevKey = env.GROQ_API_KEY;
    const prevProvider = env.AI_PROVIDER;
    env.GROQ_API_KEY = 'gsk_test_workflow_mock';
    env.AI_PROVIDER = 'groq';

    try {
      vi.spyOn(groqIntelligenceService, 'analyzeDeveloperProfileWithGroq').mockImplementation(
        async (input) => ({
          developerLevel: input.repositories.length >= 3 ? 'intermediate' : 'beginner',
          primaryLanguages: input.repositories.length >= 3 ? ['TypeScript', 'Python', 'Go'] : ['JavaScript'],
          secondaryLanguages: [],
          technologies: ['Express', 'Vitest'],
          confirmedSkills: input.repositories.length >= 3 ? ['TypeScript', 'Python', 'Go'] : ['JavaScript'],
          probableSkills: ['REST APIs'],
          skillGaps: ['Testing & CI'],
          recommendedDifficulty: input.repositories.length >= 3 ? 'intermediate' : 'beginner',
          analysisConfidence: 0.72,
          aiSummary: 'Cautious developer skill assessment grounded in observed GitHub signals.',
        })
      );

      vi.spyOn(githubApiService, 'getUser').mockImplementation(async (username: string) => ({
        login: username,
        name: username === 'incomplete-user' ? null : username,
        bio: null,
        location: null,
        company: null,
        public_repos: username === 'sparse-user' ? 1 : 3,
        followers: 0,
        following: 0,
        avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4',
        html_url: `https://github.com/${username}`,
        created_at: new Date().toISOString(),
      }));

      vi.spyOn(githubApiService, 'getUserRepositories').mockImplementation(async (username: string) => {
        if (username === 'sparse-user') {
          return [
            makeMockRepo({
              id: 11,
              name: 'hello-js',
              full_name: 'sparse-user/hello-js',
              language: 'JavaScript',
            }),
          ];
        }
        if (username === 'incomplete-user') {
          return [
            makeMockRepo({
              id: 12,
              name: 'notes',
              full_name: 'incomplete-user/notes',
              language: null,
              description: null,
              topics: [],
            }),
          ];
        }
        return [
          makeMockRepo({
            id: 21,
            name: 'ts-app',
            full_name: 'multi/ts-app',
            language: 'TypeScript',
            topics: ['react', 'vite'],
          }),
          makeMockRepo({
            id: 22,
            name: 'py-ml',
            full_name: 'multi/py-ml',
            language: 'Python',
            topics: ['fastapi', 'pytorch'],
          }),
          makeMockRepo({
            id: 23,
            name: 'go-cli',
            full_name: 'multi/go-cli',
            language: 'Go',
            topics: ['cli'],
          }),
        ];
      });

      vi.spyOn(githubApiService, 'getRepositoryLanguages').mockImplementation(async (_o, repo) => {
        if (repo === 'go-cli') return { Go: 4096 };
        if (repo === 'py-ml') return { Python: 2048 };
        if (repo === 'notes') return {};
        if (repo === 'hello-js') return { JavaScript: 1024 };
        return { TypeScript: 2048 };
      });
      vi.spyOn(githubApiService, 'getRepositoryCommits').mockResolvedValue([]);
      vi.spyOn(githubApiService, 'searchGitHubIssuesAndPrs').mockResolvedValue({
        total_count: 0,
        items: [],
      });

      // Scenario 3: few repositories
      const sparseRes = await request(app)
        .post('/api/developer/analyze')
        .set('Authorization', 'Bearer demo-scenario-sparse')
        .send({ githubUsername: 'sparse-user' });
      expect(sparseRes.status).toBe(200);
      expect(sparseRes.body.data.profile.observedEvidence.repoCount).toBe(1);

      // Scenario 4: multi-language developer
      const multiRes = await request(app)
        .post('/api/developer/analyze')
        .set('Authorization', 'Bearer demo-scenario-multi')
        .send({ githubUsername: 'multi-user' });
      expect(multiRes.status).toBe(200);
      expect(multiRes.body.data.profile.programmingLanguages).toEqual(
        expect.arrayContaining(['TypeScript', 'Python', 'Go'])
      );

      // Scenario 5: incomplete profile handles nulls gracefully
      const incompleteRes = await request(app)
        .post('/api/developer/analyze')
        .set('Authorization', 'Bearer demo-scenario-incomplete')
        .send({ githubUsername: 'incomplete-user' });
      expect(incompleteRes.status).toBe(200);
      expect(incompleteRes.body.data.profile.uid).toBe('scenario-incomplete');
    } finally {
      env.GROQ_API_KEY = prevKey;
      env.AI_PROVIDER = prevProvider;
    }
  });

  it('Scenarios 6, 7, 8, 9 & 10: Repository exploration, valid/invalid URLs, zero issues vs many issues', async () => {
    const authHeader = { Authorization: 'Bearer demo-scenario-explorer' };

    vi.spyOn(githubApiService, 'getRepository').mockImplementation(async (owner, repo) =>
      makeMockRepo({
        name: repo,
        full_name: `${owner}/${repo}`,
        open_issues_count: repo === 'empty-issues' ? 0 : 12,
      })
    );
    vi.spyOn(githubApiService, 'getRepositoryIssues').mockImplementation(async (_owner, repo) => {
      if (repo === 'empty-issues') return [];
      return [
        makeMockIssue({ id: 701, number: 1, title: 'Fix typo in README' }),
        makeMockIssue({
          id: 702,
          number: 2,
          title: 'Rewrite distributed Rust consensus engine across Kubernetes nodes',
          body: 'Requires deep Rust, Raft, Kubernetes, and TLS debugging.',
          labels: [{ name: 'good first issue' }],
        }),
      ];
    });
    vi.spyOn(githubApiService, 'searchRepositories').mockResolvedValue({
      total_count: 1,
      items: [makeMockRepo()],
    });

    // Scenario 6: explore personalized repositories
    const recRes = await request(app).get('/api/recommendations/repositories').set(authHeader);
    expect(recRes.status).toBe(200);
    expect(Array.isArray(recRes.body.data.repositories)).toBe(true);

    // Scenario 7: valid repository URL
    const validRes = await request(app)
      .post('/api/github/analyze-url')
      .set(authHeader)
      .send({ url: 'https://github.com/demo-org/compass-sample-api' });
    expect(validRes.status).toBe(200);
    expect(validRes.body.data.repository.fullName).toBe('demo-org/compass-sample-api');

    // Scenario 8: invalid repository URL
    const invalidRes = await request(app)
      .post('/api/github/analyze-url')
      .set(authHeader)
      .send({ url: 'https://gitlab.com/not/github' });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.success).toBe(false);

    // Scenario 9: zero open issues
    const zeroIssuesRes = await request(app)
      .post('/api/github/analyze-url')
      .set(authHeader)
      .send({ url: 'https://github.com/demo-org/empty-issues' });
    expect(zeroIssuesRes.status).toBe(200);
    expect(zeroIssuesRes.body.data.issues).toEqual([]);

    // Scenario 10: many open issues with suitability scoring
    expect(validRes.body.data.issues.length).toBeGreaterThanOrEqual(2);
    expect(validRes.body.data.issues[0]).toHaveProperty('match.overallScore');
  });

  it('Scenarios 11, 12 & 17: Mode A solve issue URL, Mode B understand repository + follow-up chat, and bug debugging / testing guide', async () => {
    const authHeader = { Authorization: 'Bearer demo-scenario-ai' };

    vi.spyOn(githubApiService, 'getRepository').mockResolvedValue(makeMockRepo());
    vi.spyOn(githubApiService, 'getIssue').mockResolvedValue(makeMockIssue());
    vi.spyOn(githubApiService, 'getIssueComments').mockResolvedValue([]);
    vi.spyOn(githubApiService, 'getRepositoryIssues').mockResolvedValue([makeMockIssue()]);
    vi.spyOn(githubApiService, 'getRepositoryTree').mockResolvedValue({
      sha: 'abc',
      truncated: false,
      tree: [
        { path: 'package.json', type: 'blob', size: 200, sha: '1' },
        { path: 'README.md', type: 'blob', size: 500, sha: '2' },
        { path: 'src/middleware/validate.ts', type: 'blob', size: 420, sha: '3' },
        { path: 'tests/validate.test.ts', type: 'blob', size: 300, sha: '4' },
      ],
    });
    vi.spyOn(githubApiService, 'getFileContent').mockImplementation(async (_o, _r, filePath) => {
      if (filePath === 'package.json') {
        return JSON.stringify({
          name: 'compass-sample-api',
          scripts: { test: 'vitest run', build: 'tsc' },
          dependencies: { express: '^4.18.0' },
          devDependencies: { vitest: '^2.0.0' },
        });
      }
      if (filePath === 'README.md') {
        return '# Compass Sample API\nInstall dependencies with npm install and run npm test.';
      }
      return 'export function validateQuery(v?: string) { return Boolean(v && v.trim()); }';
    });

    // Force graceful deterministic fallback/offline AI response without hitting network Groq API
    const prevKey = env.GROQ_API_KEY;
    env.GROQ_API_KEY = '';
    try {
      // Scenario 11: Mode A paste issue URL
      const solveRes = await request(app)
        .post('/api/ai/solve-issue')
        .set(authHeader)
        .send({ issueUrl: 'https://github.com/demo-org/compass-sample-api/issues/17' });
      expect(solveRes.status).toBe(200);
      expect(solveRes.body.data.mode).toBe('solve-issue');
      expect(solveRes.body.data.hasRepositoryContext).toBe(true);
      expect(solveRes.body.data.sections).toHaveProperty('issueUnderstanding');
      expect(solveRes.body.data.sections).toHaveProperty('filesToInvestigate');
      expect(solveRes.body.data.sections).toHaveProperty('implementationPlan');
      expect(solveRes.body.data.sections).toHaveProperty('testingInstructions');
      expect(solveRes.body.data.sections).toHaveProperty('pullRequestPreparation');

      // Scenario 12: Mode B understand repository + follow-up chat
      const understandRes = await request(app)
        .post('/api/ai/understand-repository')
        .set(authHeader)
        .send({ url: 'https://github.com/demo-org/compass-sample-api' });
      expect(understandRes.status).toBe(200);
      expect(understandRes.body.data.mode).toBe('understand-repository');
      expect(understandRes.body.data.verifiedFacts.manifestDetected).toBe('package.json');
      expect(understandRes.body.data.contributionSuggestions.length).toBeGreaterThan(0);

      const followUpRes = await request(app)
        .post('/api/ai/chat')
        .set(authHeader)
        .send({
          repositoryFullName: 'demo-org/compass-sample-api',
          question: 'Where does query validation live in this project?',
          history: [{ role: 'user', content: 'Explain this repository' }],
        });
      expect(followUpRes.status).toBe(200);
      expect(typeof followUpRes.body.data.answer).toBe('string');

      // Scenario 17: failed test output debugging + verified testing guide
      const guideRes = await request(app)
        .post('/api/github/testing-guide')
        .set(authHeader)
        .send({ url: 'https://github.com/demo-org/compass-sample-api' });
      expect(guideRes.status).toBe(200);
      expect(
        guideRes.body.data.verifiedCommands.some((c: { command: string }) => c.command === 'npm run test')
      ).toBe(true);

      const debugRes = await request(app)
        .post('/api/ai/debug')
        .set(authHeader)
        .send({
          repositoryFullName: 'demo-org/compass-sample-api',
          code: 'export function validateQuery(v?: string) { return v!.trim(); }',
          errorMessage: 'TypeError: Cannot read properties of undefined (reading trim) at validate.test.ts:12',
        });
      expect(debugRes.status).toBe(200);
      expect(typeof debugRes.body.data.rootCause).toBe('string');
    } finally {
      env.GROQ_API_KEY = prevKey;
    }
  });

  it('Scenarios 13, 14, 15, 16 & 20: Learning roadmap, saving repos/issues/resources, contribution history, and persistence', async () => {
    const authHeader = { Authorization: 'Bearer demo-scenario-persist' };

    vi.spyOn(githubApiService, 'searchRepositories').mockResolvedValue({
      total_count: 1,
      items: [makeMockRepo()],
    });
    vi.spyOn(githubApiService, 'searchIssues').mockResolvedValue({
      total_count: 1,
      items: [makeMockIssue({ repository_url: 'https://api.github.com/repos/demo-org/compass-sample-api' })],
    });
    vi.spyOn(axios, 'get').mockRejectedValue(new Error('Offline test check'));

    // Scenario 13: request learning roadmap + mark stage completed
    const roadmapRes = await request(app)
      .post('/api/learning/roadmap')
      .set(authHeader)
      .send({ goal: 'React' });
    expect(roadmapRes.status).toBe(201);
    expect(roadmapRes.body.data.goal).toBe('React');
    expect(roadmapRes.body.data.stages).toHaveLength(4);

    const toggleRes = await request(app)
      .patch('/api/learning/roadmap/stage/1')
      .set(authHeader)
      .send({ completed: true });
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.data.stages[0].completed).toBe(true);

    // Scenario 14: save repository + update note/status
    const saveRepoRes = await request(app)
      .post('/api/contributions/saved-repositories')
      .set(authHeader)
      .send({
        repositoryId: 1001,
        fullName: 'demo-org/compass-sample-api',
        repositoryUrl: 'https://github.com/demo-org/compass-sample-api',
      });
    expect(saveRepoRes.status).toBe(201);
    const repoDocId = saveRepoRes.body.data.documentId;

    const patchRepoRes = await request(app)
      .patch(`/api/contributions/saved-repositories/${repoDocId}`)
      .set(authHeader)
      .send({ notes: 'Inspect middleware first', itemStatus: 'In Progress' });
    expect(patchRepoRes.status).toBe(200);
    expect(patchRepoRes.body.data.notes).toBe('Inspect middleware first');

    // Scenario 15: save issue + save learning/implementation resource
    const saveIssueRes = await request(app)
      .post('/api/contributions/saved-issues')
      .set(authHeader)
      .send({
        issueId: 5001,
        issueNumber: 17,
        repositoryName: 'demo-org/compass-sample-api',
        issueTitle: 'Validate query strings in middleware',
        issueUrl: 'https://github.com/demo-org/compass-sample-api/issues/17',
      });
    expect(saveIssueRes.status).toBe(201);

    const saveResRes = await request(app)
      .post('/api/contributions/saved-resources')
      .set(authHeader)
      .send({
        kind: 'implementation-plan',
        title: 'Middleware Plan #17',
        content: 'Step 1: Inspect validate.ts -> Step 2: Add Vitest test.',
      });
    expect(saveResRes.status).toBe(201);

    // Scenario 16: check contribution history
    const ghContribRes = await request(app).get('/api/github/contributions').set(authHeader);
    expect(ghContribRes.status).toBe(200);
    expect(ghContribRes.body.data).toHaveProperty('pullRequestsCreated');

    // Scenario 20: data persists across simulated refresh / repeat GET requests
    const refreshedRoadmap = await request(app).get('/api/learning/roadmap').set(authHeader);
    expect(refreshedRoadmap.status).toBe(200);
    expect(refreshedRoadmap.body.data.stages[0].completed).toBe(true);

    const refreshedSaved = await request(app).get('/api/contributions').set(authHeader);
    expect(refreshedSaved.status).toBe(200);
    expect(refreshedSaved.body.data.savedRepositories.length).toBeGreaterThanOrEqual(1);
    expect(refreshedSaved.body.data.savedIssues.length).toBeGreaterThanOrEqual(1);
    expect(refreshedSaved.body.data.savedResources.length).toBeGreaterThanOrEqual(1);
  });

  it('Scenarios 18 & 19: Handles GitHub rate limit (429/403) and unavailable AI provider gracefully', async () => {
    const authHeader = { Authorization: 'Bearer demo-scenario-errors' };

    // Scenario 18: GitHub API rate limit returns clean upstream/fallback response instead of crash
    vi.spyOn(githubApiService, 'getRepository').mockRejectedValue({
      statusCode: 502,
      message: 'GitHub API rate limit exceeded',
    });
    const rateLimitedRepo = await request(app)
      .post('/api/github/repository-intelligence')
      .set(authHeader)
      .send({ url: 'https://github.com/demo-org/compass-sample-api' });
    expect(rateLimitedRepo.status).toBeGreaterThanOrEqual(400);
    expect(rateLimitedRepo.body.success).toBe(false);

    // Scenario 19: AI provider unavailable (missing key) returns honest fallback / structured guidance without throwing unhandled 500
    const prevKey = env.GROQ_API_KEY;
    env.GROQ_API_KEY = '';
    try {
      const chatRes = await request(app)
        .post('/api/ai/chat')
        .set(authHeader)
        .send({
          repositoryFullName: 'demo-org/compass-sample-api',
          question: 'How should I approach testing?',
        });
      expect(chatRes.status).toBe(200);
      expect(typeof chatRes.body.data.answer).toBe('string');
      expect(JSON.stringify(chatRes.body)).not.toContain('gsk_');
    } finally {
      env.GROQ_API_KEY = prevKey;
    }
  });
});
