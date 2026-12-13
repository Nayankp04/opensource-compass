import { api } from './api';
import {
  CodeEvaluationResult,
  EvaluationDataset,
  HumanAssessmentRecord,
  HumanAssessmentSummary,
  RagBenchmarkResult,
  RagEvaluationQueryCase,
  RecommendationBenchmarkResult,
} from '../types/evaluation';
import { MatchWeights } from '../types/issue';

export const evaluationService = {
  async getWeights() {
    const res = await api.get<{ success: boolean; data: MatchWeights }>('/evaluation/weights');
    return res.data.data;
  },

  async updateWeights(weights: MatchWeights) {
    const res = await api.put<{ success: boolean; data: MatchWeights }>('/evaluation/weights', weights);
    return res.data.data;
  },

  async listDatasets() {
    const res = await api.get<{ success: boolean; data: EvaluationDataset[] }>('/evaluation/datasets');
    return res.data.data;
  },

  async createDataset(payload: {
    name: string;
    description: string;
    language?: string;
    category?: string;
    developerProfile: Record<string, unknown>;
    items: Array<{ relevanceGrade: 0 | 1 | 2 | 3; issue: Record<string, unknown> }>;
  }) {
    const res = await api.post<{ success: boolean; data: EvaluationDataset }>(
      '/evaluation/datasets',
      payload
    );
    return res.data.data;
  },

  async runRecommendationBenchmark(payload: {
    datasetId: string;
    k?: number;
    weights?: MatchWeights;
  }) {
    const res = await api.post<{ success: boolean; data: RecommendationBenchmarkResult }>(
      '/evaluation/recommendations/run',
      payload
    );
    return res.data.data;
  },

  async listRecommendationRuns() {
    const res = await api.get<{ success: boolean; data: RecommendationBenchmarkResult[] }>(
      '/evaluation/recommendations/runs'
    );
    return res.data.data;
  },

  async runRagBenchmark(payload: {
    repositoryId?: string;
    k?: number;
    queries?: RagEvaluationQueryCase[];
  }) {
    const res = await api.post<{ success: boolean; data: RagBenchmarkResult }>(
      '/evaluation/rag/run',
      payload
    );
    return res.data.data;
  },

  async listRagRuns() {
    const res = await api.get<{ success: boolean; data: RagBenchmarkResult[] }>(
      '/evaluation/rag/runs'
    );
    return res.data.data;
  },

  async evaluateCode(payload: {
    label: string;
    language: string;
    framework: string;
    sourceCode: string;
    testCode?: string;
    externalTestResults?: Array<{ name: string; passed: boolean; error?: string }>;
  }) {
    const res = await api.post<{ success: boolean; data: CodeEvaluationResult }>(
      '/evaluation/code/run',
      payload
    );
    return res.data.data;
  },

  async listCodeRuns() {
    const res = await api.get<{ success: boolean; data: CodeEvaluationResult[] }>(
      '/evaluation/code/runs'
    );
    return res.data.data;
  },

  async submitHumanAssessment(payload: {
    runId: string;
    strategy: string;
    evaluatorRole: string;
    relevanceRating: number;
    clarityRating: number;
    readinessAccuracyRating: number;
    notes?: string;
  }) {
    const res = await api.post<{ success: boolean; data: HumanAssessmentRecord }>(
      '/evaluation/human-assessments',
      payload
    );
    return res.data.data;
  },

  async listHumanAssessments(runId?: string) {
    const res = await api.get<{
      success: boolean;
      data: { records: HumanAssessmentRecord[]; summaryByStrategy: HumanAssessmentSummary[] };
    }>('/evaluation/human-assessments', { params: runId ? { runId } : undefined });
    return res.data.data;
  },

  async runCrossProject(useLiveGitHub = false) {
    const res = await api.post<{
      success: boolean;
      data: {
        buckets: Array<{
          language: string;
          category: string;
          issueCount: number;
          averageMatchScore: number;
          averageReadinessScore: number;
          readyNowCount: number;
          topIssueTitle: string | null;
          source: 'live-github' | 'benchmark-matrix';
        }>;
        languagesTested: string[];
        categoriesTested: string[];
        overallMeanScore: number;
        note: string;
      };
    }>('/evaluation/cross-project', { useLiveGitHub });
    return res.data.data;
  },
};
