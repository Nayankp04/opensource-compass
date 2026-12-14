import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  Bot,
  CheckCircle2,
  Code2,
  ExternalLink,
  FileCode2,
  FolderTree,
  GitPullRequest,
  Layers,
  ShieldCheck,
  Sparkles,
  TestTube2,
  Wrench,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { FileExplorer } from '../components/ai/FileExplorer';
import { CodeEditor } from '../components/ai/CodeEditor';
import { AIChat } from '../components/ai/AIChat';
import { ChatMessageItem } from '../components/ai/ChatMessage';
import { ImplementationPlan } from '../components/ai/ImplementationPlan';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { aiService } from '../services/aiService';
import { githubService } from '../services/githubService';
import { contributionService } from '../services/contributionService';
import { useUserContext } from '../context/UserContext';
import { extractErrorMessage } from '../services/api';
import { RepositoryIndexStatus } from '../types/ai';
import { GitHubIssueSummary } from '../types/issue';

type AssistantMode = 'solve-issue' | 'understand-repo';

type SolveIssueResult = Awaited<ReturnType<typeof aiService.solveIssueMode>>;
type UnderstandRepoResult = Awaited<ReturnType<typeof aiService.understandRepositoryMode>>;

export function AIAssistantPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { refreshContributions } = useUserContext();
  const passedIssue = (location.state as { issue?: GitHubIssueSummary } | null)?.issue;

  const initialMode: AssistantMode =
    searchParams.get('mode') === 'understand-repo' ? 'understand-repo' : 'solve-issue';
  const [activeMode, setActiveMode] = useState<AssistantMode>(initialMode);

  // Mode A: Solve an Issue state
  const [issueOrDescInput, setIssueOrDescInput] = useState(() => {
    if (passedIssue?.htmlUrl) return passedIssue.htmlUrl;
    const r = searchParams.get('repo');
    const num = searchParams.get('issue');
    if (r && num) return `https://github.com/${r}/issues/${num}`;
    return '';
  });
  const [solveResult, setSolveResult] = useState<SolveIssueResult | null>(null);
  const [solvingIssue, setSolvingIssue] = useState(false);

  // Mode B: Understand a Repository state
  const [understandRepoUrl, setUnderstandRepoUrl] = useState(
    searchParams.get('repo') ? `https://github.com/${searchParams.get('repo')}` : ''
  );
  const [understandResult, setUnderstandResult] = useState<UnderstandRepoResult | null>(null);
  const [understandingRepo, setUnderstandingRepo] = useState(false);

  // Shared Code Explorer & Follow-Up Chat state
  const [repoInput, setRepoInput] = useState(
    searchParams.get('repo') || passedIssue?.repositoryFullName || 'expressjs/express'
  );
  const [issueTitle, setIssueTitle] = useState(
    passedIssue?.title || 'Improve error handling and validation middleware'
  );
  const [issueBody, setIssueBody] = useState(passedIssue?.body || '');
  const [issueNumber, setIssueNumber] = useState(
    Number(searchParams.get('issue')) || passedIssue?.number || 1
  );

  const [files, setFiles] = useState<string[]>([]);
  const [selectedPath, setSelectedPath] = useState('README.md');
  const [branch, setBranch] = useState('main');
  const [indexSummary, setIndexSummary] = useState('');
  const [indexStatus, setIndexStatus] = useState<RepositoryIndexStatus | null>(null);
  const [indexing, setIndexing] = useState(false);

  const [originalCode, setOriginalCode] = useState(
    `// Select any repository file from the explorer after indexing,\n// or paste a snippet here for guided explanation, test generation, and debugging.\n`
  );
  const [suggestedCode, setSuggestedCode] = useState('');
  const [approvedCode, setApprovedCode] = useState('');
  const [planSteps, setPlanSteps] = useState<string[]>([]);

  const [messages, setMessages] = useState<ChatMessageItem[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Use Mode A (Solve an Issue) or Mode B (Understand a Repository) above, then ask follow-up questions here. Repository context stays attached to your conversation.',
      providerLabel: 'OpenSource Compass',
    },
  ]);
  const [aiLoading, setAiLoading] = useState(false);

  const [prModalOpen, setPrModalOpen] = useState(false);
  const [prDraft, setPrDraft] = useState<{ title: string; body: string; checklist: string[] } | null>(
    null
  );

  const parseOwnerRepo = (target = repoInput) => {
    const cleaned = target.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '');
    const [owner, repo] = cleaned.split('/').map((s) => s.trim());
    return { owner: owner || 'expressjs', repo: repo || 'express' };
  };

  const handleIndexRepo = async (targetRepo?: string, customFocusTitle?: string) => {
    const { owner, repo } = parseOwnerRepo(targetRepo || repoInput);
    setIndexing(true);
    try {
      const focusKeywords = (customFocusTitle || issueTitle)
        .split(/[^a-zA-Z0-9]+/)
        .filter((w) => w.length >= 4)
        .slice(0, 6);
      const [tree, status] = await Promise.all([
        githubService.getRepositoryTree(owner, repo),
        aiService.indexRepository({ owner, repo, maxFiles: 24, focusKeywords }),
      ]);
      setBranch(status.branch);
      setFiles(tree.files.map((f) => f.path));
      setIndexStatus(status);
      setIndexSummary(
        `Indexed ${status.indexedFiles}/${status.totalFilesScanned} files (${status.totalChunks} chunks) · Mode: ${status.retrievalMode.toUpperCase()}`
      );
      if (status.files[0]) {
        await handleSelectFile(status.files[0], owner, repo, status.branch);
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load repository files'));
    } finally {
      setIndexing(false);
    }
  };

  const handleSelectFile = async (
    filePath: string,
    ownerOverride?: string,
    repoOverride?: string,
    branchOverride?: string
  ) => {
    const { owner, repo } = parseOwnerRepo();
    setSelectedPath(filePath);
    try {
      const fileData = await githubService.getRepositoryFile(
        ownerOverride || owner,
        repoOverride || repo,
        filePath,
        branchOverride || branch
      );
      setOriginalCode(fileData.content || '// Empty file');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not fetch file content'));
    }
  };

  const appendMessage = (msg: Omit<ChatMessageItem, 'id'>) => {
    setMessages((prev) => [...prev, { ...msg, id: `${Date.now()}-${Math.random()}` }]);
  };

  const handleSolveIssueSubmit = async (overrideInput?: string) => {
    const input = (overrideInput ?? issueOrDescInput).trim();
    if (!input) {
      toast.error('Paste a GitHub issue URL or describe the issue you want to solve.');
      return;
    }
    setSolvingIssue(true);
    try {
      const isUrl = /github\.com\/[^/\s]+\/[^/\s]+\/issues\/\d+/i.test(input);
      const res = await aiService.solveIssueMode(
        isUrl ? { issueUrl: input } : { description: input }
      );
      setSolveResult(res);
      if (res.repositoryFullName) {
        setRepoInput(res.repositoryFullName);
        setUnderstandRepoUrl(`https://github.com/${res.repositoryFullName}`);
      }
      if (res.issue) {
        setIssueTitle(res.issue.title);
        setIssueBody(res.issue.body || '');
        setIssueNumber(res.issue.number);
      }
      if (res.sections?.implementationPlan) {
        setPlanSteps(res.sections.implementationPlan);
      }
      if (res.sections?.codeGuidance?.suggestedSnippet) {
        setSuggestedCode(res.sections.codeGuidance.suggestedSnippet);
      }
      appendMessage({
        role: 'assistant',
        content: res.sections
          ? `Prepared step-by-step issue guide for ${res.repositoryFullName} #${res.issue?.number || ''}. Ask any follow-up question below.`
          : res.freeformExplanation || 'Issue explanation generated.',
        providerLabel: res.providerUsed || 'OpenSource Compass',
      });
      if (res.repositoryFullName) {
        void handleIndexRepo(res.repositoryFullName, res.issue?.title);
      }
      toast.success('Issue breakdown ready!');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not analyze this issue.'));
    } finally {
      setSolvingIssue(false);
    }
  };

  const handleUnderstandRepositorySubmit = async (overrideUrl?: string) => {
    const url = (overrideUrl ?? understandRepoUrl).trim();
    if (!url) {
      toast.error('Paste a public GitHub repository URL or owner/repo.');
      return;
    }
    setUnderstandingRepo(true);
    try {
      const res = await aiService.understandRepositoryMode(url);
      setUnderstandResult(res);
      setRepoInput(res.repository.fullName);
      setIssueTitle(`Contributing to ${res.repository.fullName}`);
      appendMessage({
        role: 'assistant',
        content: `Loaded architecture & contribution analysis for ${res.repository.fullName}. Ask follow-up questions about its modules, setup, or contribution ideas below.`,
        providerLabel: res.aiArchitectureAnalysis.providerUsed,
      });
      void handleIndexRepo(res.repository.fullName, res.repository.name);
      toast.success(`Analyzed ${res.repository.fullName}`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not inspect this repository.'));
    } finally {
      setUnderstandingRepo(false);
    }
  };

  useEffect(() => {
    const repoParam = searchParams.get('repo');
    const issueParam = Number(searchParams.get('issue'));
    if (passedIssue?.htmlUrl) {
      void handleSolveIssueSubmit(passedIssue.htmlUrl);
    } else if (repoParam && issueParam > 0) {
      void handleSolveIssueSubmit(`https://github.com/${repoParam}/issues/${issueParam}`);
    } else if (repoParam && initialMode === 'understand-repo') {
      void handleUnderstandRepositorySubmit(`https://github.com/${repoParam}`);
    } else if (repoParam) {
      void handleIndexRepo(repoParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveImplementationPlan = async () => {
    if (!solveResult?.sections) return;
    try {
      await contributionService.saveResource({
        kind: 'implementation-plan',
        title: `${solveResult.repositoryFullName || repoInput} #${solveResult.issue?.number || issueNumber}: ${solveResult.issue?.title || issueTitle}`,
        url: solveResult.issue?.htmlUrl || `https://github.com/${repoInput}/issues/${issueNumber}`,
        repositoryFullName: solveResult.repositoryFullName || repoInput,
        issueNumber: solveResult.issue?.number || issueNumber,
        content: [
          `What: ${solveResult.sections.issueUnderstanding.whatIsTheIssue}`,
          `Plan: ${solveResult.sections.implementationPlan.join(' -> ')}`,
          `Testing: ${solveResult.sections.testingInstructions.guidance}`,
        ].join('\n'),
        notes: `PR Draft: ${solveResult.sections.pullRequestPreparation.title}`,
      });
      await refreshContributions();
      toast.success('Implementation plan saved to Saved Repositories!');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleSendPrompt = async (prompt: string) => {
    const history = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));
    appendMessage({ role: 'user', content: prompt });
    setAiLoading(true);
    try {
      const res = await aiService.chat({
        question: prompt,
        repositoryFullName: repoInput,
        issueNumber,
        issueTitle,
        issueBody:
          issueBody ||
          understandResult?.aiArchitectureAnalysis.architectureSummary ||
          '',
        filePath: selectedPath,
        code: originalCode,
        history,
      });
      if (res.autoIndexed && !indexSummary) {
        setIndexSummary(
          `Auto-indexed ${repoInput} (${res.retrievedChunks.length} relevant chunks · Mode: ${res.retrievalMode.toUpperCase()})`
        );
      }
      appendMessage({
        role: 'assistant',
        content: res.answer,
        providerLabel: res.providerUsed,
        isDemo: res.isDemoResponse,
        animate: true,
      });
    } catch (err) {
      const msg = extractErrorMessage(err, 'AI Assistant could not answer your question.');
      toast.error(msg);
      appendMessage({
        role: 'assistant',
        content: `I could not complete that request: ${msg}`,
        providerLabel: 'Error',
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handleExplainCode = async () => {
    const prompt = `Explain ${selectedPath} and how it relates to "${issueTitle}".`;
    appendMessage({ role: 'user', content: prompt });
    setAiLoading(true);
    try {
      const res = await aiService.explainCode({
        repositoryFullName: repoInput,
        filePath: selectedPath,
        code: originalCode,
        question: prompt,
      });
      appendMessage({
        role: 'assistant',
        content: res.explanation,
        providerLabel: res.providerUsed,
        isDemo: res.isDemoResponse,
        animate: true,
      });
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to explain code.');
      toast.error(msg);
      appendMessage({
        role: 'assistant',
        content: `I could not explain ${selectedPath}: ${msg}`,
        providerLabel: 'Error',
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handleSuggestSolution = async () => {
    appendMessage({ role: 'user', content: `Suggest implementation for: ${issueTitle}` });
    setAiLoading(true);
    try {
      const res = await aiService.suggestSolution({
        repositoryFullName: repoInput,
        issueNumber,
        issueTitle,
        issueBody,
        filePath: selectedPath,
        existingCode: originalCode,
      });
      setSuggestedCode(res.suggestedCode);
      setPlanSteps(res.steps);
      appendMessage({
        role: 'assistant',
        content: `${res.explanation}\n\nReview the "AI Suggested" and "Compare" tabs in the Code Inspector below before making local edits.`,
        providerLabel: res.providerUsed,
        isDemo: res.isDemoResponse,
        animate: true,
      });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to generate implementation suggestion.'));
    } finally {
      setAiLoading(false);
    }
  };

  const handleDebugError = async (errorMessage: string) => {
    appendMessage({ role: 'user', content: `Debug error:\n${errorMessage}` });
    setAiLoading(true);
    try {
      const res = await aiService.debugCode({
        repositoryFullName: repoInput,
        code: originalCode,
        errorMessage,
      });
      setSuggestedCode(res.suggestedPatch);
      appendMessage({
        role: 'assistant',
        content: `Root cause:\n${res.rootCause}\n\nRecommended steps:\n- ${res.fixSteps.join('\n- ')}`,
        providerLabel: res.providerUsed,
        isDemo: res.isDemoResponse,
        animate: true,
      });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to debug error.'));
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerateTests = async () => {
    appendMessage({ role: 'user', content: `Generate unit tests for ${selectedPath}` });
    setAiLoading(true);
    try {
      const res = await aiService.generateTests({
        repositoryFullName: repoInput,
        filePath: selectedPath,
        code: approvedCode || originalCode,
        framework: 'Project Test Framework',
      });
      setSuggestedCode(res.testCode);
      appendMessage({
        role: 'assistant',
        content: `Generated ${res.framework} test draft in the "AI Suggested" tab.\n\nCoverage notes:\n- ${res.coverageNotes.join('\n- ')}`,
        providerLabel: res.providerUsed,
        isDemo: res.isDemoResponse,
        animate: true,
      });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to generate tests.'));
    } finally {
      setAiLoading(false);
    }
  };

  const handleGeneratePr = async () => {
    setAiLoading(true);
    try {
      const res = await aiService.generatePrDescription({
        repositoryFullName: repoInput,
        issueNumber,
        issueTitle,
        changesSummary: approvedCode
          ? `Reviewed and approved changes in ${selectedPath} addressing #${issueNumber}.`
          : `Drafted implementation updates in ${selectedPath} addressing #${issueNumber}.`,
      });
      setPrDraft(res);
      setPrModalOpen(true);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <DashboardLayout
      title="AI Assistant"
      subtitle="Repository-aware mentor: Mode A solves a GitHub issue step by step; Mode B explains a repository architecture and contribution paths."
    >
      <div className="space-y-6">
        {/* Mode Switcher */}
        <div className="glass-card rounded-3xl p-2 inline-flex flex-wrap gap-2">
          <button
            onClick={() => setActiveMode('solve-issue')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
              activeMode === 'solve-issue'
                ? 'bg-gradient-to-r from-[#F07D24] to-[#FFB347] text-[#120C08] shadow-md'
                : 'text-[#64748B] dark:text-slate-300 hover:bg-white/10'
            }`}
          >
            <Wrench className="w-4 h-4" />
            Mode A: Solve an Issue
          </button>
          <button
            onClick={() => setActiveMode('understand-repo')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
              activeMode === 'understand-repo'
                ? 'bg-gradient-to-r from-[#F07D24] to-[#FFB347] text-[#120C08] shadow-md'
                : 'text-[#64748B] dark:text-slate-300 hover:bg-white/10'
            }`}
          >
            <FolderTree className="w-4 h-4" />
            Mode B: Understand a Repository
          </button>
        </div>

        {/* MODE A: SOLVE AN ISSUE */}
        {activeMode === 'solve-issue' && (
          <div className="space-y-5">
            <div className="glass-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#FFB347]" />
                  Solve a GitHub Issue
                </h2>
                <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                  Fetches real GitHub issue context, inspects repository files, and builds a 7-part plan
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <textarea
                  rows={2}
                  value={issueOrDescInput}
                  onChange={(e) => setIssueOrDescInput(e.target.value)}
                  placeholder="Paste your GitHub issue URL (e.g. https://github.com/expressjs/express/issues/5564) or describe the issue..."
                  className="flex-1 px-4 py-3 rounded-2xl reading-surface text-sm outline-none focus:border-[#FFB347]"
                />
                <Button
                  loading={solvingIssue}
                  onClick={() => void handleSolveIssueSubmit()}
                  icon={<Bot className="w-4 h-4" />}
                  className="sm:self-stretch"
                >
                  Analyze Issue
                </Button>
              </div>
            </div>

            {solveResult && (
              <div className="space-y-4">
                {!solveResult.hasRepositoryContext && solveResult.freeformExplanation ? (
                  <div className="glass-card rounded-3xl p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#FFB347]">
                        General Issue Guidance (No Repository URL Provided)
                      </h3>
                      <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                        Provider: {solveResult.providerUsed}
                      </span>
                    </div>
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">
                      {solveResult.freeformExplanation}
                    </p>
                  </div>
                ) : solveResult.sections ? (
                  <div className="space-y-4">
                    <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-[#FFB347]">
                          {solveResult.repositoryFullName} #{solveResult.issue?.number}
                        </p>
                        <h3 className="text-lg font-extrabold">{solveResult.issue?.title}</h3>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleSaveImplementationPlan()}
                          icon={<Bookmark className="w-3.5 h-3.5" />}
                        >
                          Save Plan
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            navigate(
                              `/testing-lab?repo=${encodeURIComponent(solveResult.repositoryFullName || repoInput)}`
                            )
                          }
                          icon={<TestTube2 className="w-3.5 h-3.5" />}
                        >
                          Verify in Testing Lab
                        </Button>
                        {solveResult.issue?.htmlUrl && (
                          <a href={solveResult.issue.htmlUrl} target="_blank" rel="noreferrer">
                            <Button size="sm" variant="ghost" icon={<ExternalLink className="w-3.5 h-3.5" />}>
                              GitHub Issue
                            </Button>
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {/* A. Issue Understanding */}
                      <div className="glass-card rounded-3xl p-5 space-y-2.5">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#FFB347]">
                          A. Issue Understanding
                        </h4>
                        <p className="text-xs leading-relaxed">
                          <strong>What is the issue:</strong> {solveResult.sections.issueUnderstanding.whatIsTheIssue}
                        </p>
                        <p className="text-xs leading-relaxed text-[#64748B] dark:text-slate-300">
                          <strong>Why it occurs:</strong> {solveResult.sections.issueUnderstanding.whyItOccurs}
                        </p>
                        <p className="text-xs leading-relaxed text-emerald-700 dark:text-emerald-300">
                          <strong>Expected behavior:</strong> {solveResult.sections.issueUnderstanding.expectedBehavior}
                        </p>
                      </div>

                      {/* B. Required Knowledge & C. Files to Investigate */}
                      <div className="glass-card rounded-3xl p-5 space-y-3">
                        <div>
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#FFB347] mb-2">
                            B. Required Knowledge
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {solveResult.sections.requiredKnowledge.map((k) => (
                              <span
                                key={k}
                                className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F07D24]/15 text-[#FFB347] border border-[#FFB347]/25"
                              >
                                {k}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div>
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#FFB347] mb-2">
                            C. Files to Investigate
                          </h4>
                          <div className="space-y-1.5">
                            {solveResult.sections.filesToInvestigate.map((f) => (
                              <button
                                key={f.path}
                                onClick={() => void handleSelectFile(f.path)}
                                className="w-full text-left p-2 rounded-xl reading-surface hover:border-[#FFB347]/40 transition cursor-pointer"
                              >
                                <p className="text-xs font-mono font-bold text-[#FFB347] flex items-center gap-1.5">
                                  <FileCode2 className="w-3.5 h-3.5" />
                                  {f.path}
                                </p>
                                <p className="text-[11px] text-[#64748B] dark:text-slate-300 mt-0.5">
                                  {f.purpose}
                                </p>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* D. Implementation Plan */}
                      <div className="glass-card rounded-3xl p-5 space-y-2.5">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#FFB347]">
                          D. Implementation Plan
                        </h4>
                        <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed">
                          {solveResult.sections.implementationPlan.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      </div>

                      {/* E. Code Guidance */}
                      <div className="glass-card rounded-3xl p-5 space-y-2.5">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#FFB347]">
                          E. Code Guidance
                        </h4>
                        <p className="text-xs leading-relaxed">
                          {solveResult.sections.codeGuidance.approach}
                        </p>
                        <p className="text-[11px] font-mono text-[#FFB347]">
                          Belongs in: {solveResult.sections.codeGuidance.belongsIn}
                        </p>
                        {solveResult.sections.codeGuidance.suggestedSnippet && (
                          <pre className="p-3 rounded-xl bg-black/50 text-xs font-mono overflow-x-auto max-h-48 text-[#F4EFE8]">
                            {solveResult.sections.codeGuidance.suggestedSnippet}
                          </pre>
                        )}
                        <p className="text-[11px] text-amber-400">
                          {solveResult.sections.codeGuidance.disclaimer}
                        </p>
                      </div>

                      {/* F. Testing Instructions */}
                      <div className="glass-card rounded-3xl p-5 space-y-2.5">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#FFB347]">
                          F. Testing Instructions
                        </h4>
                        {solveResult.sections.testingInstructions.verifiedCommands.length > 0 && (
                          <div className="space-y-1.5">
                            {solveResult.sections.testingInstructions.verifiedCommands.map((cmd, idx) => (
                              <div key={idx} className="p-2 rounded-xl reading-surface text-xs">
                                <code className="font-mono font-bold text-[#FFB347]">{cmd.command}</code>
                                <span className="ml-2 text-[#64748B] dark:text-slate-400">
                                  ({cmd.verifiedInFile})
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        <p className="text-xs text-[#64748B] dark:text-slate-300">
                          {solveResult.sections.testingInstructions.guidance}
                        </p>
                        {solveResult.sections.testingInstructions.edgeCases.length > 0 && (
                          <ul className="list-disc list-inside text-xs space-y-1">
                            {solveResult.sections.testingInstructions.edgeCases.map((ec, i) => (
                              <li key={i}>{ec}</li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* G. Pull Request Preparation */}
                      <div className="glass-card rounded-3xl p-5 space-y-2.5">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#FFB347]">
                          G. Pull Request Preparation
                        </h4>
                        <p className="text-xs font-bold">
                          Title: {solveResult.sections.pullRequestPreparation.title}
                        </p>
                        <p className="text-xs whitespace-pre-wrap text-[#64748B] dark:text-slate-300 line-clamp-4">
                          {solveResult.sections.pullRequestPreparation.description}
                        </p>
                        <ul className="space-y-1 text-xs">
                          {solveResult.sections.pullRequestPreparation.checklist.map((item, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            const prep = solveResult.sections!.pullRequestPreparation;
                            setPrDraft({
                              title: prep.title,
                              body: prep.description,
                              checklist: prep.checklist,
                            });
                            setPrModalOpen(true);
                          }}
                          icon={<GitPullRequest className="w-3.5 h-3.5" />}
                        >
                          Edit &amp; Copy PR Draft
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}

        {/* MODE B: UNDERSTAND A REPOSITORY */}
        {activeMode === 'understand-repo' && (
          <div className="space-y-5">
            <div className="glass-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#FFB347]" />
                  Understand a Repository
                </h2>
                <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                  Separates observed GitHub facts from AI architecture & contribution suggestions
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  value={understandRepoUrl}
                  onChange={(e) => setUnderstandRepoUrl(e.target.value)}
                  placeholder="Paste a GitHub repository URL (e.g. https://github.com/expressjs/express)"
                  className="flex-1 px-4 py-3 rounded-2xl reading-surface text-sm outline-none focus:border-[#FFB347]"
                />
                <Button
                  loading={understandingRepo}
                  onClick={() => void handleUnderstandRepositorySubmit()}
                  icon={<FolderTree className="w-4 h-4" />}
                >
                  Explain Repository
                </Button>
              </div>
            </div>

            {understandResult && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Verified Facts */}
                  <div className="glass-card rounded-3xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-emerald-400">
                        Verified GitHub Facts: {understandResult.repository.fullName}
                      </h3>
                      <a
                        href={understandResult.repository.htmlUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-[#FFB347] hover:underline flex items-center gap-1"
                      >
                        GitHub <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <p className="text-xs leading-relaxed">
                      {understandResult.verifiedFacts.overview}
                    </p>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      {understandResult.verifiedFacts.mainLanguage && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F07D24]/15 text-[#FFB347] font-semibold">
                          {understandResult.verifiedFacts.mainLanguage}
                        </span>
                      )}
                      <span className="px-2.5 py-0.5 rounded-full reading-surface">
                        {understandResult.verifiedFacts.openIssuesCount} open issues
                      </span>
                      {understandResult.verifiedFacts.manifestDetected && (
                        <span className="px-2.5 py-0.5 rounded-full reading-surface font-mono">
                          {understandResult.verifiedFacts.manifestDetected}
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase text-[#64748B] mb-1">
                        Top-level Folders &amp; Key Files
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {understandResult.verifiedFacts.topLevelFolders.slice(0, 10).map((f) => (
                          <span key={f} className="px-2 py-0.5 rounded-md reading-surface text-[11px] font-mono">
                            {f}/
                          </span>
                        ))}
                        {understandResult.verifiedFacts.importantFiles.slice(0, 6).map((f) => (
                          <span key={f} className="px-2 py-0.5 rounded-md reading-surface text-[11px] font-mono text-[#FFB347]">
                            {f}
                          </span>
                        ))}
                      </div>
                    </div>
                    {understandResult.verifiedFacts.dependencies.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase text-[#64748B] mb-1">
                          Dependencies ({understandResult.verifiedFacts.dependencies.length})
                        </p>
                        <p className="text-xs font-mono text-[#64748B] dark:text-slate-300">
                          {understandResult.verifiedFacts.dependencies.slice(0, 15).join(', ')}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* AI Architecture Assessment */}
                  <div className="glass-card rounded-3xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-[#FFB347]">
                        AI Architecture &amp; Workflow Explanation
                      </h3>
                      <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                        {understandResult.aiArchitectureAnalysis.model}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed">
                      {understandResult.aiArchitectureAnalysis.architectureSummary}
                    </p>
                    {understandResult.aiArchitectureAnalysis.setupPrerequisites.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase text-[#64748B] mb-1">
                          Setup Prerequisites
                        </p>
                        <ul className="list-disc list-inside text-xs space-y-0.5">
                          {understandResult.aiArchitectureAnalysis.setupPrerequisites.map((p, i) => (
                            <li key={i}>{p}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <p className="text-xs text-[#64748B] dark:text-slate-300">
                      <strong>Testing workflow:</strong> {understandResult.aiArchitectureAnalysis.testingWorkflow}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-slate-300">
                      <strong>Readiness notes:</strong> {understandResult.aiArchitectureAnalysis.contributionReadinessNotes}
                    </p>
                  </div>
                </div>

                {/* What can I contribute? */}
                <div className="glass-card rounded-3xl p-5 space-y-3">
                  <h3 className="text-sm font-extrabold flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-[#FFB347]" />
                    What can I contribute to this repository?
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {understandResult.contributionSuggestions.map((sug, i) => (
                      <div key={i} className="p-4 rounded-2xl reading-surface space-y-2 flex flex-col justify-between">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase">
                            <span className="px-2 py-0.5 rounded-full bg-[#F07D24]/20 text-[#FFB347]">
                              {sug.origin}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-white/10">
                              {sug.difficulty}
                            </span>
                          </div>
                          <h4 className="text-xs font-extrabold">{sug.title}</h4>
                          <p className="text-[11px] text-[#64748B] dark:text-slate-300">{sug.reason}</p>
                        </div>
                        <div className="pt-2 flex flex-wrap gap-2">
                          {sug.issueUrl && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setActiveMode('solve-issue');
                                setIssueOrDescInput(sug.issueUrl!);
                                void handleSolveIssueSubmit(sug.issueUrl!);
                              }}
                            >
                              Solve Issue
                            </Button>
                          )}
                          <Link
                            to={`/testing-lab?repo=${encodeURIComponent(understandResult.repository.fullName)}`}
                          >
                            <Button size="sm" variant="ghost">
                              Testing Lab
                            </Button>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Code Explorer, Editor & Follow-Up Chat (Retains full repository context) */}
        <div className="glass-card rounded-3xl p-4 flex flex-wrap items-center gap-3">
          <input
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="owner/repo"
            className="px-3 py-2 rounded-xl reading-surface text-xs w-48 outline-none focus:border-[#FFB347]"
          />
          <input
            value={issueTitle}
            onChange={(e) => setIssueTitle(e.target.value)}
            placeholder="Active topic or issue title..."
            className="flex-1 min-w-[200px] px-3 py-2 rounded-xl reading-surface text-xs outline-none focus:border-[#FFB347]"
          />
          <input
            type="number"
            value={issueNumber}
            onChange={(e) => setIssueNumber(Number(e.target.value))}
            className="w-20 px-3 py-2 rounded-xl reading-surface text-xs outline-none focus:border-[#FFB347]"
          />
          <Button size="sm" onClick={() => void handleIndexRepo()} loading={indexing}>
            Load &amp; Index Repo
          </Button>
          {indexStatus && (
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                await aiService.clearIndex(indexStatus.repositoryId);
                setIndexStatus(null);
                setIndexSummary('');
                toast.success('Cleared RAG index cache');
              }}
            >
              Clear RAG Index
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          <div className="xl:col-span-3 space-y-4">
            <FileExplorer
              repositoryFullName={repoInput}
              files={files}
              selectedPath={selectedPath}
              onSelectFile={(p) => handleSelectFile(p)}
              onIndexRepository={() => handleIndexRepo()}
              indexing={indexing}
              indexSummary={indexSummary}
            />
            <ImplementationPlan steps={planSteps} />
          </div>

          <div className="xl:col-span-5">
            <CodeEditor
              filePath={selectedPath}
              originalCode={originalCode}
              suggestedCode={suggestedCode}
              approvedCode={approvedCode}
              onChangeOriginal={setOriginalCode}
              onApproveSuggestion={() => {
                setApprovedCode(suggestedCode);
                toast.success('Changes marked as Developer Approved!');
              }}
            />
          </div>

          <div className="xl:col-span-4">
            <AIChat
              messages={messages}
              loading={aiLoading}
              onSendPrompt={handleSendPrompt}
              onExplainCode={handleExplainCode}
              onSuggestSolution={handleSuggestSolution}
              onDebugError={handleDebugError}
              onGenerateTests={handleGenerateTests}
              onGeneratePr={handleGeneratePr}
            />
          </div>
        </div>
      </div>

      {/* Explicit PR Confirmation Modal */}
      <Modal
        open={prModalOpen}
        onClose={() => setPrModalOpen(false)}
        title="Confirm Pull Request Workflow"
        subtitle="OpenSource Compass never modifies GitHub repositories automatically. Review, copy, and submit your PR manually."
        maxWidth="max-w-2xl"
      >
        {prDraft && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Human-in-the-loop gate: verify your local git diff and tests before opening a PR on GitHub.
            </div>

            <div>
              <label className="text-xs font-bold uppercase text-[#64748B]">PR Title</label>
              <input
                value={prDraft.title}
                onChange={(e) => setPrDraft({ ...prDraft, title: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-xl reading-surface text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-bold uppercase text-[#64748B]">PR Description</label>
              <textarea
                rows={8}
                value={prDraft.body}
                onChange={(e) => setPrDraft({ ...prDraft, body: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-xl reading-surface text-xs code-font"
              />
            </div>

            <div className="flex flex-wrap gap-2 justify-end">
              <Button
                variant="secondary"
                onClick={async () => {
                  await navigator.clipboard.writeText(`${prDraft.title}\n\n${prDraft.body}`);
                  toast.success('Copied PR title & description!');
                }}
              >
                Copy PR Text
              </Button>
              <Button
                onClick={async () => {
                  try {
                    await contributionService.createContribution({
                      repositoryName: repoInput,
                      issueNumber,
                      issueTitle,
                      issueUrl: `https://github.com/${repoInput}/issues/${issueNumber}`,
                      status: 'In Progress',
                      notes: `Drafted PR: ${prDraft.title}`,
                    });
                    toast.success('Logged to Contribution Tracker!');
                  } catch {
                    // ignore if failed
                  }
                  window.open(`https://github.com/${repoInput}/compare`, '_blank', 'noopener,noreferrer');
                  setPrModalOpen(false);
                }}
                icon={<GitPullRequest className="w-4 h-4" />}
              >
                Log &amp; Open GitHub Compare <ExternalLink className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
