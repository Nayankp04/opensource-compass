export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';
export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export interface UserRecord {
  uid: string;
  githubId?: number;
  displayName: string;
  email: string;
  emailVerified?: boolean;
  avatar: string;
  githubUsername: string;
  githubProfileUrl?: string;
  authProvider?: 'github' | 'test';
  grantedScopes?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ProjectExperienceItem {
  repositoryName: string;
  language: string | null;
  complexity: DifficultyLevel;
  projectType: string;
  summary: string;
  stars: number;
  forks: number;
  recentCommitCount: number;
}

export interface ContributionEvidenceSummary {
  commitsAnalyzed: number;
  pullRequestsCreated: number | 'unavailable';
  pullRequestsMerged: number | 'unavailable';
  issuesCreated: number | 'unavailable';
  issuesParticipated: number | 'unavailable';
  codeReviews: number | 'unavailable';
  externalReposContributed: string[];
  recentlyActiveRepositories: string[];
  unavailableNotes: string[];
}

export interface DeveloperProfile {
  uid: string;
  githubUsername?: string;
  developerLevel?: string;
  primaryLanguages: string[];
  secondaryLanguages: string[];
  programmingLanguages: string[];
  frameworks: string[];
  technologies: string[];
  databases: string[];
  skills: string[];
  confirmedSkills: string[];
  probableSkills: string[];
  selfReportedSkills: string[];
  unknownSkills: string[];
  skillGaps: string[];
  interests: string[];
  learningGoals?: string[];
  preferredCategories: string[];
  preferredDifficulty: DifficultyLevel;
  experienceLevel: ExperienceLevel;
  recommendedDifficulty?: string;
  data_source?: 'synthetic' | 'github';
  inferredSkills: string[];
  declaredSkills: string[];
  projectExperience: ProjectExperienceItem[];
  contributionExperience?: ContributionEvidenceSummary;
  analysisConfidence?: Record<string, number>;
  evidence: string[];
  unavailableData?: string[];
  aiSummary?: string;
  observedEvidence?: {
    repoCount: number;
    languageBytes: Record<string, number>;
    topTopics: string[];
    analyzedRepositories: string[];
    note: string;
  };
  profileLastAnalyzedAt?: string;
  sourceDataTimestamp?: string;
  profileVersion?: number;
  analysisStatus?: 'idle' | 'running' | 'completed' | 'failed';
  onboardingCompleted?: boolean;
}

export type AnalysisStage =
  | 'connecting_github'
  | 'fetching_profile'
  | 'analyzing_repositories'
  | 'running_groq_intelligence'
  | 'discovering_recommendations'
  | 'completed'
  | 'failed';

export interface DeveloperAnalysisJobStatus {
  uid: string;
  githubUsername: string;
  status: 'idle' | 'running' | 'completed' | 'failed';
  stage: AnalysisStage;
  stageMessage: string;
  stagesCompleted: AnalysisStage[];
  startedAt?: string;
  completedAt?: string;
  error?: string;
}

export interface GroqUsageMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  lastModelUsed: string;
  lastUpdatedAt: string;
}

export interface AgentConversationRecord {
  documentId: string;
  uid: string;
  repositoryFullName: string;
  issueNumber?: number;
  action: string;
  promptSummary: string;
  responseSummary: string;
  modelUsed: string;
  createdAt: string;
}

export interface GitHubUserSummary {
  login: string;
  name: string | null;
  avatarUrl: string;
  bio: string | null;
  htmlUrl: string;
  publicRepos: number;
  followers: number;
  following: number;
  location: string | null;
  company: string | null;
  createdAt: string;
  isDemoData?: boolean;
}

export type ReadinessStatus = 'Ready Now' | 'Ready with Guidance' | 'Preparation Recommended';

export interface DeveloperReadinessAssessment {
  status: ReadinessStatus;
  readinessScore: number;
  dimensions: {
    technicalSkillReadiness: number;
    repositoryFamiliarity: number;
    experienceAlignment: number;
    testingReadiness: number;
  };
  strengths: string[];
  preparationSuggestions: string[];
  missingEvidenceNote?: string;
}

export interface RepositoryRecommendationDetails {
  overallScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  estimatedComplexity: DifficultyLevel;
  readiness: DeveloperReadinessAssessment;
  supportingEvidence: string[];
  explanation: string;
  disclaimer: string;
}

export interface GitHubRepositorySummary {
  id: number;
  name: string;
  fullName: string;
  owner: {
    login: string;
    avatarUrl: string;
  };
  description: string | null;
  htmlUrl: string;
  language: string | null;
  languages?: Record<string, number>;
  stargazersCount: number;
  forksCount: number;
  openIssuesCount: number;
  topics: string[];
  updatedAt: string;
  pushedAt: string;
  defaultBranch: string;
  license?: string | null;
  matchScore?: number;
  matchingSkills?: string[];
  recommendationDetails?: RepositoryRecommendationDetails;
  isDemoData?: boolean;
}

export interface MatchWeights {
  skillCompatibility: number;
  complexitySuitability: number;
  interestMatch: number;
  activitySuitability: number;
  experienceCompatibility: number;
}

export interface HistoricalIssueEvidence {
  repositoryFullName: string;
  evidenceAvailable: boolean;
  closedIssuesAnalyzed: number;
  issueDiscussionsAnalyzed: number;
  mergedPullRequestsAnalyzed: number;
  recurringSkills: string[];
  recurringModifiedPaths: string[];
  resolutionPatterns: string[];
  discussionInsights: string[];
  changeCategories: Record<string, number>;
  averageResolutionHours: number | null;
  sampleResolvedIssues: Array<{
    number: number;
    title: string;
    htmlUrl: string;
    closedAt: string;
    labels: string[];
    extractedSkills: string[];
    commentCount?: number;
    linkedPrNumber?: number | null;
  }>;
  sampleMergedPrs: Array<{
    number: number;
    title: string;
    htmlUrl: string;
    mergedAt: string;
    changedFiles: string[];
    additions?: number;
    deletions?: number;
    linkedIssueNumbers?: number[];
  }>;
  missingEvidence: string[];
}

export interface IssueMatchBreakdown {
  overallScore: number;
  weights: MatchWeights;
  components: {
    skillCompatibility: number;
    complexitySuitability: number;
    interestMatch: number;
    activitySuitability: number;
    experienceCompatibility: number;
  };
  matchingSkills: string[];
  missingSkills: string[];
  requiredSkills: string[];
  estimatedDifficulty: DifficultyLevel;
  estimatedEffort: string;
  readiness: DeveloperReadinessAssessment;
  supportingEvidence: string[];
  explanation: string;
  recommendation: string;
  disclaimer: string;
  labelCaution?: string;
  unverifiedFileRefs?: string[];
}

export interface GitHubIssueSummary {
  id: number;
  number: number;
  title: string;
  body: string;
  state: 'open' | 'closed';
  htmlUrl: string;
  repositoryFullName: string;
  repositoryUrl: string;
  labels: string[];
  commentsCount: number;
  createdAt: string;
  updatedAt: string;
  closedAt?: string | null;
  author: {
    login: string;
    avatarUrl: string;
  };
  repositoryLanguage?: string | null;
  repositoryTopics?: string[];
  match?: IssueMatchBreakdown;
  isDemoData?: boolean;
}

export interface GitHubPullRequestSummary {
  id: number;
  number: number;
  title: string;
  state: string;
  mergedAt: string | null;
  htmlUrl: string;
  user: string;
  createdAt: string;
  changedFiles?: string[];
}

export interface CodeChunk {
  id: string;
  repository: string;
  branch: string;
  filePath: string;
  language: string;
  symbolName?: string;
  symbolKind?: string;
  fileRole?: 'source' | 'test' | 'config' | 'docs';
  directory?: string;
  startLine?: number;
  endLine?: number;
  lineCount?: number;
  tokenEstimate?: number;
  contentHash?: string;
  chunkIndex: number;
  content: string;
  sourceUrl: string;
  embedding?: number[];
  score?: number;
  rankingExplanation?: string;
}

export interface RepositoryExclusionBreakdown {
  binaryOrAsset: number;
  dependencyFolder: number;
  generatedOrLockfile: number;
  sensitiveFile: number;
  oversized: number;
}

export interface RepositoryIndexStatus {
  repositoryId: string;
  repositoryFullName: string;
  branch: string;
  status: 'idle' | 'indexing' | 'indexed' | 'failed';
  retrievalMode: 'semantic' | 'lexical';
  totalFilesScanned: number;
  indexedFiles: number;
  totalChunks: number;
  totalContextTokens?: number;
  skippedFiles: number;
  treeTruncated?: boolean;
  priorityStrategy?: string;
  exclusionBreakdown?: RepositoryExclusionBreakdown;
  languagesIndexed?: Record<string, number>;
  moduleBreakdown?: Record<string, number>;
  indexedAt?: string;
  error?: string;
  files: string[];
}

export interface AIContributionGuide {
  issueOverview: string;
  problemExplanation: string;
  whyThisIssueExists: string;
  requiredTechnicalSkills: string[];
  repositoryArchitecture: string;
  relevantSourceFiles: Array<{
    path: string;
    reason: string;
    sourceUrl?: string;
  }>;
  importantFunctions: Array<{
    name: string;
    filePath: string;
    purpose: string;
  }>;
  implementationStrategy: string[];
  suggestedCodeChanges: string;
  testingStrategy: string[];
  potentialChallenges: string[];
  nextSteps: string[];
  historicalEvidence?: HistoricalIssueEvidence;
  providerUsed: string;
  isDemoResponse: boolean;
  retrievedChunksCount: number;
}

export type ContributionStatus =
  | 'Saved'
  | 'Planned'
  | 'In Progress'
  | 'PR Submitted'
  | 'Merged'
  | 'Closed'
  | 'Abandoned';

export interface ContributionRecord {
  documentId: string;
  uid: string;
  repositoryName: string;
  issueNumber: number;
  issueTitle: string;
  issueUrl: string;
  pullRequestUrl?: string;
  status: ContributionStatus;
  notes: string;
  verificationSource: 'manual' | 'github-verified';
  githubVerifiedAt?: string;
  githubPrState?: 'open' | 'closed' | 'merged' | 'unverified';
  githubVerificationNote?: string;
  testResultStatus?: 'not-run' | 'passed' | 'failed';
  testPassRate?: number;
  developerFeedback?: {
    rating?: number;
    helpfulness?: string;
    blockers?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ContributionEffectivenessSummary {
  totalAttempted: number;
  manualCount: number;
  githubVerifiedCount: number;
  prsSubmitted: number;
  manualPrsSubmitted: number;
  githubVerifiedOpenPrs: number;
  githubVerifiedClosedPrs: number;
  prsVerifiedMerged: number;
  mergeRateVerified: number | null;
  avgTestPassRate: number | null;
  testsPassedCount: number;
  testsFailedCount: number;
  feedbackCount: number;
  avgFeedbackRating: number | null;
  statusBreakdown: Record<ContributionStatus, number>;
  evidenceNote: string;
}

export type SavedItemStatus = 'Bookmarked' | 'Reading' | 'In Progress' | 'Completed';

export interface SavedRepositoryRecord {
  documentId: string;
  uid: string;
  repositoryId: number;
  fullName: string;
  description?: string;
  language?: string | null;
  stars?: number;
  repositoryUrl: string;
  notes?: string;
  itemStatus?: SavedItemStatus;
  createdAt: string;
}

export interface SavedIssueRecord {
  documentId: string;
  uid: string;
  issueId: number;
  issueNumber: number;
  repositoryName: string;
  issueTitle: string;
  issueUrl: string;
  requiredSkills: string[];
  matchScore: number;
  status: ContributionStatus;
  notes?: string;
  itemStatus?: SavedItemStatus;
  createdAt: string;
}

export interface SavedResourceRecord {
  documentId: string;
  uid: string;
  kind: 'learning-resource' | 'implementation-plan';
  title: string;
  repositoryFullName?: string;
  issueNumber?: number;
  url?: string;
  content: string;
  notes?: string;
  itemStatus: SavedItemStatus;
  createdAt: string;
}

export interface LearningRoadmapStage {
  stageNumber: 1 | 2 | 3 | 4;
  levelLabel: string;
  title: string;
  summary: string;
  completed: boolean;
  concepts: string[];
  recommendedRepositories: Array<{
    fullName: string;
    url: string;
    description: string;
    language: string | null;
    usefulPaths: string[];
    prerequisites: string[];
    relationToGoal: string;
  }>;
  documentationLinks: Array<{ label: string; url: string }>;
  youtubeResources: Array<{ title: string; channelOrSource: string; url: string; note: string }>;
  practicalExercises: string[];
  miniProject: string;
  practiceIssues: Array<{
    title: string;
    repositoryName: string;
    issueNumber: number;
    issueUrl: string;
    difficulty: DifficultyLevel;
  }>;
}

export interface StructuredLearningRoadmap {
  documentId?: string;
  uid: string;
  goal: string;
  existingMatchedSkills: string[];
  missingSkills: string[];
  stages: LearningRoadmapStage[];
  generatedAt: string;
}

export interface LearningPathItem {
  documentId: string;
  uid: string;
  skillName: string;
  priority: 'high' | 'medium' | 'low';
  level: DifficultyLevel;
  reasonToLearn: string;
  suggestedTopics: string[];
  relatedIssues: Array<{
    title: string;
    repositoryName: string;
    issueUrl: string;
  }>;
  progress: number;
  resources: string[];
}

export interface NotificationItem {
  documentId: string;
  uid: string;
  title: string;
  description: string;
  read: boolean;
  createdAt: string;
}

// =========================================================================
// Isolated Research Evaluation Data Models (stored separately from users)
// =========================================================================

export interface EvaluationDatasetItem {
  issue: GitHubIssueSummary;
  relevanceGrade: 0 | 1 | 2 | 3; // 0=irrelevant, 1=marginal, 2=relevant, 3=highly relevant
}

export interface EvaluationDataset {
  datasetId: string;
  name: string;
  description: string;
  language?: string;
  category?: string;
  developerProfile: Partial<DeveloperProfile>;
  items: EvaluationDatasetItem[];
  createdAt: string;
  isBuiltIn?: boolean;
}

export interface StrategyEvaluationMetrics {
  strategy: 'baseline-good-first-issue' | 'skill-based' | 'proposed-personalized';
  label: string;
  precisionAtK: number;
  recallAtK: number;
  ndcgAtK: number;
  rankedIssueIds: number[];
}

export interface RecommendationBenchmarkResult {
  runId: string;
  datasetId: string;
  datasetName: string;
  k: number;
  weights: MatchWeights;
  strategies: StrategyEvaluationMetrics[];
  createdAt: string;
}

export interface RagEvaluationQueryCase {
  queryId: string;
  query: string;
  expectedFilePaths: string[];
}

export interface RagBenchmarkResult {
  runId: string;
  repositoryId: string;
  k: number;
  retrievalMode: 'semantic' | 'lexical';
  recallAtK: number;
  mrr: number;
  perQuery: Array<{
    queryId: string;
    query: string;
    recallAtK: number;
    reciprocalRank: number;
    retrievedPaths: string[];
    expectedPaths: string[];
  }>;
  createdAt: string;
}

export interface CodeEvaluationResult {
  runId: string;
  label: string;
  language: string;
  framework: string;
  testsAvailable: boolean;
  status: 'passed' | 'failed' | 'no-tests-available' | 'error';
  totalTests: number;
  passedTests: number;
  failedTests: number;
  passRate: number | null;
  testDetails: Array<{
    name: string;
    passed: boolean;
    error?: string;
  }>;
  note: string;
  createdAt: string;
}

export interface HumanAssessmentRecord {
  assessmentId: string;
  runId: string;
  strategy: string;
  evaluatorRole: string;
  relevanceRating: number; // 1..5
  clarityRating: number; // 1..5
  readinessAccuracyRating: number; // 1..5
  notes: string;
  createdAt: string;
}
