import crypto from 'crypto';
import vm from 'vm';
import { evaluationStore } from '../../repositories/evaluationStore';
import {
  CodeEvaluationResult,
  DeveloperProfile,
  EvaluationDataset,
  EvaluationDatasetItem,
  HumanAssessmentRecord,
  MatchWeights,
  RagBenchmarkResult,
  RagEvaluationQueryCase,
  RecommendationBenchmarkResult,
  StrategyEvaluationMetrics,
} from '../../types/models';
import { ApiError } from '../../utils/ApiError';
import { analyzeIssueRequirements } from '../intelligence/issueAnalyzer';
import {
  getCombinedDeveloperSkills,
  normalizeWeights,
  recommendationEngine,
} from '../intelligence/recommendationEngine';
import { contextRetriever } from '../rag/contextRetriever';
import { vectorStoreProvider } from '../rag/vectorStoreProvider';
import {
  buildBuiltinRagBenchmarkChunks,
  BUILTIN_RAG_BENCHMARK_REPO_ID,
  BUILTIN_RAG_QUERIES,
} from './builtinBenchmarks';
import {
  computeMRR,
  ndcgAtK,
  pathRecallAtK,
  precisionAtK,
  recallAtK,
  reciprocalRank,
} from './metrics';

function rankBaselineGoodFirstIssue(items: EvaluationDatasetItem[]): number[] {
  return [...items]
    .sort((a, b) => {
      const gfiScore = (labels: string[]) => {
        const lower = labels.map((l) => l.toLowerCase());
        if (lower.some((l) => l.includes('good first issue') || l.includes('beginner'))) return 2;
        if (lower.some((l) => l.includes('help wanted'))) return 1;
        return 0;
      };
      const diff = gfiScore(b.issue.labels) - gfiScore(a.issue.labels);
      if (diff !== 0) return diff;
      return new Date(b.issue.updatedAt).getTime() - new Date(a.issue.updatedAt).getTime();
    })
    .map((item) => item.issue.id);
}

function rankSkillBasedOnly(
  items: EvaluationDatasetItem[],
  profile: Partial<DeveloperProfile>
): number[] {
  const devSkills = new Set(getCombinedDeveloperSkills(profile).map((s) => s.toLowerCase()));
  return [...items]
    .map((item) => {
      const analysis = analyzeIssueRequirements(item.issue);
      const matches = analysis.requiredSkills.filter((s) => devSkills.has(s.toLowerCase())).length;
      const score =
        analysis.requiredSkills.length > 0 ? matches / analysis.requiredSkills.length : 0;
      return { id: item.issue.id, score, matches };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.matches - a.matches;
    })
    .map((x) => x.id);
}

function rankProposedPersonalized(
  items: EvaluationDatasetItem[],
  profile: Partial<DeveloperProfile>,
  weights: MatchWeights
): number[] {
  return [...items]
    .map((item) => ({
      id: item.issue.id,
      score: recommendationEngine.scoreIssue(item.issue, profile, weights).overallScore,
    }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.id);
}

function buildStrategyMetrics(
  strategy: StrategyEvaluationMetrics['strategy'],
  label: string,
  rankedIssueIds: number[],
  relevantIds: Set<number>,
  gradeMap: Map<number, number>,
  k: number
): StrategyEvaluationMetrics {
  return {
    strategy,
    label,
    precisionAtK: precisionAtK(rankedIssueIds, relevantIds, k),
    recallAtK: recallAtK(rankedIssueIds, relevantIds, k),
    ndcgAtK: ndcgAtK(rankedIssueIds, gradeMap, k),
    rankedIssueIds,
  };
}

function runSandboxedJsTests(sourceCode: string, testCode: string): {
  testsAvailable: boolean;
  status: 'passed' | 'failed' | 'error';
  testDetails: Array<{ name: string; passed: boolean; error?: string }>;
  note: string;
} {
  const testDetails: Array<{ name: string; passed: boolean; error?: string }> = [];
  const registeredTests: Array<{ name: string; fn: () => void }> = [];

  const createExpect = (actual: unknown) => ({
    toBe(expected: unknown) {
      if (!Object.is(actual, expected)) {
        throw new Error(`Expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`);
      }
    },
    toEqual(expected: unknown) {
      if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(`Expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`);
      }
    },
    toBeTruthy() {
      if (!actual) throw new Error(`Expected truthy value, received ${JSON.stringify(actual)}`);
    },
    toBeFalsy() {
      if (actual) throw new Error(`Expected falsy value, received ${JSON.stringify(actual)}`);
    },
    toContain(item: unknown) {
      if (typeof actual === 'string' && !actual.includes(String(item))) {
        throw new Error(`Expected "${actual}" to contain "${item}"`);
      }
      if (Array.isArray(actual) && !actual.includes(item)) {
        throw new Error(`Expected array to contain ${JSON.stringify(item)}`);
      }
    },
    toThrow(expectedMsg?: string) {
      if (typeof actual !== 'function') {
        throw new Error('Expected a function for toThrow assertion');
      }
      let threw = false;
      try {
        (actual as () => void)();
      } catch (err) {
        threw = true;
        if (expectedMsg && err instanceof Error && !err.message.includes(expectedMsg)) {
          throw new Error(`Expected error containing "${expectedMsg}", got "${err.message}"`);
        }
      }
      if (!threw) throw new Error('Expected function to throw an error, but it did not');
    },
  });

  // Strip ES module import/export lines so candidate snippets and unit tests can execute in isolated VM
  const cleanSource = sourceCode
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+(?=function|const|let|var|class|async\s+function)/gm, '')
    .replace(/^\s*export\s+default\s+/gm, '');

  const cleanTests = testCode
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+/gm, '');

  const sandbox = {
    describe: (_suiteName: string, fn: () => void) => fn(),
    it: (name: string, fn: () => void) => registeredTests.push({ name, fn }),
    test: (name: string, fn: () => void) => registeredTests.push({ name, fn }),
    expect: createExpect,
    assert: (cond: unknown, msg?: string) => {
      if (!cond) throw new Error(msg || 'Assertion failed');
    },
  };

  try {
    const context = vm.createContext(sandbox);
    const script = new vm.Script(`${cleanSource}\n\n${cleanTests}`);
    script.runInContext(context, { timeout: 1500 });
  } catch (err) {
    return {
      testsAvailable: true,
      status: 'error',
      testDetails: [
        {
          name: 'Test harness compilation/execution',
          passed: false,
          error: err instanceof Error ? err.message : String(err),
        },
      ],
      note: 'Sandboxed JavaScript test execution encountered a syntax or runtime error.',
    };
  }

  if (registeredTests.length === 0) {
    return {
      testsAvailable: false as unknown as boolean,
      status: 'error',
      testDetails: [],
      note: 'No `it(...)` or `test(...)` blocks were detected in the supplied test suite.',
    };
  }

  for (const t of registeredTests) {
    try {
      t.fn();
      testDetails.push({ name: t.name, passed: true });
    } catch (err) {
      testDetails.push({
        name: t.name,
        passed: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const allPassed = testDetails.every((d) => d.passed);
  return {
    testsAvailable: true,
    status: allPassed ? 'passed' : 'failed',
    testDetails,
    note: `Executed ${testDetails.length} test case(s) in isolated Node VM sandbox (no filesystem or network access).`,
  };
}

export const researchEvaluationService = {
  getConfiguredWeights() {
    return evaluationStore.getConfiguredWeights();
  },

  updateConfiguredWeights(weights: Partial<MatchWeights>) {
    return evaluationStore.setConfiguredWeights(weights);
  },

  async listDatasets() {
    return evaluationStore.listDatasets();
  },

  async createDataset(payload: {
    name: string;
    description: string;
    language?: string;
    category?: string;
    developerProfile: Partial<DeveloperProfile>;
    items: EvaluationDatasetItem[];
  }): Promise<EvaluationDataset> {
    const dataset: EvaluationDataset = {
      datasetId: `ds_${crypto.randomUUID().slice(0, 8)}`,
      name: payload.name,
      description: payload.description,
      language: payload.language || 'Multi-language',
      category: payload.category || 'Custom',
      developerProfile: payload.developerProfile,
      items: payload.items,
      createdAt: new Date().toISOString(),
      isBuiltIn: false,
    };
    return evaluationStore.saveDataset(dataset);
  },

  async runRecommendationBenchmark(params: {
    datasetId: string;
    k?: number;
    weights?: Partial<MatchWeights>;
  }): Promise<RecommendationBenchmarkResult> {
    const dataset = await evaluationStore.getDataset(params.datasetId);
    if (!dataset) {
      throw ApiError.notFound(`Evaluation dataset not found: ${params.datasetId}`);
    }

    const k = Math.max(1, Math.min(params.k || 3, dataset.items.length || 1));
    const weights = params.weights
      ? normalizeWeights(params.weights)
      : evaluationStore.getConfiguredWeights();

    const relevantIds = new Set<number>(
      dataset.items.filter((i) => i.relevanceGrade >= 2).map((i) => i.issue.id)
    );
    const gradeMap = new Map<number, number>(
      dataset.items.map((i) => [i.issue.id, i.relevanceGrade])
    );

    const baselineIds = rankBaselineGoodFirstIssue(dataset.items);
    const skillIds = rankSkillBasedOnly(dataset.items, dataset.developerProfile);
    const proposedIds = rankProposedPersonalized(
      dataset.items,
      dataset.developerProfile,
      weights
    );

    const strategies: StrategyEvaluationMetrics[] = [
      buildStrategyMetrics(
        'baseline-good-first-issue',
        'Baseline (GitHub Good First Issue + Recency)',
        baselineIds,
        relevantIds,
        gradeMap,
        k
      ),
      buildStrategyMetrics(
        'skill-based',
        'Skill-Based Only (Skill Overlap)',
        skillIds,
        relevantIds,
        gradeMap,
        k
      ),
      buildStrategyMetrics(
        'proposed-personalized',
        'Proposed Personalized (Skill + Complexity + Experience + Readiness)',
        proposedIds,
        relevantIds,
        gradeMap,
        k
      ),
    ];

    const result: RecommendationBenchmarkResult = {
      runId: `recrun_${crypto.randomUUID().slice(0, 8)}`,
      datasetId: dataset.datasetId,
      datasetName: dataset.name,
      k,
      weights,
      strategies,
      createdAt: new Date().toISOString(),
    };

    return evaluationStore.saveRecommendationRun(result);
  },

  async listRecommendationRuns() {
    return evaluationStore.listRecommendationRuns();
  },

  async runRagBenchmark(params: {
    repositoryId?: string;
    k?: number;
    queries?: RagEvaluationQueryCase[];
  }): Promise<RagBenchmarkResult> {
    const useBuiltin =
      !params.repositoryId || params.repositoryId === BUILTIN_RAG_BENCHMARK_REPO_ID;
    const repositoryId = useBuiltin
      ? BUILTIN_RAG_BENCHMARK_REPO_ID
      : params.repositoryId!.toLowerCase();

    if (useBuiltin && vectorStoreProvider.getChunks(repositoryId).length === 0) {
      vectorStoreProvider.upsertChunks(repositoryId, buildBuiltinRagBenchmarkChunks());
    }

    const queries =
      params.queries && params.queries.length > 0
        ? params.queries
        : useBuiltin
          ? BUILTIN_RAG_QUERIES
          : [];

    if (queries.length === 0) {
      throw ApiError.badRequest(
        'Provide at least one RAG evaluation query with expectedFilePaths for custom repositories.'
      );
    }

    const k = Math.max(1, Math.min(params.k || 3, 10));
    const perQuery: RagBenchmarkResult['perQuery'] = [];
    let retrievalMode: 'semantic' | 'lexical' = 'lexical';

    for (const q of queries) {
      const res = await contextRetriever.searchRepositoryContext(repositoryId, q.query, k);
      retrievalMode = res.retrievalMode;
      const retrievedPaths = res.chunks.map((c) => c.filePath);
      perQuery.push({
        queryId: q.queryId,
        query: q.query,
        recallAtK: pathRecallAtK(retrievedPaths, q.expectedFilePaths, k),
        reciprocalRank: reciprocalRank(retrievedPaths, q.expectedFilePaths),
        retrievedPaths,
        expectedPaths: q.expectedFilePaths,
      });
    }

    const avgRecall =
      perQuery.length > 0
        ? Math.round(
            (perQuery.reduce((s, item) => s + item.recallAtK, 0) / perQuery.length) * 10000
          ) / 10000
        : 0;
    const mrr = computeMRR(perQuery.map((p) => p.reciprocalRank));

    const result: RagBenchmarkResult = {
      runId: `ragrun_${crypto.randomUUID().slice(0, 8)}`,
      repositoryId,
      k,
      retrievalMode,
      recallAtK: avgRecall,
      mrr,
      perQuery,
      createdAt: new Date().toISOString(),
    };

    return evaluationStore.saveRagRun(result);
  },

  async listRagRuns() {
    return evaluationStore.listRagRuns();
  },

  async evaluateGeneratedCode(params: {
    label: string;
    language: string;
    framework: string;
    sourceCode: string;
    testCode?: string;
    externalTestResults?: Array<{ name: string; passed: boolean; error?: string }>;
  }): Promise<CodeEvaluationResult> {
    const runId = `coderun_${crypto.randomUUID().slice(0, 8)}`;
    const createdAt = new Date().toISOString();

    // Case 1: External CI / multi-language test results recorded explicitly
    if (params.externalTestResults && params.externalTestResults.length > 0) {
      const totalTests = params.externalTestResults.length;
      const passedTests = params.externalTestResults.filter((t) => t.passed).length;
      const failedTests = totalTests - passedTests;
      const passRate = Math.round((passedTests / totalTests) * 1000) / 10;

      const record: CodeEvaluationResult = {
        runId,
        label: params.label,
        language: params.language,
        framework: params.framework,
        testsAvailable: true,
        status: failedTests === 0 ? 'passed' : 'failed',
        totalTests,
        passedTests,
        failedTests,
        passRate,
        testDetails: params.externalTestResults,
        note: 'Evaluated from submitted external test runner results.',
        createdAt,
      };
      return evaluationStore.saveCodeRun(record);
    }

    // Case 2: No test suite available -> explicitly flag missing tests, never fabricate pass rates
    if (!params.testCode || !params.testCode.trim()) {
      const record: CodeEvaluationResult = {
        runId,
        label: params.label,
        language: params.language,
        framework: params.framework,
        testsAvailable: false,
        status: 'no-tests-available',
        totalTests: 0,
        passedTests: 0,
        failedTests: 0,
        passRate: null,
        testDetails: [],
        note: 'No test suite was provided for this generated code. Pass rate is reported as unavailable rather than estimated.',
        createdAt,
      };
      return evaluationStore.saveCodeRun(record);
    }

    // Case 3: JavaScript runnable sandbox evaluation
    const langLower = params.language.toLowerCase();
    if (langLower === 'javascript' || langLower === 'js') {
      const exec = runSandboxedJsTests(params.sourceCode, params.testCode);
      const totalTests = exec.testDetails.length;
      const passedTests = exec.testDetails.filter((t) => t.passed).length;
      const failedTests = totalTests - passedTests;
      const passRate =
        exec.testsAvailable && totalTests > 0
          ? Math.round((passedTests / totalTests) * 1000) / 10
          : null;

      const record: CodeEvaluationResult = {
        runId,
        label: params.label,
        language: params.language,
        framework: params.framework,
        testsAvailable: exec.testsAvailable,
        status: !exec.testsAvailable ? 'no-tests-available' : exec.status,
        totalTests,
        passedTests,
        failedTests,
        passRate,
        testDetails: exec.testDetails,
        note: exec.note,
        createdAt,
      };
      return evaluationStore.saveCodeRun(record);
    }

    // Case 4: Non-JS test code without external execution results
    const record: CodeEvaluationResult = {
      runId,
      label: params.label,
      language: params.language,
      framework: params.framework,
      testsAvailable: false,
      status: 'no-tests-available',
      totalTests: 0,
      passedTests: 0,
      failedTests: 0,
      passRate: null,
      testDetails: [],
      note: `Direct in-process execution is only sandboxed for JavaScript. For ${params.language}, run your local test runner (${params.framework}) and submit externalTestResults to record verified pass rates.`,
      createdAt,
    };
    return evaluationStore.saveCodeRun(record);
  },

  async listCodeRuns() {
    return evaluationStore.listCodeRuns();
  },

  async submitHumanAssessment(payload: {
    runId: string;
    strategy: string;
    evaluatorRole: string;
    relevanceRating: number;
    clarityRating: number;
    readinessAccuracyRating: number;
    notes?: string;
  }): Promise<HumanAssessmentRecord> {
    const record: HumanAssessmentRecord = {
      assessmentId: `ha_${crypto.randomUUID().slice(0, 8)}`,
      runId: payload.runId,
      strategy: payload.strategy,
      evaluatorRole: payload.evaluatorRole,
      relevanceRating: payload.relevanceRating,
      clarityRating: payload.clarityRating,
      readinessAccuracyRating: payload.readinessAccuracyRating,
      notes: payload.notes || '',
      createdAt: new Date().toISOString(),
    };
    return evaluationStore.saveHumanAssessment(record);
  },

  async listHumanAssessments(runId?: string) {
    const records = await evaluationStore.listHumanAssessments(runId);
    const byStrategy = new Map<
      string,
      { count: number; relSum: number; claritySum: number; readinessSum: number }
    >();
    for (const r of records) {
      const cur = byStrategy.get(r.strategy) || {
        count: 0,
        relSum: 0,
        claritySum: 0,
        readinessSum: 0,
      };
      cur.count += 1;
      cur.relSum += r.relevanceRating;
      cur.claritySum += r.clarityRating;
      cur.readinessSum += r.readinessAccuracyRating;
      byStrategy.set(r.strategy, cur);
    }

    const summaryByStrategy = Array.from(byStrategy.entries()).map(([strategy, agg]) => ({
      strategy,
      count: agg.count,
      avgRelevance: Math.round((agg.relSum / agg.count) * 100) / 100,
      avgClarity: Math.round((agg.claritySum / agg.count) * 100) / 100,
      avgReadinessAccuracy: Math.round((agg.readinessSum / agg.count) * 100) / 100,
    }));

    return { records, summaryByStrategy };
  },
};
