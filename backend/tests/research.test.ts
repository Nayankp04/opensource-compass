import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { githubApiService } from '../src/services/github/githubApiService';
import {
  computeMRR,
  ndcgAtK,
  pathRecallAtK,
  precisionAtK,
  recallAtK,
  reciprocalRank,
} from '../src/services/evaluation/metrics';
import { historicalIntelligenceService } from '../src/services/intelligence/historicalIntelligenceService';
import { assessDeveloperReadiness } from '../src/services/intelligence/readinessAssessor';
import { recommendationEngine } from '../src/services/intelligence/recommendationEngine';
import {
  chunkSourceCode,
  isAllowedSourceFile,
  redactSecrets,
} from '../src/services/rag/codeChunker';
import { fitChunksToTokenBudget, rerankChunks } from '../src/services/rag/contextRetriever';
import { lexicalSearchChunks } from '../src/services/rag/lexicalRetriever';

const app = createApp();
const DEMO_AUTH = { Authorization: 'Bearer demo-research-user' };

describe('OpenSource Compass Research Gap Implementations', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Historical Issue Intelligence extracts skills, discussions, merged PR paths, and flags missing evidence', async () => {
    vi.spyOn(githubApiService, 'getRepositoryIssues').mockResolvedValue([
      {
        number: 101,
        title: 'Fix FastAPI async validation error',
        body: 'Needs pytest coverage for Pydantic schema',
        state: 'closed',
        comments: 1,
        labels: [{ name: 'bug' }],
        created_at: '2026-01-01T00:00:00Z',
        closed_at: '2026-01-02T00:00:00Z',
        html_url: 'https://github.com/org/py-api/issues/101',
      },
    ]);
    vi.spyOn(githubApiService, 'getIssueComments').mockResolvedValue([
      {
        id: 1,
        body: 'Root cause traced to app/routes/auth.py missing pydantic validator check.',
        user: { login: 'dev1' },
      },
    ]);
    vi.spyOn(githubApiService, 'getPullRequests').mockResolvedValue([
      {
        number: 105,
        title: 'fix: validate FastAPI payload (Fixes #101)',
        body: 'Fixes #101 with pytest assertions.',
        state: 'closed',
        merged_at: '2026-01-02T01:00:00Z',
        html_url: 'https://github.com/org/py-api/pull/105',
      },
    ]);
    vi.spyOn(githubApiService, 'getPullRequestFiles').mockResolvedValue([
      { filename: 'app/routes/auth.py', status: 'modified', additions: 14, deletions: 2 },
      { filename: 'tests/test_auth.py', status: 'modified', additions: 25, deletions: 0 },
    ]);

    const evidence = await historicalIntelligenceService.analyzeRepositoryHistory('org', 'py-api', {
      targetIssueNumber: 200,
    });

    expect(evidence.evidenceAvailable).toBe(true);
    expect(evidence.closedIssuesAnalyzed).toBe(1);
    expect(evidence.issueDiscussionsAnalyzed).toBeGreaterThanOrEqual(2);
    expect(evidence.mergedPullRequestsAnalyzed).toBe(1);
    expect(evidence.recurringSkills).toContain('FastAPI');
    expect(evidence.recurringSkills).toContain('Testing');
    expect(evidence.recurringModifiedPaths).toContain('app/routes');
    expect(evidence.sampleResolvedIssues[0].linkedPrNumber).toBe(105);
    expect(evidence.changeCategories.tests).toBe(1);
    expect(evidence.discussionInsights.length).toBeGreaterThan(0);

    // Missing evidence case: does not invent results when GitHub API returns nothing
    vi.spyOn(githubApiService, 'getRepositoryIssues').mockRejectedValue(new Error('rate limit'));
    vi.spyOn(githubApiService, 'getPullRequests').mockRejectedValue(new Error('rate limit'));
    const emptyEvidence = await historicalIntelligenceService.analyzeRepositoryHistory('org', 'empty-repo');
    expect(emptyEvidence.evidenceAvailable).toBe(false);
    expect(emptyEvidence.missingEvidence.length).toBeGreaterThan(0);
  });

  it('2 & 6. Explainable Recommendations work cross-project without hardcoded JS/TS assumptions', () => {
    const goIssue = {
      id: 501,
      number: 12,
      title: 'Add Kubernetes Helm dry-run flag to Go CLI',
      body: 'Implement --dry-run in Go CLI command and add unit tests.',
      state: 'open' as const,
      htmlUrl: 'https://github.com/org/k8s-cli/issues/12',
      repositoryFullName: 'org/k8s-cli',
      repositoryUrl: 'https://github.com/org/k8s-cli',
      labels: ['enhancement', 'go'],
      commentsCount: 2,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      author: { login: 'm', avatarUrl: '' },
      repositoryLanguage: 'Go',
      repositoryTopics: ['go', 'kubernetes', 'cli'],
    };

    const coldStart = recommendationEngine.scoreIssue(goIssue, null);
    expect(coldStart.matchingSkills).toEqual([]);
    expect(coldStart.missingSkills).toContain('Go');
    expect(coldStart.readiness.missingEvidenceNote).toContain('Developer profile not loaded');

    const goProfile = {
      programmingLanguages: ['Go'],
      skills: ['Go', 'Kubernetes', 'CLI & Systems', 'Testing'],
      interests: ['Kubernetes', 'CLI'],
      preferredDifficulty: 'intermediate' as const,
      experienceLevel: 'intermediate' as const,
    };
    const matched = recommendationEngine.scoreIssue(goIssue, goProfile);
    expect(matched.overallScore).toBeGreaterThan(coldStart.overallScore);
    expect(matched.matchingSkills).toContain('Go');
    expect(matched.matchingSkills).toContain('Kubernetes');
    expect(matched.supportingEvidence.length).toBeGreaterThan(0);

    const repoScored = recommendationEngine.scoreRepository(
      {
        id: 91,
        name: 'k8s-cli',
        fullName: 'org/k8s-cli',
        owner: { login: 'org', avatarUrl: '' },
        description: 'Go Kubernetes CLI tool with Docker support',
        htmlUrl: 'https://github.com/org/k8s-cli',
        language: 'Go',
        stargazersCount: 800,
        forksCount: 50,
        openIssuesCount: 15,
        topics: ['go', 'kubernetes', 'cli'],
        updatedAt: new Date().toISOString(),
        pushedAt: new Date().toISOString(),
        defaultBranch: 'main',
      },
      goProfile
    );
    expect(repoScored.recommendationDetails?.matchingSkills).toContain('Go');
    expect(repoScored.recommendationDetails?.readiness).toBeDefined();
    expect(repoScored.recommendationDetails?.explanation).toContain('Go');
  });

  it('3. Developer Readiness Assessment evaluates skills, repo familiarity, experience, and testing', () => {
    const ready = assessDeveloperReadiness({
      profile: {
        programmingLanguages: ['Python'],
        skills: ['Python', 'FastAPI', 'Testing'],
        experienceLevel: 'intermediate',
        observedEvidence: {
          repoCount: 6,
          languageBytes: { Python: 120000 },
          topTopics: ['fastapi'],
          analyzedRepositories: ['org/py-api'],
          note: '',
        },
      },
      requiredSkills: ['Python', 'FastAPI', 'Testing'],
      estimatedDifficulty: 'intermediate',
      repositoryFullName: 'org/py-api',
      repositoryLanguage: 'Python',
      hasTestExpectation: true,
    });
    expect(ready.status).toBe('Ready Now');
    expect(ready.dimensions.repositoryFamiliarity).toBe(100);
    expect(ready.dimensions.testingReadiness).toBe(95);

    const needsPrep = assessDeveloperReadiness({
      profile: {
        programmingLanguages: ['JavaScript'],
        skills: ['JavaScript'],
        experienceLevel: 'beginner',
      },
      requiredSkills: ['Rust', 'CLI & Systems', 'Testing'],
      estimatedDifficulty: 'advanced',
      repositoryFullName: 'org/rust-core',
      repositoryLanguage: 'Rust',
      hasTestExpectation: true,
    });
    expect(needsPrep.status).toBe('Preparation Recommended');
    expect(needsPrep.preparationSuggestions.length).toBeGreaterThanOrEqual(3);
  });

  it('4. Large Repository Intelligence enforces exclusions, secret redaction, metadata chunking, BM25 ranking, and token budgets', () => {
    expect(isAllowedSourceFile('packages/web/node_modules/lodash/index.js').allowed).toBe(false);
    expect(isAllowedSourceFile('.venv/lib/python3.11/site.py').allowed).toBe(false);
    expect(isAllowedSourceFile('dist/bundle.min.js').allowed).toBe(false);
    expect(isAllowedSourceFile('src/types/generated.d.ts').allowed).toBe(false);
    expect(isAllowedSourceFile('pnpm-lock.yaml').allowed).toBe(false);
    expect(isAllowedSourceFile('.env.production').allowed).toBe(false);
    expect(isAllowedSourceFile('config/id_rsa').allowed).toBe(false);
    expect(isAllowedSourceFile('src/services/rateLimiter.ts', 4096).allowed).toBe(true);

    const secretSample = [
      'const aws = "AKIAIOSFODNN7EXAMPLE";',
      'const db = "postgres://admin:supersecret@db.internal:5432/app";',
      'const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U";',
    ].join('\n');
    const redacted = redactSecrets(secretSample);
    expect(redacted).toContain('[REDACTED_AWS_KEY]');
    expect(redacted).toContain('postgres://[REDACTED_CREDENTIALS]@');
    expect(redacted).toContain('[REDACTED_JWT]');

    const chunks = [
      ...chunkSourceCode({
        repository: 'org/large-repo',
        branch: 'main',
        filePath: 'src/middleware/ipNormalizer.ts',
        content: 'export function normalizeForwardedIp(header: string) {\n  return header.trim();\n}',
      }),
      ...chunkSourceCode({
        repository: 'org/large-repo',
        branch: 'main',
        filePath: 'tests/ipNormalizer.test.ts',
        content: 'it("normalizes ipv6", () => { expect(true).toBe(true); });',
      }),
    ];

    expect(chunks[0].startLine).toBe(1);
    expect(chunks[0].fileRole).toBe('source');
    expect(chunks[0].tokenEstimate).toBeGreaterThan(0);
    expect(chunks[1].fileRole).toBe('test');

    // CamelCase identifier splitting finds normalizeForwardedIp from "forwarded ip"
    const lexHits = lexicalSearchChunks(chunks, 'forwarded ip', 2);
    expect(lexHits[0].filePath).toBe('src/middleware/ipNormalizer.ts');
    const reranked = rerankChunks(lexHits, 'forwarded ip test', 2);
    expect(reranked[0].rankingExplanation).toBeTruthy();

    const budgeted = fitChunksToTokenBudget(reranked, 100);
    expect(budgeted.length).toBeGreaterThanOrEqual(1);
  });

  it('5. Contribution Outcome Evaluation separates manual vs GitHub-verified outcomes and verifies PRs', async () => {
    const createRes = await request(app)
      .post('/api/contributions')
      .set(DEMO_AUTH)
      .send({
        repositoryName: 'expressjs/express',
        issueNumber: 5900,
        issueTitle: 'Add query validation test',
        issueUrl: 'https://github.com/expressjs/express/issues/5900',
        pullRequestUrl: 'https://github.com/expressjs/express/pull/5901',
        status: 'PR Submitted',
        testResultStatus: 'passed',
        testPassRate: 100,
        developerFeedback: { rating: 5, helpfulness: 'Very helpful guide' },
      });
    expect(createRes.status).toBe(201);
    const id = createRes.body.data.documentId;
    expect(createRes.body.data.verificationSource).toBe('manual');

    // Check effectiveness before verification (should be manual)
    const effBefore = await request(app).get('/api/contributions/effectiveness').set(DEMO_AUTH);
    expect(effBefore.status).toBe(200);
    expect(effBefore.body.data.manualCount).toBe(1);
    expect(effBefore.body.data.githubVerifiedCount).toBe(0);
    expect(effBefore.body.data.avgTestPassRate).toBe(100);
    expect(effBefore.body.data.avgFeedbackRating).toBe(5);

    // Verify PR against mocked GitHub PR API
    vi.spyOn(githubApiService, 'getPullRequest').mockResolvedValue({
      number: 5901,
      title: 'fix: query validation',
      state: 'closed',
      merged_at: '2026-02-01T12:00:00Z',
      user: { login: 'contributor' },
    });

    const verifyRes = await request(app)
      .post(`/api/contributions/${id}/verify-github`)
      .set(DEMO_AUTH)
      .send({});
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.verificationSource).toBe('github-verified');
    expect(verifyRes.body.data.githubPrState).toBe('merged');
    expect(verifyRes.body.data.status).toBe('Merged');

    const effAfter = await request(app).get('/api/contributions/effectiveness').set(DEMO_AUTH);
    expect(effAfter.status).toBe(200);
    expect(effAfter.body.data.githubVerifiedCount).toBe(1);
    expect(effAfter.body.data.prsVerifiedMerged).toBe(1);
    expect(effAfter.body.data.mergeRateVerified).toBe(100);
  });

  it('7. Research Evaluation Module computes IR metrics, compares 3 strategies, evaluates RAG & code tests, and isolates data', async () => {
    // Pure IR metric checks
    expect(precisionAtK([1, 2, 3], new Set([1, 3]), 3)).toBeCloseTo(0.6667, 3);
    expect(recallAtK([1, 2, 3], new Set([1, 3, 4]), 3)).toBeCloseTo(0.6667, 3);
    expect(ndcgAtK([1, 2], new Map([[1, 3], [2, 0]]), 2)).toBe(1);
    expect(pathRecallAtK(['a.ts', 'b.ts'], ['a.ts', 'c.ts'], 2)).toBe(0.5);
    expect(reciprocalRank(['x.ts', 'a.ts'], ['a.ts'])).toBe(0.5);
    expect(computeMRR([1, 0.5])).toBe(0.75);

    // Configurable weights
    const weightRes = await request(app)
      .put('/api/evaluation/weights')
      .send({
        skillCompatibility: 0.4,
        complexitySuitability: 0.25,
        interestMatch: 0.15,
        activitySuitability: 0.1,
        experienceCompatibility: 0.1,
      });
    expect(weightRes.status).toBe(200);
    expect(weightRes.body.data.skillCompatibility).toBe(0.4);

    // Run 3-strategy recommendation comparison
    const recRun = await request(app)
      .post('/api/evaluation/recommendations/run')
      .send({ datasetId: 'cross-project-polyglot-v1', k: 3 });
    expect(recRun.status).toBe(201);
    expect(recRun.body.data.strategies).toHaveLength(3);
    const baseline = recRun.body.data.strategies.find(
      (s: any) => s.strategy === 'baseline-good-first-issue'
    );
    const proposed = recRun.body.data.strategies.find(
      (s: any) => s.strategy === 'proposed-personalized'
    );
    expect(proposed.ndcgAtK).toBeGreaterThan(baseline.ndcgAtK);

    // Run RAG retrieval Recall@K & MRR evaluation on built-in polyglot corpus
    const ragRun = await request(app)
      .post('/api/evaluation/rag/run')
      .send({ k: 3 });
    expect(ragRun.status).toBe(201);
    expect(ragRun.body.data.recallAtK).toBeGreaterThan(0.5);
    expect(ragRun.body.data.mrr).toBeGreaterThan(0.5);

    // Code test evaluation: runnable JS tests
    const codePassRes = await request(app)
      .post('/api/evaluation/code/run')
      .send({
        label: 'Sum helper',
        language: 'JavaScript',
        framework: 'Vitest-style',
        sourceCode: 'export function add(a, b) { return a + b; }',
        testCode:
          'describe("add", () => { it("adds", () => expect(add(2, 3)).toBe(5)); it("fails intentional", () => expect(add(1, 1)).toBe(3)); });',
      });
    expect(codePassRes.status).toBe(201);
    expect(codePassRes.body.data.testsAvailable).toBe(true);
    expect(codePassRes.body.data.totalTests).toBe(2);
    expect(codePassRes.body.data.passedTests).toBe(1);
    expect(codePassRes.body.data.passRate).toBe(50);

    // Code test evaluation: no tests available -> does not invent pass rate
    const noTestsRes = await request(app)
      .post('/api/evaluation/code/run')
      .send({
        label: 'Untested snippet',
        language: 'Python',
        framework: 'pytest',
        sourceCode: 'def foo(): return 1',
      });
    expect(noTestsRes.status).toBe(201);
    expect(noTestsRes.body.data.testsAvailable).toBe(false);
    expect(noTestsRes.body.data.status).toBe('no-tests-available');
    expect(noTestsRes.body.data.passRate).toBeNull();

    // Human assessment recording & aggregation
    const haRes = await request(app)
      .post('/api/evaluation/human-assessments')
      .send({
        runId: recRun.body.data.runId,
        strategy: 'proposed-personalized',
        evaluatorRole: 'Senior Maintainer',
        relevanceRating: 5,
        clarityRating: 4,
        readinessAccuracyRating: 5,
        notes: 'Accurately identified Python FastAPI readiness',
      });
    expect(haRes.status).toBe(201);

    const haList = await request(app).get('/api/evaluation/human-assessments');
    expect(haList.status).toBe(200);
    expect(haList.body.data.summaryByStrategy[0].avgRelevance).toBe(5);

    // Verify evaluation data is stored separately from normal user contributions
    const userContribs = await request(app).get('/api/contributions').set(DEMO_AUTH);
    expect(userContribs.body.data.contributions.some((c: any) => c.repositoryName === 'bench-org/rag-fastapi')).toBe(false);

    // Cross-project matrix evaluation across 5 languages and categories
    const crossRes = await request(app)
      .post('/api/evaluation/cross-project')
      .send({ useLiveGitHub: false });
    expect(crossRes.status).toBe(200);
    expect(crossRes.body.data.languagesTested).toContain('Rust');
    expect(crossRes.body.data.languagesTested).toContain('Python');
    expect(crossRes.body.data.buckets).toHaveLength(5);
  });

  it('8. Synthetic Data Generator, Agent Evaluation Runner, and Controlled Load Test execute deterministically', async () => {
    const { generateSyntheticDataset } = await import(
      '../src/services/evaluation/syntheticDataGenerator'
    );
    const { executeAgentEvaluation } = await import(
      '../src/services/evaluation/agentEvaluationRunner'
    );
    const { runControlledLoadTest } = await import(
      '../src/services/evaluation/loadTestService'
    );

    const a = generateSyntheticDataset({
      seed: 4242,
      profileCount: 60,
      repositoryCount: 20,
      issueCount: 200,
      scenarioCount: 64,
    });
    const b = generateSyntheticDataset({
      seed: 4242,
      profileCount: 60,
      repositoryCount: 20,
      issueCount: 200,
      scenarioCount: 64,
    });

    expect(a.stats.uniquenessVerified).toBe(true);
    expect(a.profiles[0].data_source).toBe('synthetic');
    expect(a.repositories[0].mockIdentifier.startsWith('mock://repo/')).toBe(true);
    expect(a.issues[0].mockIdentifier).not.toContain('github.com');
    expect(a.profiles[10].username).toBe(b.profiles[10].username);
    expect(a.issues[25].title).toBe(b.issues[25].title);

    const evalRes = await executeAgentEvaluation(a, { phase: 'retest' });
    expect(evalRes.executed).toBe(64);
    expect(evalRes.byCategory).toHaveLength(16);
    expect(evalRes.metrics.testPassRate).toBeGreaterThan(80);

    const loadRes = await runControlledLoadTest(a, {
      concurrencyLevels: [5, 10],
      requestsPerStageMultiplier: 2,
    });
    expect(loadRes.mode).toBe('offline-mock-infrastructure');
    expect(loadRes.stages).toHaveLength(2);
    expect(loadRes.stages[0].errorRate).toBe(0);
  });

  it('9. Response Grounding audits input paths, repairs truncated paths, and neutralizes hallucinations', async () => {
    const {
      auditAnswerGrounding,
      auditInputFilePaths,
      applyDeterministicGroundingSafetyNet,
    } = await import('../src/services/ai/responseGrounding');

    const verifiedTree = [
      'README.md',
      'lib/cache/lruStore.js',
      'lib/router/normalize.js',
      'tests/normalize.test.js',
    ];

    const inputAudit = auditInputFilePaths(
      ['Check lib/router/normalize.js and app/deleted/legacy_auth.py'],
      verifiedTree,
    );
    expect(inputAudit.verifiedInputPaths).toContain('lib/router/normalize.js');
    expect(inputAudit.unverifiedInputPaths).toContain('app/deleted/legacy_auth.py');

    const answerAudit = auditAnswerGrounding(
      'Update cache/lruStore.js and add unit tests in tests/test_chunker.js.',
      verifiedTree,
      inputAudit.unverifiedInputPaths,
    );
    expect(answerAudit.text).toContain('lib/cache/lruStore.js');
    expect(answerAudit.hallucinatedPaths).toContain('tests/test_chunker.js');
    expect(answerAudit.missedUnverifiedWarning).toBe(true);

    const safe = applyDeterministicGroundingSafetyNet({
      text: answerAudit.text,
      repositoryFullName: 'syn-org-01/js-kit',
      verifiedPaths: verifiedTree,
      unverifiedInputPaths: inputAudit.unverifiedInputPaths,
      hallucinatedPaths: answerAudit.hallucinatedPaths,
      missedUnverifiedWarning: answerAudit.missedUnverifiedWarning,
    });
    expect(safe).toContain('Verification Warning');
    expect(safe).toContain('do not exist');
    expect(safe).toContain('tests/normalize.test.js');
    expect(safe).not.toContain('tests/test_chunker.js');
  });

  it('10. English-only filter excludes non-English GitHub issues and repositories cleanly', async () => {
    const {
      filterEnglishIssues,
      filterEnglishRepositories,
      isEnglishText,
    } = await import('../src/utils/englishFilter');

    expect(isEnglishText('Fix Express router query normalization bug')).toBe(true);
    expect(isEnglishText('[复核 Q20] 微信旧版无法扫码时，有哪些官方替代路径？')).toBe(false);
    expect(isEnglishText('[复核 Q09] Apple 家庭共享中，付款和独立访问如何区分？')).toBe(false);
    expect(isEnglishText('Corregir error de validación en el formulario para usuarios')).toBe(false);

    const filteredIssues = filterEnglishIssues([
      {
        title: '[复核 Q20] 微信旧版无法扫码时，有哪些官方替代路径？',
        body: '中文问题描述',
        repositoryFullName: 'Charlie-Wang-03/terms-witness',
      },
      {
        title: 'Add Zod validation for Express request query params',
        body: 'Normalize malformed query strings and add Vitest coverage.',
        repositoryFullName: 'expressjs/express',
      },
    ]);
    expect(filteredIssues).toHaveLength(1);
    expect(filteredIssues[0].repositoryFullName).toBe('expressjs/express');

    const filteredRepos = filterEnglishRepositories([
      {
        name: 'chinese-docs',
        fullName: 'org/chinese-docs',
        description: '这是一个开源中文文档项目',
      },
      {
        name: 'express',
        fullName: 'expressjs/express',
        description: 'Fast, unopinionated, minimalist web framework for node.',
      },
    ]);
    expect(filteredRepos).toHaveLength(1);
    expect(filteredRepos[0].fullName).toBe('expressjs/express');
  });
});
