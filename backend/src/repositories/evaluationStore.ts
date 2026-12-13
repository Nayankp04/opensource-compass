import { db, isFirestoreAvailable, withFirestoreFallback } from '../config/firebaseAdmin';
import {
  CodeEvaluationResult,
  EvaluationDataset,
  HumanAssessmentRecord,
  MatchWeights,
  RagBenchmarkResult,
  RecommendationBenchmarkResult,
} from '../types/models';
import { BUILTIN_EVALUATION_DATASETS } from '../services/evaluation/builtinBenchmarks';
import { DEFAULT_MATCH_WEIGHTS, normalizeWeights } from '../services/intelligence/recommendationEngine';

const EVAL_DATASETS_COL = 'research_evaluation_datasets';
const EVAL_REC_RUNS_COL = 'research_recommendation_runs';
const EVAL_RAG_RUNS_COL = 'research_rag_runs';
const EVAL_CODE_RUNS_COL = 'research_code_runs';
const EVAL_HUMAN_COL = 'research_human_assessments';

// Strictly isolated in-memory storage for research evaluation artifacts (never mixed with user data)
const evaluationMemoryStore = {
  datasets: new Map<string, EvaluationDataset>(),
  recommendationRuns: new Map<string, RecommendationBenchmarkResult>(),
  ragRuns: new Map<string, RagBenchmarkResult>(),
  codeRuns: new Map<string, CodeEvaluationResult>(),
  humanAssessments: new Map<string, HumanAssessmentRecord>(),
  configuredWeights: { ...DEFAULT_MATCH_WEIGHTS } as MatchWeights,
};

for (const ds of BUILTIN_EVALUATION_DATASETS) {
  evaluationMemoryStore.datasets.set(ds.datasetId, ds);
}

export const evaluationStore = {
  getConfiguredWeights(): MatchWeights {
    return { ...evaluationMemoryStore.configuredWeights };
  },

  setConfiguredWeights(weights: Partial<MatchWeights>): MatchWeights {
    evaluationMemoryStore.configuredWeights = normalizeWeights(weights);
    return { ...evaluationMemoryStore.configuredWeights };
  },

  async listDatasets(): Promise<EvaluationDataset[]> {
    const map = new Map<string, EvaluationDataset>();
    for (const ds of BUILTIN_EVALUATION_DATASETS) {
      map.set(ds.datasetId, ds);
    }
    for (const ds of evaluationMemoryStore.datasets.values()) {
      map.set(ds.datasetId, ds);
    }
    await withFirestoreFallback(
      async (firestore) => {
        const snap = await firestore.collection(EVAL_DATASETS_COL).get();
        for (const doc of snap.docs) {
          const data = doc.data() as EvaluationDataset;
          map.set(data.datasetId, data);
        }
      },
      () => {},
    );
    return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getDataset(datasetId: string): Promise<EvaluationDataset | null> {
    if (evaluationMemoryStore.datasets.has(datasetId)) {
      return evaluationMemoryStore.datasets.get(datasetId)!;
    }
    return withFirestoreFallback(
      async (firestore) => {
        const snap = await firestore.collection(EVAL_DATASETS_COL).doc(datasetId).get();
        return snap.exists ? (snap.data() as EvaluationDataset) : null;
      },
      () => null,
    );
  },

  async saveDataset(dataset: EvaluationDataset): Promise<EvaluationDataset> {
    evaluationMemoryStore.datasets.set(dataset.datasetId, dataset);
    await withFirestoreFallback(
      async (firestore) => {
        await firestore.collection(EVAL_DATASETS_COL).doc(dataset.datasetId).set(dataset);
      },
      () => {},
    );
    return dataset;
  },

  async saveRecommendationRun(
    run: RecommendationBenchmarkResult,
  ): Promise<RecommendationBenchmarkResult> {
    evaluationMemoryStore.recommendationRuns.set(run.runId, run);
    await withFirestoreFallback(
      async (firestore) => {
        await firestore.collection(EVAL_REC_RUNS_COL).doc(run.runId).set(run);
      },
      () => {},
    );
    return run;
  },

  async listRecommendationRuns(): Promise<RecommendationBenchmarkResult[]> {
    return withFirestoreFallback(
      async (firestore) => {
        if (!isFirestoreAvailable() || !db) {
          return Array.from(evaluationMemoryStore.recommendationRuns.values()).sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          );
        }
        const snap = await firestore.collection(EVAL_REC_RUNS_COL).get();
        return snap.docs
          .map((d) => d.data() as RecommendationBenchmarkResult)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      () =>
        Array.from(evaluationMemoryStore.recommendationRuns.values()).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt),
        ),
    );
  },

  async saveRagRun(run: RagBenchmarkResult): Promise<RagBenchmarkResult> {
    evaluationMemoryStore.ragRuns.set(run.runId, run);
    await withFirestoreFallback(
      async (firestore) => {
        await firestore.collection(EVAL_RAG_RUNS_COL).doc(run.runId).set(run);
      },
      () => {},
    );
    return run;
  },

  async listRagRuns(): Promise<RagBenchmarkResult[]> {
    return withFirestoreFallback(
      async (firestore) => {
        const snap = await firestore.collection(EVAL_RAG_RUNS_COL).get();
        return snap.docs
          .map((d) => d.data() as RagBenchmarkResult)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      () =>
        Array.from(evaluationMemoryStore.ragRuns.values()).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt),
        ),
    );
  },

  async saveCodeRun(run: CodeEvaluationResult): Promise<CodeEvaluationResult> {
    evaluationMemoryStore.codeRuns.set(run.runId, run);
    await withFirestoreFallback(
      async (firestore) => {
        await firestore.collection(EVAL_CODE_RUNS_COL).doc(run.runId).set(run);
      },
      () => {},
    );
    return run;
  },

  async listCodeRuns(): Promise<CodeEvaluationResult[]> {
    return withFirestoreFallback(
      async (firestore) => {
        const snap = await firestore.collection(EVAL_CODE_RUNS_COL).get();
        return snap.docs
          .map((d) => d.data() as CodeEvaluationResult)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      () =>
        Array.from(evaluationMemoryStore.codeRuns.values()).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt),
        ),
    );
  },

  async saveHumanAssessment(record: HumanAssessmentRecord): Promise<HumanAssessmentRecord> {
    evaluationMemoryStore.humanAssessments.set(record.assessmentId, record);
    await withFirestoreFallback(
      async (firestore) => {
        await firestore.collection(EVAL_HUMAN_COL).doc(record.assessmentId).set(record);
      },
      () => {},
    );
    return record;
  },

  async listHumanAssessments(runId?: string): Promise<HumanAssessmentRecord[]> {
    const items = await withFirestoreFallback(
      async (firestore) => {
        const snap = await firestore.collection(EVAL_HUMAN_COL).get();
        return snap.docs.map((d) => d.data() as HumanAssessmentRecord);
      },
      () => Array.from(evaluationMemoryStore.humanAssessments.values()),
    );
    const filtered = runId ? items.filter((i) => i.runId === runId) : items;
    return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
};
