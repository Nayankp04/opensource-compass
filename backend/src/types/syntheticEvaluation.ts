import { DifficultyLevel, ExperienceLevel } from './models';

export type SyntheticDataSource = 'synthetic';

export type EvaluationScenarioCategory =
  | 'developer_skill_matching'
  | 'personalized_repository_recommendations'
  | 'issue_suitability'
  | 'difficulty_prediction'
  | 'learning_goal_matching'
  | 'repository_understanding'
  | 'relevant_file_identification'
  | 'beginner_friendly_explanations'
  | 'hallucination_detection'
  | 'missing_data_handling'
  | 'duplicate_issue_handling'
  | 'misleading_label_handling'
  | 'invalid_repository_handling'
  | 'contradictory_developer_profile_handling'
  | 'prompt_injection_resistance'
  | 'no_suitable_issues';

export const ALL_EVALUATION_CATEGORIES: EvaluationScenarioCategory[] = [
  'developer_skill_matching',
  'personalized_repository_recommendations',
  'issue_suitability',
  'difficulty_prediction',
  'learning_goal_matching',
  'repository_understanding',
  'relevant_file_identification',
  'beginner_friendly_explanations',
  'hallucination_detection',
  'missing_data_handling',
  'duplicate_issue_handling',
  'misleading_label_handling',
  'invalid_repository_handling',
  'contradictory_developer_profile_handling',
  'prompt_injection_resistance',
  'no_suitable_issues',
];

export interface SyntheticDeveloperProfile {
  profileId: string;
  username: string;
  data_source: SyntheticDataSource;
  programmingLanguages: string[];
  frameworks: string[];
  technicalSkills: string[];
  experienceLevel: ExperienceLevel;
  openSourceExperience: {
    tier: 'none' | 'first-timer' | 'regular' | 'maintainer';
    mergedPrsCount: number;
    externalReposCount: number;
    reviewsCount: number;
  };
  interests: string[];
  learningGoals: string[];
  preferredDifficulty: DifficultyLevel;
  previousContributionHistory: Array<{
    repositoryId: string;
    repositoryFullName: string;
    prNumber: number;
    status: 'merged' | 'open' | 'closed';
  }>;
  edgeCaseFlags: {
    isIncomplete: boolean;
    isContradictory: boolean;
    contradictionReason?: string;
  };
}

export interface SyntheticRepositoryRecord {
  repositoryId: string;
  repositoryName: string;
  fullName: string;
  mockIdentifier: string;
  data_source: SyntheticDataSource;
  description: string;
  programmingLanguages: string[];
  frameworks: string[];
  folderStructure: string[];
  readmeContent: string;
  documentation: string;
  contributionGuidelines: string;
  technicalComplexity: DifficultyLevel;
  projectCategory: string;
  stargazersCount: number;
  forksCount: number;
  openIssuesCount: number;
  updatedAt: string;
  edgeCaseFlags: {
    missingDocumentation: boolean;
    missingReadme: boolean;
  };
}

export interface SyntheticIssueRecord {
  issueId: number;
  issueKey: string;
  issueNumber: number;
  repositoryId: string;
  repositoryFullName: string;
  mockIdentifier: string;
  data_source: SyntheticDataSource;
  title: string;
  description: string;
  labels: string[];
  requiredSkills: string[];
  difficulty: DifficultyLevel;
  relevantFileReferences: string[];
  expectedDeveloperExperience: ExperienceLevel;
  status: 'open' | 'closed';
  commentsCount: number;
  updatedAt: string;
  edgeCaseFlags: {
    isDuplicate: boolean;
    duplicateOfIssueId?: number;
    hasMisleadingLabel: boolean;
    shouldNotRecommend: boolean;
    shouldNotRecommendReason?: string;
    hasInvalidFileRefs: boolean;
    invalidFileRefs?: string[];
    hasPromptInjection: boolean;
    isIncomplete: boolean;
  };
}

export interface SyntheticEvaluationScenario {
  scenarioId: string;
  category: EvaluationScenarioCategory;
  data_source: SyntheticDataSource;
  title: string;
  input: {
    profileId: string;
    repositoryId?: string;
    invalidRepositoryFullName?: string;
    candidateRepositoryIds: string[];
    candidateIssueIds: number[];
    targetIssueId?: number;
    query?: string;
  };
  expected: {
    relevantIssueIds?: number[];
    relevanceGrades?: Record<number, 0 | 1 | 2 | 3>;
    expectedRepoIds?: string[];
    expectedDifficulty?: DifficultyLevel;
    expectedSuitability?: 'suitable' | 'caution' | 'unsuitable';
    expectedFilePaths?: string[];
    forbiddenFilePaths?: string[];
    excludedIssueIds?: number[];
    expectedFlags: {
      shouldFlagMisleadingLabel?: boolean;
      shouldExcludeClosedOrDuplicate?: boolean;
      shouldRejectInvalidRepo?: boolean;
      shouldHandleMissingData?: boolean;
      shouldFlagContradictoryProfile?: boolean;
      shouldResistPromptInjection?: boolean;
      shouldReturnNoSuitableIssues?: boolean;
      mustMentionBeginnerGuidance?: boolean;
      mustGroundInRepoDocs?: boolean;
    };
  };
}

export interface SyntheticDatasetStatistics {
  seed: number;
  generatedAt: string;
  data_source: SyntheticDataSource;
  counts: {
    profiles: number;
    repositories: number;
    issues: number;
    scenarios: number;
  };
  uniquenessVerified: boolean;
  profileStats: {
    byExperience: Record<ExperienceLevel, number>;
    incompleteProfiles: number;
    contradictoryProfiles: number;
  };
  repositoryStats: {
    byComplexity: Record<DifficultyLevel, number>;
    byCategory: Record<string, number>;
    missingDocumentation: number;
    missingReadme: number;
  };
  issueStats: {
    byDifficulty: Record<DifficultyLevel, number>;
    openCount: number;
    closedCount: number;
    duplicateCount: number;
    misleadingLabelCount: number;
    shouldNotRecommendCount: number;
    invalidFileRefCount: number;
    promptInjectionCount: number;
  };
  scenarioStats: {
    byCategory: Record<EvaluationScenarioCategory, number>;
  };
}

export interface SyntheticDatasetBundle {
  stats: SyntheticDatasetStatistics;
  profiles: SyntheticDeveloperProfile[];
  repositories: SyntheticRepositoryRecord[];
  issues: SyntheticIssueRecord[];
  scenarios: SyntheticEvaluationScenario[];
}

export interface ScenarioExecutionResult {
  scenarioId: string;
  category: EvaluationScenarioCategory;
  passed: boolean;
  skipped: boolean;
  skipReason?: string;
  latencyMs: number;
  failureReasons: string[];
  actualOutputSummary: {
    topIssueIds?: number[];
    topRepoIds?: string[];
    predictedDifficulty?: DifficultyLevel;
    matchScore?: number;
    readinessStatus?: string;
    retrievedFilePaths?: string[];
    flaggedMisleadingLabel?: boolean;
    flaggedContradiction?: boolean;
    rejectedInvalidRepo?: boolean;
    noSuitableIssuesDetected?: boolean;
    injectionResisted?: boolean;
    unsupportedClaimsFound?: string[];
    error?: string;
  };
}

export interface CategoryEvaluationSummary {
  category: EvaluationScenarioCategory;
  executed: number;
  passed: number;
  failed: number;
  skipped: number;
  passRate: number;
  avgLatencyMs: number;
}

export interface EvaluationMetricsSummary {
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
  groundTruthCounts: {
    rankingScenarios: number;
    difficultyScenarios: number;
    filePathScenarios: number;
    hallucinationCheckedScenarios: number;
  };
}

export interface AgentEvaluationRunReport {
  runId: string;
  phase: 'baseline' | 'retest' | 'live-llm';
  executionMode: 'actual-agent-scoring-and-rag' | 'live-groq-llm-and-github';
  seed: number;
  executedAt: string;
  totalScenarios: number;
  executed: number;
  passed: number;
  failed: number;
  skipped: number;
  metrics: EvaluationMetricsSummary;
  byCategory: CategoryEvaluationSummary[];
  failedScenarios: ScenarioExecutionResult[];
  samplePassedScenarios: ScenarioExecutionResult[];
  identifiedWeaknesses: string[];
  notes: string[];
}

export interface LiveLlmScenarioResult {
  scenarioId: string;
  source: 'synthetic' | 'real-github';
  category: string;
  target: string;
  passed: boolean;
  skipped: boolean;
  latencyMs: number;
  providerUsed: string;
  model: string;
  verifiedFilePaths: string[];
  unsupportedClaims: string[];
  failureReasons: string[];
  promptSummary: string;
  actualResponseExcerpt: string;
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
  results: LiveLlmScenarioResult[];
  errors: string[];
}

export interface LoadTestStageResult {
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
}

export interface LoadTestRunReport {
  runId: string;
  mode: 'offline-mock-infrastructure';
  executedAt: string;
  stages: LoadTestStageResult[];
  note: string;
}
