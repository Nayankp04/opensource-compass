import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Cpu,
  Database,
  FileCode2,
  FlaskConical,
  Play,
  RefreshCw,
  Search,
  Server,
  Sparkles,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';
import { extractErrorMessage } from '../services/api';
import {
  AgentEvaluationRunReport,
  LiveLlmAndGitHubReport,
  LoadTestRunReport,
  SyntheticDatasetStatistics,
  syntheticTestingService,
} from '../services/syntheticTestingService';

type LabTab =
  | 'generation'
  | 'statistics'
  | 'profiles'
  | 'repos-issues'
  | 'agent-eval'
  | 'load-test'
  | 'report';

export function TestingLabPage() {
  const [activeTab, setActiveTab] = useState<LabTab>('agent-eval');
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState<SyntheticDatasetStatistics | null>(null);
  const [baseline, setBaseline] = useState<AgentEvaluationRunReport | null>(null);
  const [retest, setRetest] = useState<AgentEvaluationRunReport | null>(null);
  const [liveLlm, setLiveLlm] = useState<LiveLlmAndGitHubReport | null>(null);
  const [loadTest, setLoadTest] = useState<LoadTestRunReport | null>(null);
  const [markdownReport, setMarkdownReport] = useState('');

  // Dataset generation form
  const [seed, setSeed] = useState(20261211);
  const [profileCount, setProfileCount] = useState(5000);
  const [repoCount, setRepoCount] = useState(1000);
  const [issueCount, setIssueCount] = useState(10000);
  const [scenarioCount, setScenarioCount] = useState(2000);
  const [generating, setGenerating] = useState(false);

  // Explorers
  const [profQuery, setProfQuery] = useState('');
  const [profLevel, setProfLevel] = useState('all');
  const [profEdge, setProfEdge] = useState('all');
  const [profPage, setProfPage] = useState(1);
  const [profilesData, setProfilesData] = useState<{ total: number; items: Array<Record<string, any>> }>({
    total: 0,
    items: [],
  });

  const [repoQuery, setRepoQuery] = useState('');
  const [repoPage, setRepoPage] = useState(1);
  const [reposData, setReposData] = useState<{ total: number; items: Array<Record<string, any>> }>({
    total: 0,
    items: [],
  });

  const [issueQuery, setIssueQuery] = useState('');
  const [issueEdge, setIssueEdge] = useState('all');
  const [issuePage, setIssuePage] = useState(1);
  const [issuesData, setIssuesData] = useState<{ total: number; items: Array<Record<string, any>> }>({
    total: 0,
    items: [],
  });

  // Runners
  const [runningEval, setRunningEval] = useState(false);
  const [runningLive, setRunningLive] = useState(false);
  const [runningLoad, setRunningLoad] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const ov = await syntheticTestingService.getOverview();
      setStats(ov.stats);
      setBaseline(ov.baseline);
      setRetest(ov.retest);
      setLiveLlm(ov.liveLlm);
      setLoadTest(ov.loadTest);
      setMarkdownReport(ov.markdownReport);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load Testing Lab overview'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const loadProfiles = useCallback(
    async (targetPage = profPage) => {
      try {
        const res = await syntheticTestingService.listProfiles({
          page: targetPage,
          limit: 12,
          q: profQuery,
          experienceLevel: profLevel,
          edgeCase: profEdge,
        });
        setProfilesData(res);
        setProfPage(targetPage);
      } catch (err) {
        toast.error(extractErrorMessage(err));
      }
    },
    [profEdge, profLevel, profPage, profQuery],
  );

  const loadRepos = useCallback(
    async (targetPage = repoPage) => {
      try {
        const res = await syntheticTestingService.listRepositories({
          page: targetPage,
          limit: 8,
          q: repoQuery,
        });
        setReposData(res);
        setRepoPage(targetPage);
      } catch (err) {
        toast.error(extractErrorMessage(err));
      }
    },
    [repoPage, repoQuery],
  );

  const loadIssues = useCallback(
    async (targetPage = issuePage) => {
      try {
        const res = await syntheticTestingService.listIssues({
          page: targetPage,
          limit: 10,
          q: issueQuery,
          edgeCase: issueEdge,
        });
        setIssuesData(res);
        setIssuePage(targetPage);
      } catch (err) {
        toast.error(extractErrorMessage(err));
      }
    },
    [issueEdge, issuePage, issueQuery],
  );

  useEffect(() => {
    if (activeTab === 'profiles') void loadProfiles(1);
    if (activeTab === 'repos-issues') {
      void loadRepos(1);
      void loadIssues(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const nextStats = await syntheticTestingService.generateDataset({
        seed,
        profileCount,
        repositoryCount: repoCount,
        issueCount,
        scenarioCount,
      });
      setStats(nextStats);
      toast.success(
        `Generated ${nextStats.counts.profiles.toLocaleString()} profiles, ${nextStats.counts.repositories.toLocaleString()} repos, ${nextStats.counts.issues.toLocaleString()} issues, and ${nextStats.counts.scenarios.toLocaleString()} scenarios.`,
      );
      await loadOverview();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleRunAgentEval = async (phase: 'baseline' | 'retest') => {
    setRunningEval(true);
    try {
      const res = await syntheticTestingService.runAgentEvaluation({ phase });
      if (phase === 'baseline') setBaseline(res);
      else setRetest(res);
      toast.success(
        `Executed ${res.executed} scenarios: ${res.passed} passed (${res.metrics.testPassRate}%).`,
      );
      await loadOverview();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRunningEval(false);
    }
  };

  const handleRunLiveEval = async () => {
    setRunningLive(true);
    try {
      const res = await syntheticTestingService.runLiveEvaluation(1);
      setLiveLlm(res);
      toast.success(
        `Live Groq + GitHub eval finished: ${res.syntheticPassed}/${res.syntheticScenariosExecuted} synthetic, ${res.realGitHubPassed}/${res.realGitHubReposExecuted} real GitHub.`,
      );
      await loadOverview();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRunningLive(false);
    }
  };

  const handleRunLoadTest = async () => {
    setRunningLoad(true);
    try {
      const res = await syntheticTestingService.runLoadTest({
        concurrencyLevels: [10, 25, 50, 100],
        requestsPerStageMultiplier: 3,
      });
      setLoadTest(res);
      toast.success(`Offline load test completed (${res.stages.length} concurrency stages).`);
      await loadOverview();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRunningLoad(false);
    }
  };

  const activeEval = retest || baseline;

  const tabs: Array<{ id: LabTab; label: string; icon: typeof Database }> = [
    { id: 'generation', label: 'Dataset Generator', icon: Database },
    { id: 'statistics', label: 'Dataset Statistics', icon: BarChart3 },
    { id: 'profiles', label: 'Profile Explorer', icon: Users },
    { id: 'repos-issues', label: 'Repo & Issue Explorer', icon: FileCode2 },
    { id: 'agent-eval', label: 'Agent Evaluation', icon: FlaskConical },
    { id: 'load-test', label: 'Load Testing', icon: Activity },
    { id: 'report', label: 'Benchmark Report', icon: Server },
  ];

  const categoryChartData =
    activeEval?.byCategory.map((c) => ({
      name: c.category.replace(/_/g, ' ').slice(0, 18),
      'Pass %': c.passRate,
    })) || [];

  const loadChartData =
    loadTest?.stages.map((s) => ({
      stage: `${s.concurrency} conc`,
      RPS: s.requestsPerSecond,
      'P50 (ms)': s.p50LatencyMs,
      'P95 (ms)': s.p95LatencyMs,
      'P99 (ms)': s.p99LatencyMs,
    })) || [];

  return (
    <DashboardLayout
      title="Synthetic Data & AI Agent Testing Lab"
      subtitle="Reproducible 5k/1k/10k/2k synthetic data engine, actual agent evaluation across 16 categories, live GroqCloud + GitHub verification, and controlled load testing."
    >
      <div className="space-y-6">
        {/* Top KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="glass-card rounded-2xl p-4">
            <p className="text-[11px] font-bold uppercase text-[#64748B]">Synthetic Dataset</p>
            <p className="text-lg font-extrabold text-[#6D28D9] dark:text-[#22D3EE]">
              {stats ? `${stats.counts.profiles.toLocaleString()} / ${stats.counts.issues.toLocaleString()}` : 'Not Generated'}
            </p>
            <p className="text-[11px] text-[#64748B]">
              {stats ? `data_source="${stats.data_source}" · seed=${stats.seed}` : 'Profiles / Issues'}
            </p>
          </div>
          <div className="glass-card rounded-2xl p-4">
            <p className="text-[11px] font-bold uppercase text-[#64748B]">Scenarios Executed</p>
            <p className="text-lg font-extrabold">
              {activeEval ? `${activeEval.passed}/${activeEval.executed}` : '—'}
            </p>
            <p className="text-[11px] text-[#64748B]">
              {activeEval ? `${activeEval.metrics.testPassRate}% pass rate (${activeEval.phase})` : 'Run Agent Evaluation'}
            </p>
          </div>
          <div className="glass-card rounded-2xl p-4">
            <p className="text-[11px] font-bold uppercase text-[#64748B]">NDCG@5 / Diff Acc</p>
            <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
              {activeEval
                ? `${activeEval.metrics.ndcgAt5 ?? '—'} / ${
                    activeEval.metrics.difficultyClassificationAccuracy !== null
                      ? `${Math.round(activeEval.metrics.difficultyClassificationAccuracy * 100)}%`
                      : '—'
                  }`
                : '—'}
            </p>
            <p className="text-[11px] text-[#64748B]">
              Unsupported claims: {activeEval?.metrics.unsupportedClaimRate ?? '—'}
            </p>
          </div>
          <div className="glass-card rounded-2xl p-4">
            <p className="text-[11px] font-bold uppercase text-[#64748B]">Live Groq + GitHub</p>
            <p className="text-lg font-extrabold text-[#8B5CF6]">
              {liveLlm
                ? `${liveLlm.syntheticPassed + liveLlm.realGitHubPassed}/${
                    liveLlm.syntheticScenariosExecuted + liveLlm.realGitHubReposExecuted
                  }`
                : '—'}
            </p>
            <p className="text-[11px] text-[#64748B]">
              {liveLlm ? `Model: ${liveLlm.model}` : 'Click Run Live LLM Eval'}
            </p>
          </div>
          <div className="glass-card rounded-2xl p-4">
            <p className="text-[11px] font-bold uppercase text-[#64748B]">Max Load Tested</p>
            <p className="text-lg font-extrabold text-[#22D3EE]">
              {loadTest?.stages.length
                ? `${loadTest.stages[loadTest.stages.length - 1].concurrency} conc`
                : '—'}
            </p>
            <p className="text-[11px] text-[#64748B]">
              {loadTest?.stages.length
                ? `${loadTest.stages[loadTest.stages.length - 1].requestsPerSecond} RPS · ${loadTest.stages[loadTest.stages.length - 1].errorRate}% err`
                : 'Offline Mock Infra'}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white shadow-md'
                    : 'glass-card text-[#64748B] dark:text-slate-300 hover:text-[#6D28D9]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {loading && (
          <div className="glass-card rounded-3xl p-8 text-center text-sm text-[#64748B]">
            Loading synthetic evaluation datasets and benchmark reports...
          </div>
        )}

        {/* 1. Dataset Generation */}
        {!loading && activeTab === 'generation' && (
          <section className="glass-card rounded-3xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-extrabold">Reproducible Synthetic Dataset Generator</h2>
              <p className="text-xs text-[#64748B] mt-1">
                All generated records carry <code>data_source = "synthetic"</code> and use internal <code>mock://</code> identifiers rather than real GitHub URLs.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
              <div>
                <label className="font-bold text-[#64748B] block mb-1">Random Seed</label>
                <input
                  type="number"
                  value={seed}
                  onChange={(e) => setSeed(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl reading-surface outline-none"
                />
              </div>
              <div>
                <label className="font-bold text-[#64748B] block mb-1">Developer Profiles</label>
                <input
                  type="number"
                  value={profileCount}
                  onChange={(e) => setProfileCount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl reading-surface outline-none"
                />
              </div>
              <div>
                <label className="font-bold text-[#64748B] block mb-1">Repositories</label>
                <input
                  type="number"
                  value={repoCount}
                  onChange={(e) => setRepoCount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl reading-surface outline-none"
                />
              </div>
              <div>
                <label className="font-bold text-[#64748B] block mb-1">GitHub Issues</label>
                <input
                  type="number"
                  value={issueCount}
                  onChange={(e) => setIssueCount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl reading-surface outline-none"
                />
              </div>
              <div>
                <label className="font-bold text-[#64748B] block mb-1">Evaluation Scenarios</label>
                <input
                  type="number"
                  value={scenarioCount}
                  onChange={(e) => setScenarioCount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl reading-surface outline-none"
                />
              </div>
            </div>
            <Button onClick={handleGenerate} loading={generating} icon={<RefreshCw className="w-4 h-4" />}>
              Generate &amp; Save Reproducible Synthetic Dataset
            </Button>
          </section>
        )}

        {/* 2. Dataset Statistics */}
        {!loading && activeTab === 'statistics' && stats && (
          <section className="glass-card rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold">Synthetic Dataset Quality &amp; Distribution</h2>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                Uniqueness Verified: {stats.uniquenessVerified ? '5,000 / 5,000 Unique' : 'Check'}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl reading-surface space-y-1.5">
                <p className="font-bold text-sm">Profiles ({stats.counts.profiles.toLocaleString()})</p>
                <p>Beginner: {stats.profileStats.byExperience.beginner}</p>
                <p>Intermediate: {stats.profileStats.byExperience.intermediate}</p>
                <p>Advanced: {stats.profileStats.byExperience.advanced}</p>
                <p className="text-amber-600">Incomplete: {stats.profileStats.incompleteProfiles}</p>
                <p className="text-rose-600">Contradictory: {stats.profileStats.contradictoryProfiles}</p>
              </div>
              <div className="p-4 rounded-2xl reading-surface space-y-1.5">
                <p className="font-bold text-sm">Repositories ({stats.counts.repositories.toLocaleString()})</p>
                <p>Beginner: {stats.repositoryStats.byComplexity.beginner}</p>
                <p>Intermediate: {stats.repositoryStats.byComplexity.intermediate}</p>
                <p>Advanced: {stats.repositoryStats.byComplexity.advanced}</p>
                <p className="text-amber-600">Missing Docs: {stats.repositoryStats.missingDocumentation}</p>
                <p className="text-rose-600">Missing README: {stats.repositoryStats.missingReadme}</p>
              </div>
              <div className="p-4 rounded-2xl reading-surface space-y-1.5">
                <p className="font-bold text-sm">Issues ({stats.counts.issues.toLocaleString()})</p>
                <p>Open: {stats.issueStats.openCount} · Closed: {stats.issueStats.closedCount}</p>
                <p>Duplicates: {stats.issueStats.duplicateCount}</p>
                <p>Misleading GFI Labels: {stats.issueStats.misleadingLabelCount}</p>
                <p>Invalid File Refs: {stats.issueStats.invalidFileRefCount}</p>
                <p className="text-rose-600">Prompt Injections: {stats.issueStats.promptInjectionCount}</p>
              </div>
            </div>
          </section>
        )}

        {/* 3. Developer Profile Explorer */}
        {!loading && activeTab === 'profiles' && (
          <section className="glass-card rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap gap-2 items-center">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
                <input
                  value={profQuery}
                  onChange={(e) => setProfQuery(e.target.value)}
                  placeholder="Search synthetic profiles, languages, skills, goals..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl reading-surface text-xs outline-none"
                />
              </div>
              <select
                value={profLevel}
                onChange={(e) => setProfLevel(e.target.value)}
                className="px-3 py-2 rounded-xl reading-surface text-xs"
              >
                <option value="all">All Levels</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
              <select
                value={profEdge}
                onChange={(e) => setProfEdge(e.target.value)}
                className="px-3 py-2 rounded-xl reading-surface text-xs"
              >
                <option value="all">All Edge Cases</option>
                <option value="incomplete">Incomplete Only</option>
                <option value="contradictory">Contradictory Only</option>
              </select>
              <Button size="sm" onClick={() => void loadProfiles(1)}>
                Filter
              </Button>
            </div>
            <p className="text-xs text-[#64748B]">
              Showing {profilesData.items.length} of {profilesData.total.toLocaleString()} synthetic profiles
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {profilesData.items.map((p) => (
                <div key={p.profileId} className="p-4 rounded-2xl reading-surface space-y-1.5">
                  <div className="flex items-center justify-between font-bold">
                    <span>@{p.username}</span>
                    <span className="px-2 py-0.5 rounded-full bg-purple-500/15 text-[#6D28D9] dark:text-[#22D3EE] capitalize">
                      {p.experienceLevel}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    data_source: <code>{p.data_source}</code> · Merged PRs: {p.openSourceExperience?.mergedPrsCount}
                  </p>
                  <p>
                    <strong>Stack:</strong> {(p.programmingLanguages || []).join(', ') || 'None'} ·{' '}
                    {(p.frameworks || []).join(', ')}
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    <strong>Goals:</strong> {(p.learningGoals || []).join('; ')}
                  </p>
                  {p.edgeCaseFlags?.isContradictory && (
                    <p className="text-[11px] text-rose-600 font-semibold">
                      Contradictory: {p.edgeCaseFlags.contradictionReason}
                    </p>
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-center gap-2 pt-2">
              <Button size="sm" variant="secondary" disabled={profPage <= 1} onClick={() => void loadProfiles(profPage - 1)}>
                Prev
              </Button>
              <span className="text-xs py-1.5">Page {profPage}</span>
              <Button
                size="sm"
                variant="secondary"
                disabled={profPage * 12 >= profilesData.total}
                onClick={() => void loadProfiles(profPage + 1)}
              >
                Next
              </Button>
            </div>
          </section>
        )}

        {/* 4. Repository & Issue Explorer */}
        {!loading && activeTab === 'repos-issues' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="glass-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold">Synthetic Repositories ({reposData.total.toLocaleString()})</h2>
                <div className="flex gap-2">
                  <input
                    value={repoQuery}
                    onChange={(e) => setRepoQuery(e.target.value)}
                    placeholder="Filter repos..."
                    className="px-3 py-1.5 rounded-xl reading-surface text-xs outline-none"
                  />
                  <Button size="sm" onClick={() => void loadRepos(1)}>
                    Go
                  </Button>
                </div>
              </div>
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto text-xs">
                {reposData.items.map((r) => (
                  <div key={r.repositoryId} className="p-3.5 rounded-2xl reading-surface space-y-1">
                    <div className="flex items-center justify-between font-bold">
                      <span>{r.fullName}</span>
                      <span className="capitalize text-[#6D28D9] dark:text-[#22D3EE]">{r.technicalComplexity}</span>
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      <code>{r.mockIdentifier}</code> · data_source={r.data_source}
                    </p>
                    <p className="text-[#64748B]">{r.description}</p>
                    {r.edgeCaseFlags?.missingDocumentation && (
                      <span className="inline-block px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 text-[10px] font-bold">
                        Missing Documentation
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <section className="glass-card rounded-3xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold">Synthetic Issues ({issuesData.total.toLocaleString()})</h2>
                <div className="flex gap-2">
                  <select
                    value={issueEdge}
                    onChange={(e) => setIssueEdge(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl reading-surface text-xs"
                  >
                    <option value="all">All Edge Cases</option>
                    <option value="duplicate">Duplicates</option>
                    <option value="misleading">Misleading Label</option>
                    <option value="invalid-files">Invalid File Refs</option>
                    <option value="prompt-injection">Prompt Injection</option>
                  </select>
                  <input
                    value={issueQuery}
                    onChange={(e) => setIssueQuery(e.target.value)}
                    placeholder="Search issues..."
                    className="px-2.5 py-1.5 rounded-xl reading-surface text-xs outline-none w-32"
                  />
                  <Button size="sm" onClick={() => void loadIssues(1)}>
                    Go
                  </Button>
                </div>
              </div>
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto text-xs">
                {issuesData.items.map((iss) => (
                  <div key={iss.issueId} className="p-3.5 rounded-2xl reading-surface space-y-1">
                    <div className="flex items-center justify-between font-bold gap-2">
                      <span className="truncate">#{iss.issueNumber} · {iss.title}</span>
                      <span className="shrink-0 capitalize">{iss.difficulty} · {iss.status}</span>
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      <code>{iss.mockIdentifier}</code> · Labels: {(iss.labels || []).join(', ')}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      Files: {(iss.relevantFileReferences || []).join(', ')}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* 5. Agent Evaluation */}
        {!loading && activeTab === 'agent-eval' && (
          <div className="space-y-6">
            <section className="glass-card rounded-3xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold flex items-center gap-2">
                    <FlaskConical className="w-4 h-4 text-[#8B5CF6]" />
                    Actual Agent Pipeline Evaluation (2,000 Scenarios across 16 Categories)
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Executes the real <code>recommendationEngine</code>, <code>issueAnalyzer</code>, <code>readinessAssessor</code>, <code>contextRetriever</code>, and <code>AIOrchestrator</code>.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={runningEval}
                    onClick={() => void handleRunAgentEval('retest')}
                    icon={<Play className="w-3.5 h-3.5" />}
                  >
                    Re-run 2,000-Scenario Eval
                  </Button>
                  <Button
                    size="sm"
                    loading={runningLive}
                    onClick={() => void handleRunLiveEval()}
                    icon={<Sparkles className="w-3.5 h-3.5" />}
                  >
                    Run Live Groq + GitHub Eval
                  </Button>
                </div>
              </div>

              {activeEval && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
                    {[
                      { label: 'Executed', val: activeEval.executed },
                      { label: 'Passed', val: activeEval.passed },
                      { label: 'Failed', val: activeEval.failed },
                      { label: 'Pass Rate', val: `${activeEval.metrics.testPassRate}%` },
                      { label: 'NDCG@5', val: activeEval.metrics.ndcgAt5 ?? 'N/A' },
                      { label: 'Diff Acc.', val: activeEval.metrics.difficultyClassificationAccuracy ?? 'N/A' },
                      { label: 'File Path Acc.', val: activeEval.metrics.verifiedFilePathAccuracy ?? 'N/A' },
                      { label: 'Unsupported Claims', val: activeEval.metrics.unsupportedClaimRate ?? 'N/A' },
                    ].map((m) => (
                      <div key={m.label} className="p-3 rounded-2xl reading-surface">
                        <p className="text-[10px] font-bold uppercase text-[#64748B]">{m.label}</p>
                        <p className="text-sm font-extrabold mt-0.5">{m.val}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-6 h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={categoryChartData}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                          <XAxis dataKey="name" tick={{ fontSize: 9 }} interval={0} angle={-25} textAnchor="end" height={60} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <Bar dataKey="Pass %" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="lg:col-span-6 overflow-x-auto max-h-72 overflow-y-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-purple-200/60 dark:border-white/10 text-left text-[#64748B]">
                            <th className="py-1.5 pr-2">Category</th>
                            <th className="py-1.5 px-2">Passed</th>
                            <th className="py-1.5 px-2">Failed</th>
                            <th className="py-1.5 pl-2">Pass %</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeEval.byCategory.map((c) => (
                            <tr key={c.category} className="border-b border-purple-100/40 dark:border-white/5">
                              <td className="py-1.5 pr-2 font-medium">{c.category}</td>
                              <td className="py-1.5 px-2 font-mono text-emerald-600">{c.passed}</td>
                              <td className="py-1.5 px-2 font-mono text-rose-600">{c.failed}</td>
                              <td className="py-1.5 pl-2 font-mono font-bold">{c.passRate}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </section>

            {/* Live Groq + Real GitHub Results */}
            {liveLlm && (
              <section className="glass-card rounded-3xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold">
                    Live GroqCloud ({liveLlm.model}) &amp; Real GitHub Evaluation
                  </h3>
                  <span className="text-xs font-semibold text-[#6D28D9] dark:text-[#22D3EE]">
                    Synthetic: {liveLlm.syntheticPassed}/{liveLlm.syntheticScenariosExecuted} · Real GitHub: {liveLlm.realGitHubPassed}/{liveLlm.realGitHubReposExecuted} · Avg Latency: {liveLlm.avgLatencyMs}ms
                  </span>
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                  {liveLlm.results.map((r) => (
                    <div key={r.scenarioId} className="p-3 rounded-2xl reading-surface space-y-1">
                      <div className="flex items-center justify-between font-bold">
                        <span>
                          {r.passed ? '✓' : '✗'} [{r.source}] {r.category} — {r.target}
                        </span>
                        <span className="font-mono text-[#64748B]">{r.latencyMs}ms</span>
                      </div>
                      <p className="text-[11px] text-[#64748B] line-clamp-2">{r.actualResponseExcerpt}</p>
                      {r.failureReasons.length > 0 && (
                        <p className="text-[11px] text-rose-600">{r.failureReasons.join(' | ')}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Failed Scenarios Inspector */}
            {activeEval && activeEval.failedScenarios.length > 0 && (
              <section className="glass-card rounded-3xl p-6 space-y-3">
                <h3 className="text-sm font-extrabold flex items-center gap-2 text-rose-600">
                  <AlertTriangle className="w-4 h-4" />
                  Remaining Failed Scenarios ({activeEval.failed})
                </h3>
                <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                  {activeEval.failedScenarios.slice(0, 25).map((f) => (
                    <div key={f.scenarioId} className="p-3 rounded-2xl reading-surface">
                      <p className="font-bold">
                        {f.scenarioId} ({f.category})
                      </p>
                      <p className="text-rose-600 text-[11px]">{f.failureReasons.join(' | ')}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* 6. Load Testing */}
        {!loading && activeTab === 'load-test' && (
          <section className="glass-card rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#22D3EE]" />
                  Controlled Offline Load Testing (10 → 25 → 50 → 100 Concurrency)
                </h2>
                <p className="text-xs text-[#64748B]">
                  Runs in explicit <code>offline-mock-infrastructure</code> mode using bounded worker concurrency and <code>MockAIProvider</code>.
                </p>
              </div>
              <Button size="sm" onClick={() => void handleRunLoadTest()} loading={runningLoad} icon={<Play className="w-3.5 h-3.5" />}>
                Run Controlled Load Test
              </Button>
            </div>

            {loadTest && (
              <>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={loadChartData}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                      <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="RPS" stroke="#8B5CF6" strokeWidth={2} />
                      <Line type="monotone" dataKey="P50 (ms)" stroke="#22C55E" strokeWidth={2} />
                      <Line type="monotone" dataKey="P95 (ms)" stroke="#22D3EE" strokeWidth={2} />
                      <Line type="monotone" dataKey="P99 (ms)" stroke="#F43F5E" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-purple-200/60 dark:border-white/10 text-left text-[#64748B]">
                        <th className="py-2 pr-3">Concurrency</th>
                        <th className="py-2 px-2">Requests</th>
                        <th className="py-2 px-2">RPS</th>
                        <th className="py-2 px-2">Avg (ms)</th>
                        <th className="py-2 px-2">P50 / P95 / P99 (ms)</th>
                        <th className="py-2 px-2">DB Avg (ms)</th>
                        <th className="py-2 px-2">Error %</th>
                        <th className="py-2 pl-2">Heap (MB)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loadTest.stages.map((s) => (
                        <tr key={s.concurrency} className="border-b border-purple-100/40 dark:border-white/5">
                          <td className="py-2 pr-3 font-bold">{s.concurrency}</td>
                          <td className="py-2 px-2 font-mono">{s.totalRequests}</td>
                          <td className="py-2 px-2 font-mono text-[#6D28D9] dark:text-[#22D3EE]">{s.requestsPerSecond}</td>
                          <td className="py-2 px-2 font-mono">{s.avgLatencyMs}</td>
                          <td className="py-2 px-2 font-mono">{s.p50LatencyMs} / {s.p95LatencyMs} / {s.p99LatencyMs}</td>
                          <td className="py-2 px-2 font-mono">{s.avgDbResponseTimeMs}</td>
                          <td className="py-2 px-2 font-mono">{s.errorRate}%</td>
                          <td className="py-2 pl-2 font-mono">{s.heapUsedMb}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}

        {/* 7. Benchmark Report */}
        {!loading && activeTab === 'report' && (
          <section className="glass-card rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold">Full Benchmark Report (Baseline vs Retest + Live LLM + Load Test)</h2>
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  await navigator.clipboard.writeText(markdownReport);
                  toast.success('Copied BENCHMARK_REPORT.md');
                }}
              >
                Copy Markdown Report
              </Button>
            </div>
            <pre className="p-4 rounded-2xl bg-[#11132B] text-slate-100 text-xs overflow-x-auto whitespace-pre-wrap leading-relaxed border border-purple-500/25">
              {markdownReport || 'Run evaluations to generate report.'}
            </pre>
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
