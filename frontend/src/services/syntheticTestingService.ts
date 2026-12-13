import { api } from './api';

export interface SyntheticDatasetStatistics {
  seed: number;
  generatedAt: string;
  data_source: 'synthetic';
  counts: {
    profiles: number;
    repositories: number;
    issues: number;
    scenarios: number;
  };
  uniquenessVerified: boolean;
  profileStats: {
    byExperience: Record<string, number>;
    incompleteProfiles: number;
    contradictoryProfiles: number;
  };
  repositoryStats: {
    byComplexity: Record<string, number>;
    byCategory: Record<string, number>;
    missingDocumentation: number;
    missingReadme: number;
  };
  issueStats: {
    byDifficulty: Record<string, number>;
    openCount: number;
    closedCount: number;
    duplicateCount: number;
    misleadingLabelCount: number;
    shouldNotRecommendCount: number;
    invalidFileRefCount: number;
    promptInjectionCount: number;
  };
  scenarioStats: {
    byCategory: Record<string, number>;
  };
}

export interface AgentEvaluationRunReport {
  runId: string;
  phase: 'baseline' | 'retest' | 'live-llm';
  executionMode: string;
  seed: number;
  executedAt: string;
  totalScenarios: number;
  executed: number;
  passed: number;
  failed: number;
  skipped: number;
  metrics: {
    precisionAt5: number | null;
    recallAt5: number | null;
    ndcgAt5: number | null;
    recommendationRelevance: number | null;
    difficultyClassificationAccuracy: number | null;
    verifiedFilePathAccuracy: number | null;
    unsupportedClaimRate: number | null;
    testPassRate: number;
    avgLatencyMs: number;
    p50LatencyMs: number;
    p95LatencyMs: number;
    p99LatencyMs: number;
    failureAndErrorRate: number;
    groundTruthCounts: Record<string, number>;
  };
  byCategory: Array<{
    category: string;
    executed: number;
    passed: number;
    failed: number;
    skipped: number;
    passRate: number;
    avgLatencyMs: number;
  }>;
  failedScenarios: Array<{
    scenarioId: string;
    category: string;
    passed: boolean;
    latencyMs: number;
    failureReasons: string[];
    actualOutputSummary: Record<string, unknown>;
  }>;
  identifiedWeaknesses: string[];
  notes: string[];
}

export interface LiveLlmAndGitHubReport {
  runId: string;
  executedAt: string;
  model: string;
  syntheticScenariosExecuted: number;
  syntheticPassed: number;
  realGitHubReposExecuted: number;
  realGitHubPassed: number;
  unsupportedClaimRate: number | null;
  verifiedFilePathAccuracy: number | null;
  avgLatencyMs: number;
  p95LatencyMs: number;
  results: Array<{
    scenarioId: string;
    source: 'synthetic' | 'real-github';
    category: string;
    target: string;
    passed: boolean;
    latencyMs: number;
    providerUsed: string;
    verifiedFilePaths: string[];
    unsupportedClaims: string[];
    failureReasons: string[];
    promptSummary: string;
    actualResponseExcerpt: string;
  }>;
  errors: string[];
}

export interface LoadTestRunReport {
  runId: string;
  mode: string;
  executedAt: string;
  stages: Array<{
    concurrency: number;
    totalRequests: number;
    completedRequests: number;
    failedRequests: number;
    stoppedEarly: boolean;
    stopReason?: string;
    durationMs: number;
    requestsPerSecond: number;
    avgLatencyMs: number;
    p50LatencyMs: number;
    p95LatencyMs: number;
    p99LatencyMs: number;
    errorRate: number;
    cpuUserMs: number;
    cpuSystemMs: number;
    memoryRssMb: number;
    heapUsedMb: number;
    avgDbResponseTimeMs: number;
  }>;
  note: string;
}

export const syntheticTestingService = {
  async getOverview() {
    const res = await api.get<{
      success: boolean;
      data: {
        stats: SyntheticDatasetStatistics | null;
        categories: string[];
        baseline: AgentEvaluationRunReport | null;
        retest: AgentEvaluationRunReport | null;
        liveLlm: LiveLlmAndGitHubReport | null;
        loadTest: LoadTestRunReport | null;
        markdownReport: string;
      };
    }>('/evaluation/synthetic/overview');
    return res.data.data;
  },

  async generateDataset(payload: {
    seed?: number;
    profileCount?: number;
    repositoryCount?: number;
    issueCount?: number;
    scenarioCount?: number;
  }) {
    const res = await api.post<{ success: boolean; data: SyntheticDatasetStatistics }>(
      '/evaluation/synthetic/generate',
      payload,
    );
    return res.data.data;
  },

  async listProfiles(params: {
    page?: number;
    limit?: number;
    q?: string;
    experienceLevel?: string;
    edgeCase?: string;
  }) {
    const res = await api.get<{
      success: boolean;
      data: { total: number; page: number; limit: number; items: Array<Record<string, any>> };
    }>('/evaluation/synthetic/profiles', { params });
    return res.data.data;
  },

  async listRepositories(params: {
    page?: number;
    limit?: number;
    q?: string;
    complexity?: string;
    missingDocs?: boolean;
  }) {
    const res = await api.get<{
      success: boolean;
      data: { total: number; page: number; limit: number; items: Array<Record<string, any>> };
    }>('/evaluation/synthetic/repositories', { params });
    return res.data.data;
  },

  async listIssues(params: {
    page?: number;
    limit?: number;
    q?: string;
    difficulty?: string;
    status?: string;
    edgeCase?: string;
  }) {
    const res = await api.get<{
      success: boolean;
      data: { total: number; page: number; limit: number; items: Array<Record<string, any>> };
    }>('/evaluation/synthetic/issues', { params });
    return res.data.data;
  },

  async runAgentEvaluation(payload: { phase?: 'baseline' | 'retest'; maxScenarios?: number }) {
    const res = await api.post<{ success: boolean; data: AgentEvaluationRunReport }>(
      '/evaluation/synthetic/run',
      payload,
    );
    return res.data.data;
  },

  async runLiveEvaluation(maxSyntheticPerCategory = 1) {
    const res = await api.post<{ success: boolean; data: LiveLlmAndGitHubReport }>(
      '/evaluation/synthetic/run-live',
      { maxSyntheticPerCategory },
      { timeout: 180000 },
    );
    return res.data.data;
  },

  async runLoadTest(payload: {
    concurrencyLevels?: number[];
    requestsPerStageMultiplier?: number;
  }) {
    const res = await api.post<{ success: boolean; data: LoadTestRunReport }>(
      '/evaluation/synthetic/load-test',
      payload,
      { timeout: 120000 },
    );
    return res.data.data;
  },
};
