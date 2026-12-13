import { GitHubIssueSummary, MatchWeights } from './issue';
import { DeveloperProfile } from './user';

export interface EvaluationDatasetItem {
  issue: GitHubIssueSummary;
  relevanceGrade: 0 | 1 | 2 | 3;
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
  relevanceRating: number;
  clarityRating: number;
  readinessAccuracyRating: number;
  notes: string;
  createdAt: string;
}

export interface HumanAssessmentSummary {
  strategy: string;
  count: number;
  avgRelevance: number;
  avgClarity: number;
  avgReadinessAccuracy: number;
}
