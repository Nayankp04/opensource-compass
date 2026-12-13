import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { ExternalLink, GitPullRequest, ShieldCheck } from 'lucide-react';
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
import { extractErrorMessage } from '../services/api';
import { RepositoryIndexStatus } from '../types/ai';
import { GitHubIssueSummary } from '../types/issue';

export function AIAssistantPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const passedIssue = (location.state as { issue?: GitHubIssueSummary } | null)?.issue;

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
  const [selectedPath, setSelectedPath] = useState('src/example.ts');
  const [branch, setBranch] = useState('main');
  const [indexSummary, setIndexSummary] = useState('');
  const [indexStatus, setIndexStatus] = useState<RepositoryIndexStatus | null>(null);
  const [indexing, setIndexing] = useState(false);

  const [originalCode, setOriginalCode] = useState(
    `// Select a file from the left explorer after clicking "Index RAG",\n// or paste any snippet here to explain, test, or debug.\nexport function parseQueryParam(value?: string): string {\n  if (!value) return '';\n  return value.trim();\n}\n`
  );
  const [suggestedCode, setSuggestedCode] = useState('');
  const [approvedCode, setApprovedCode] = useState('');
  const [planSteps, setPlanSteps] = useState<string[]>([]);

  const [messages, setMessages] = useState<ChatMessageItem[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Welcome to the OpenSource Compass AI Coding Workspace. Index a repository on the left to ground responses in real source code, or use the quick actions above to explain, debug, generate tests, and draft PR descriptions.',
      providerLabel: 'OpenSource Compass',
    },
  ]);
  const [aiLoading, setAiLoading] = useState(false);

  const [prModalOpen, setPrModalOpen] = useState(false);
  const [prDraft, setPrDraft] = useState<{ title: string; body: string; checklist: string[] } | null>(
    null
  );

  const parseOwnerRepo = () => {
    const [owner, repo] = repoInput.split('/').map((s) => s.trim());
    return { owner: owner || 'expressjs', repo: repo || 'express' };
  };

  const handleIndexRepo = async () => {
    const { owner, repo } = parseOwnerRepo();
    setIndexing(true);
    try {
      const focusKeywords = issueTitle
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
        `Indexed ${status.indexedFiles}/${status.totalFilesScanned} files (${status.totalChunks} chunks · ~${status.totalContextTokens || 0} tokens) · ${status.skippedFiles} excluded · Mode: ${status.retrievalMode.toUpperCase()}`
      );
      toast.success(`Indexed ${owner}/${repo} for RAG retrieval`);
      if (status.files[0]) {
        await handleSelectFile(status.files[0], owner, repo, status.branch);
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load repository files'));
    } finally {
      setIndexing(false);
    }
  };

  useEffect(() => {
    const repoParam = searchParams.get('repo');
    const issueParam = Number(searchParams.get('issue'));
    if (repoParam) {
      void handleIndexRepo();
      if (issueParam > 0 && !passedIssue) {
        const [owner, repo] = repoParam.split('/').map((s) => s.trim());
        if (owner && repo) {
          githubService
            .getIssueDetails(owner, repo, issueParam)
            .then((res) => {
              if (res.issue) {
                setIssueTitle(res.issue.title);
                setIssueBody(res.issue.body || '');
              }
            })
            .catch(() => {});
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        issueBody,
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
        content: `${res.explanation}\n\nCheck the "AI Suggested" and "Compare" tabs in the center editor to review changes before approving.`,
        providerLabel: res.providerUsed,
        isDemo: res.isDemoResponse,
        animate: true,
      });
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to generate implementation suggestion.');
      toast.error(msg);
      appendMessage({
        role: 'assistant',
        content: `I could not generate an implementation plan: ${msg}`,
        providerLabel: 'Error',
      });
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
      const msg = extractErrorMessage(err, 'Failed to debug error.');
      toast.error(msg);
      appendMessage({
        role: 'assistant',
        content: `I could not debug that error: ${msg}`,
        providerLabel: 'Error',
      });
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
        framework: 'Vitest',
      });
      setSuggestedCode(res.testCode);
      appendMessage({
        role: 'assistant',
        content: `Generated ${res.framework} test suite in the "AI Suggested" editor tab.\n\nCoverage notes:\n- ${res.coverageNotes.join('\n- ')}`,
        providerLabel: res.providerUsed,
        isDemo: res.isDemoResponse,
        animate: true,
      });
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to generate tests.');
      toast.error(msg);
      appendMessage({
        role: 'assistant',
        content: `I could not generate tests: ${msg}`,
        providerLabel: 'Error',
      });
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
      title="AI Assistant Workspace"
      subtitle="Glassmorphism RAG-assisted coding environment — manual review required before GitHub actions."
    >
      <div className="space-y-4">
        {/* Top Context Bar */}
        <div className="glass-card rounded-3xl p-4 flex flex-wrap items-center gap-3">
          <input
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="owner/repo"
            className="px-3 py-2 rounded-xl reading-surface text-xs w-48 outline-none focus:border-[#8B5CF6]"
          />
          <input
            value={issueTitle}
            onChange={(e) => setIssueTitle(e.target.value)}
            placeholder="Target issue title..."
            className="flex-1 min-w-[200px] px-3 py-2 rounded-xl reading-surface text-xs outline-none focus:border-[#8B5CF6]"
          />
          <input
            type="number"
            value={issueNumber}
            onChange={(e) => setIssueNumber(Number(e.target.value))}
            className="w-20 px-3 py-2 rounded-xl reading-surface text-xs outline-none focus:border-[#8B5CF6]"
          />
          <Button size="sm" onClick={handleIndexRepo} loading={indexing}>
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
                toast.success('Cleared RAG index cache for repository');
              }}
            >
              Clear RAG Index
            </Button>
          )}
        </div>

        {indexStatus && (
          <div className="glass-card rounded-2xl px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-[#6D28D9] dark:text-[#22D3EE]">Large Repo Intelligence:</strong>{' '}
              {indexStatus.priorityStrategy}
              {indexStatus.treeTruncated ? ' (GitHub tree truncated — selective priority active)' : ''}
            </span>
            {indexStatus.exclusionBreakdown && (
              <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                Filtered out: {indexStatus.exclusionBreakdown.dependencyFolder} deps ·{' '}
                {indexStatus.exclusionBreakdown.generatedOrLockfile} generated/locks ·{' '}
                {indexStatus.exclusionBreakdown.binaryOrAsset} binaries ·{' '}
                {indexStatus.exclusionBreakdown.sensitiveFile} sensitive ·{' '}
                {indexStatus.exclusionBreakdown.oversized} oversized
              </span>
            )}
          </div>
        )}

        {/* 3-Panel Layout */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          {/* Left Panel */}
          <div className="xl:col-span-3 space-y-4">
            <FileExplorer
              repositoryFullName={repoInput}
              files={files}
              selectedPath={selectedPath}
              onSelectFile={(p) => handleSelectFile(p)}
              onIndexRepository={handleIndexRepo}
              indexing={indexing}
              indexSummary={indexSummary}
            />
            <ImplementationPlan steps={planSteps} />
          </div>

          {/* Center Panel */}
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

          {/* Right Panel */}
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
                className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-bold uppercase text-[#64748B]">PR Description</label>
              <textarea
                rows={8}
                value={prDraft.body}
                onChange={(e) => setPrDraft({ ...prDraft, body: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 text-xs code-font"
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
