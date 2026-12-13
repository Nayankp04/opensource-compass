import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  FlaskConical,
  Play,
  Sliders,
  TestTube2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';
import { evaluationService } from '../services/evaluationService';
import { extractErrorMessage } from '../services/api';
import {
  CodeEvaluationResult,
  EvaluationDataset,
  HumanAssessmentSummary,
  RagBenchmarkResult,
  RecommendationBenchmarkResult,
} from '../types/evaluation';
import { MatchWeights } from '../types/issue';

export function ResearchEvaluationPage() {
  const [datasets, setDatasets] = useState<EvaluationDataset[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState('');
  const [kValue, setKValue] = useState(3);
  const [weights, setWeights] = useState<MatchWeights>({
    skillCompatibility: 0.35,
    complexitySuitability: 0.25,
    interestMatch: 0.2,
    activitySuitability: 0.1,
    experienceCompatibility: 0.1,
  });

  const [recResult, setRecResult] = useState<RecommendationBenchmarkResult | null>(null);
  const [ragResult, setRagResult] = useState<RagBenchmarkResult | null>(null);
  const [codeResult, setCodeResult] = useState<CodeEvaluationResult | null>(null);
  const [crossResult, setCrossResult] = useState<Awaited<
    ReturnType<typeof evaluationService.runCrossProject>
  > | null>(null);
  const [humanSummary, setHumanSummary] = useState<HumanAssessmentSummary[]>([]);

  const [runningRec, setRunningRec] = useState(false);
  const [runningRag, setRunningRag] = useState(false);
  const [runningCode, setRunningCode] = useState(false);
  const [runningCross, setRunningCross] = useState(false);

  // Human assessment form
  const [haStrategy, setHaStrategy] = useState('proposed-personalized');
  const [haRole, setHaRole] = useState('Maintainer / Researcher');
  const [haRel, setHaRel] = useState(5);
  const [haClarity, setHaClarity] = useState(5);
  const [haReadiness, setHaReadiness] = useState(4);
  const [haNotes, setHaNotes] = useState('');

  // RAG eval inputs
  const [ragRepoId, setRagRepoId] = useState('research-bench__polyglot-service');
  const [ragK, setRagK] = useState(3);

  // Code eval inputs
  const [codeLabel, setCodeLabel] = useState('IPv6 Forwarded Header Normalizer');
  const [codeLang, setCodeLang] = useState('JavaScript');
  const [codeSource, setCodeSource] = useState(
    `function normalizeForwardedIp(headerValue) {\n  if (!headerValue) return '';\n  const first = headerValue.split(',')[0].trim();\n  return first.replace(/^\\[(.*)\\](?::\\d+)?$/, '$1');\n}`
  );
  const [codeTests, setCodeTests] = useState(
    `describe('normalizeForwardedIp', () => {\n  it('extracts bracketed IPv6 with port', () => {\n    expect(normalizeForwardedIp('[2001:db8::1]:8080, 10.0.0.1')).toBe('2001:db8::1');\n  });\n  it('returns empty string for empty input', () => {\n    expect(normalizeForwardedIp('')).toBe('');\n  });\n});`
  );

  const loadInitial = useCallback(async () => {
    try {
      const [dsList, w, recRuns, ragRuns, codeRuns, ha] = await Promise.all([
        evaluationService.listDatasets(),
        evaluationService.getWeights(),
        evaluationService.listRecommendationRuns(),
        evaluationService.listRagRuns(),
        evaluationService.listCodeRuns(),
        evaluationService.listHumanAssessments(),
      ]);
      setDatasets(dsList);
      if (dsList[0]) setSelectedDatasetId(dsList[0].datasetId);
      setWeights(w);
      if (recRuns[0]) setRecResult(recRuns[0]);
      if (ragRuns[0]) setRagResult(ragRuns[0]);
      if (codeRuns[0]) setCodeResult(codeRuns[0]);
      setHumanSummary(ha.summaryByStrategy);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load evaluation workspace'));
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const handleSaveWeights = async () => {
    try {
      const normalized = await evaluationService.updateWeights(weights);
      setWeights(normalized);
      toast.success('Evaluation scoring weights normalized and saved');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleRunRecBenchmark = async () => {
    if (!selectedDatasetId) return;
    setRunningRec(true);
    try {
      const res = await evaluationService.runRecommendationBenchmark({
        datasetId: selectedDatasetId,
        k: kValue,
        weights,
      });
      setRecResult(res);
      toast.success('Recommendation strategy benchmark completed');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRunningRec(false);
    }
  };

  const handleRunRagBenchmark = async () => {
    setRunningRag(true);
    try {
      const res = await evaluationService.runRagBenchmark({
        repositoryId: ragRepoId.trim() || undefined,
        k: ragK,
      });
      setRagResult(res);
      toast.success(`RAG benchmark completed (MRR: ${res.mrr})`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRunningRag(false);
    }
  };

  const handleEvaluateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setRunningCode(true);
    try {
      const res = await evaluationService.evaluateCode({
        label: codeLabel,
        language: codeLang,
        framework: codeLang === 'JavaScript' ? 'Sandboxed Vitest-style' : 'External Runner',
        sourceCode: codeSource,
        testCode: codeTests,
      });
      setCodeResult(res);
      toast.success(
        res.testsAvailable
          ? `Test evaluation complete: ${res.passRate}% pass rate`
          : 'Evaluated: no runnable test suite available'
      );
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRunningCode(false);
    }
  };

  const handleRunCrossProject = async () => {
    setRunningCross(true);
    try {
      const res = await evaluationService.runCrossProject(false);
      setCrossResult(res);
      toast.success(`Cross-project evaluation completed (${res.languagesTested.length} languages)`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRunningCross(false);
    }
  };

  const handleSubmitHumanAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recResult) {
      toast.error('Run a recommendation benchmark first so assessments link to a Run ID.');
      return;
    }
    try {
      await evaluationService.submitHumanAssessment({
        runId: recResult.runId,
        strategy: haStrategy,
        evaluatorRole: haRole,
        relevanceRating: haRel,
        clarityRating: haClarity,
        readinessAccuracyRating: haReadiness,
        notes: haNotes,
      });
      const updated = await evaluationService.listHumanAssessments();
      setHumanSummary(updated.summaryByStrategy);
      setHaNotes('');
      toast.success('Human assessment recorded in isolated evaluation store');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const recChartData =
    recResult?.strategies.map((s) => ({
      name:
        s.strategy === 'baseline-good-first-issue'
          ? 'Baseline (GFI)'
          : s.strategy === 'skill-based'
            ? 'Skill-Based'
            : 'Proposed',
      'Precision@K': s.precisionAtK,
      'Recall@K': s.recallAtK,
      'NDCG@K': s.ndcgAtK,
    })) || [];

  const activeDataset = datasets.find((d) => d.datasetId === selectedDatasetId);

  return (
    <DashboardLayout
      title="Research Evaluation Framework"
      subtitle="Isolated cross-project benchmarking for recommendation strategies, RAG retrieval (Recall@K & MRR), generated-code pass rates, and human assessment."
    >
      <div className="space-y-6">
        {/* 1. Recommendation Strategy Comparison */}
        <section className="glass-card gradient-border-subtle rounded-3xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#8B5CF6]" />
                Recommendation Strategy Benchmark (Precision@K, Recall@K, NDCG@K)
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Datasets and benchmark runs are stored separately from user profiles and contributions.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={handleSaveWeights} icon={<Sliders className="w-3.5 h-3.5" />}>
                Save Weights
              </Button>
              <Button size="sm" onClick={handleRunRecBenchmark} loading={runningRec} icon={<Play className="w-3.5 h-3.5" />}>
                Run 3-Strategy Comparison
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase text-[#64748B] mb-1">
                  Cross-Project Benchmark Dataset
                </label>
                <select
                  value={selectedDatasetId}
                  onChange={(e) => setSelectedDatasetId(e.target.value)}
                  className="w-full rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 px-3 py-2 text-xs"
                >
                  {datasets.map((d) => (
                    <option key={d.datasetId} value={d.datasetId}>
                      {d.name} ({d.items.length} issues)
                    </option>
                  ))}
                </select>
                {activeDataset && (
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1">
                    {activeDataset.description} · Language: {activeDataset.language || 'Multi'} · Category:{' '}
                    {activeDataset.category || 'Cross-Project'}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#64748B] mb-1">
                  Cutoff K: {kValue}
                </label>
                <input
                  type="range"
                  min={1}
                  max={Math.max(3, activeDataset?.items.length || 8)}
                  value={kValue}
                  onChange={(e) => setKValue(Number(e.target.value))}
                  className="w-full accent-[#8B5CF6]"
                />
              </div>

              <div className="p-3 rounded-xl bg-purple-50/70 dark:bg-[#11132B] space-y-2">
                <p className="text-[11px] font-bold uppercase text-[#64748B]">
                  Configurable Scoring Weights (auto-normalized on run)
                </p>
                {(
                  [
                    ['skillCompatibility', 'Skill Compatibility'],
                    ['complexitySuitability', 'Complexity Suitability'],
                    ['interestMatch', 'Interest Match'],
                    ['activitySuitability', 'Activity Suitability'],
                    ['experienceCompatibility', 'Experience Alignment'],
                  ] as Array<[keyof MatchWeights, string]>
                ).map(([key, label]) => (
                  <div key={key} className="flex items-center gap-2 text-xs">
                    <span className="w-36 truncate">{label}</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={weights[key]}
                      onChange={(e) =>
                        setWeights((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                      }
                      className="flex-1 accent-[#22D3EE]"
                    />
                    <span className="w-10 text-right font-mono">{weights[key].toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              {recResult ? (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-purple-100 dark:border-white/10 text-left text-[#64748B]">
                          <th className="py-2 pr-3">Strategy</th>
                          <th className="py-2 px-2">Precision@{recResult.k}</th>
                          <th className="py-2 px-2">Recall@{recResult.k}</th>
                          <th className="py-2 px-2">NDCG@{recResult.k}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recResult.strategies.map((s) => (
                          <tr
                            key={s.strategy}
                            className="border-b border-purple-50 dark:border-white/5"
                          >
                            <td className="py-2 pr-3 font-semibold">{s.label}</td>
                            <td className="py-2 px-2 font-mono">{s.precisionAtK.toFixed(4)}</td>
                            <td className="py-2 px-2 font-mono">{s.recallAtK.toFixed(4)}</td>
                            <td className="py-2 px-2 font-mono font-bold text-[#6D5DFB] dark:text-[#22D3EE]">
                              {s.ndcgAtK.toFixed(4)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={recChartData}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis domain={[0, 1]} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="Precision@K" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Recall@K" fill="#22D3EE" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="NDCG@K" fill="#22C55E" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#64748B]">
                  Click "Run 3-Strategy Comparison" to compute Precision@K, Recall@K, and NDCG@K.
                </p>
              )}
            </div>
          </div>

          {/* Human Assessment Sub-panel */}
          <div className="pt-4 border-t border-purple-100 dark:border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form onSubmit={handleSubmitHumanAssessment} className="lg:col-span-6 space-y-2.5">
              <h3 className="text-xs font-bold uppercase text-[#64748B]">
                Record Human Assessment (1–5 Scale)
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <select
                  value={haStrategy}
                  onChange={(e) => setHaStrategy(e.target.value)}
                  className="rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 px-2.5 py-2"
                >
                  <option value="proposed-personalized">Proposed Personalized</option>
                  <option value="skill-based">Skill-Based Only</option>
                  <option value="baseline-good-first-issue">Baseline GFI</option>
                </select>
                <input
                  value={haRole}
                  onChange={(e) => setHaRole(e.target.value)}
                  placeholder="Evaluator role"
                  className="rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 px-2.5 py-2"
                />
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="text-[10px] text-[#64748B]">Relevance (1-5)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={haRel}
                    onChange={(e) => setHaRel(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 px-2 py-1.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#64748B]">Clarity (1-5)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={haClarity}
                    onChange={(e) => setHaClarity(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 px-2 py-1.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#64748B]">Readiness Acc. (1-5)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={haReadiness}
                    onChange={(e) => setHaReadiness(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 px-2 py-1.5"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  value={haNotes}
                  onChange={(e) => setHaNotes(e.target.value)}
                  placeholder="Qualitative evaluator notes..."
                  className="flex-1 rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 px-2.5 py-1.5 text-xs"
                />
                <Button type="submit" size="sm">
                  Submit Rating
                </Button>
              </div>
            </form>

            <div className="lg:col-span-6 space-y-2">
              <h3 className="text-xs font-bold uppercase text-[#64748B]">
                Aggregated Human Assessment by Strategy
              </h3>
              {humanSummary.length === 0 ? (
                <p className="text-xs text-[#64748B]">No human assessments recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {humanSummary.map((row) => (
                    <div
                      key={row.strategy}
                      className="p-2.5 rounded-xl bg-purple-50/70 dark:bg-white/5 text-xs flex flex-wrap justify-between gap-2"
                    >
                      <span className="font-bold">{row.strategy} ({row.count})</span>
                      <span className="font-mono">
                        Rel: {row.avgRelevance}/5 · Clarity: {row.avgClarity}/5 · Readiness: {row.avgReadinessAccuracy}/5
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 2. RAG Retrieval Evaluation & 3. Generated Code Test Evaluation */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="glass-card gradient-border-subtle rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-[#22D3EE]" />
                  RAG Retrieval Evaluation (Recall@K &amp; MRR)
                </h2>
                <p className="text-xs text-[#64748B]">
                  Evaluates retrieval ranking across the polyglot benchmark corpus.
                </p>
              </div>
              <Button size="sm" onClick={handleRunRagBenchmark} loading={runningRag}>
                Run RAG Eval
              </Button>
            </div>

            <div className="flex gap-2 text-xs">
              <input
                value={ragRepoId}
                onChange={(e) => setRagRepoId(e.target.value)}
                className="flex-1 rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 px-3 py-2"
                placeholder="research-bench__polyglot-service"
              />
              <input
                type="number"
                min={1}
                max={10}
                value={ragK}
                onChange={(e) => setRagK(Number(e.target.value))}
                className="w-20 rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 px-3 py-2"
              />
            </div>

            {ragResult && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-white/5">
                    <p className="font-bold text-base text-[#6D5DFB] dark:text-[#22D3EE]">
                      {ragResult.recallAtK.toFixed(4)}
                    </p>
                    <p className="text-[11px] text-[#64748B]">Recall@{ragResult.k}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-white/5">
                    <p className="font-bold text-base text-[#22C55E]">
                      {ragResult.mrr.toFixed(4)}
                    </p>
                    <p className="text-[11px] text-[#64748B]">MRR</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-white/5">
                    <p className="font-bold text-base uppercase">{ragResult.retrievalMode}</p>
                    <p className="text-[11px] text-[#64748B]">Mode</p>
                  </div>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
                  {ragResult.perQuery.map((q) => (
                    <div key={q.queryId} className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#11132B] space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span>{q.query}</span>
                        <span className="font-mono text-[#22D3EE]">
                          R@{ragResult.k}={q.recallAtK} · RR={q.reciprocalRank}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B]">
                        Expected: {q.expectedPaths.join(', ')} | Retrieved: {q.retrievedPaths.join(', ') || 'none'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="glass-card gradient-border-subtle rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold flex items-center gap-2">
                  <TestTube2 className="w-4 h-4 text-[#22C55E]" />
                  Generated Code Test Evaluation
                </h2>
                <p className="text-xs text-[#64748B]">
                  Computes real test pass rates when tests are available; flags missing tests honestly.
                </p>
              </div>
            </div>

            <form onSubmit={handleEvaluateCode} className="space-y-2.5 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <input
                  value={codeLabel}
                  onChange={(e) => setCodeLabel(e.target.value)}
                  className="col-span-2 rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 px-2.5 py-1.5"
                  placeholder="Evaluation label"
                />
                <select
                  value={codeLang}
                  onChange={(e) => setCodeLang(e.target.value)}
                  className="rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 px-2.5 py-1.5"
                >
                  <option value="JavaScript">JavaScript</option>
                  <option value="Python">Python</option>
                  <option value="Go">Go</option>
                </select>
              </div>
              <textarea
                rows={4}
                value={codeSource}
                onChange={(e) => setCodeSource(e.target.value)}
                className="w-full rounded-xl bg-[#11132B] text-slate-100 p-2.5 font-mono text-[11px] border border-purple-500/25"
                placeholder="Candidate generated code..."
              />
              <textarea
                rows={4}
                value={codeTests}
                onChange={(e) => setCodeTests(e.target.value)}
                className="w-full rounded-xl bg-[#11132B] text-slate-100 p-2.5 font-mono text-[11px] border border-purple-500/25"
                placeholder="Unit test suite (leave empty to verify missing-tests handling)..."
              />
              <Button type="submit" size="sm" loading={runningCode} icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                Evaluate Generated Code
              </Button>
            </form>

            {codeResult && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#11132B] text-xs space-y-2">
                <div className="flex items-center justify-between font-bold">
                  <span>Status: {codeResult.status.toUpperCase()}</span>
                  <span className="font-mono text-[#22C55E]">
                    Pass Rate: {codeResult.passRate !== null ? `${codeResult.passRate}%` : 'Unavailable'}
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B]">{codeResult.note}</p>
                {codeResult.testDetails.map((t, idx) => (
                  <div key={idx} className="flex items-center justify-between text-[11px]">
                    <span>
                      {t.passed ? '✓' : '✗'} {t.name}
                    </span>
                    {t.error && <span className="text-rose-500">{t.error}</span>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* 4. Cross-Project Evaluation Matrix */}
        <section className="glass-card gradient-border-subtle rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold">
                Cross-Project Generalization Matrix
              </h2>
              <p className="text-xs text-[#64748B]">
                Tests recommendation scoring &amp; readiness across TypeScript, Python, Go, Rust, and Java project categories without hardcoded project assumptions.
              </p>
            </div>
            <Button size="sm" onClick={handleRunCrossProject} loading={runningCross}>
              Run Cross-Project Matrix
            </Button>
          </div>

          {crossResult && (
            <div className="space-y-3">
              <p className="text-xs text-[#64748B]">
                {crossResult.note} Overall mean match score: <strong>{crossResult.overallMeanScore}/100</strong>.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-purple-100 dark:border-white/10 text-left text-[#64748B]">
                      <th className="py-2 pr-3">Language</th>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 px-2">Avg Match</th>
                      <th className="py-2 px-2">Avg Readiness</th>
                      <th className="py-2 pl-2">Sample Issue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {crossResult.buckets.map((b) => (
                      <tr key={`${b.language}-${b.category}`} className="border-b border-purple-50 dark:border-white/5">
                        <td className="py-2 pr-3 font-bold">{b.language}</td>
                        <td className="py-2 pr-3">{b.category}</td>
                        <td className="py-2 px-2 font-mono">{b.averageMatchScore}/100</td>
                        <td className="py-2 px-2 font-mono">{b.averageReadinessScore}/100</td>
                        <td className="py-2 pl-2 text-[#64748B] truncate max-w-xs">{b.topIssueTitle}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
