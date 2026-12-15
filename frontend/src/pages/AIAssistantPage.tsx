import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  FileCode2,
  FolderGit2,
  GitPullRequest,
  Github,
  Maximize2,
  Minus,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Terminal,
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
import { AIStatusConfig, RepositoryIndexStatus } from '../types/ai';
import { GitHubIssueSummary } from '../types/issue';

type AssistantMode = 'solve-issue' | 'understand-repo';
type SolveIssueResult = Awaited<ReturnType<typeof aiService.solveIssueMode>>;
type UnderstandRepoResult = Awaited<ReturnType<typeof aiService.understandRepositoryMode>>;

type NodeId = 'model' | 'input' | 'rag' | 'output';

interface WorkflowNodePos {
  x: number;
  y: number;
  width: number;
}

interface WorkflowEdge {
  id: string;
  from: NodeId;
  to: NodeId;
}

const DEFAULT_POSITIONS: Record<NodeId, WorkflowNodePos> = {
  model: { x: 48, y: 128, width: 256 },
  input: { x: 364, y: 56, width: 310 },
  rag: { x: 364, y: 318, width: 310 },
  output: { x: 740, y: 76, width: 332 },
};

const DEFAULT_EDGES: WorkflowEdge[] = [
  { id: 'e-model-input', from: 'model', to: 'input' },
  { id: 'e-model-rag', from: 'model', to: 'rag' },
  { id: 'e-input-output', from: 'input', to: 'output' },
  { id: 'e-rag-output', from: 'rag', to: 'output' },
];

const PALETTE_COMPONENTS: Array<{
  id: NodeId;
  category: string;
  label: string;
  description: string;
  icon: typeof Cpu;
}> = [
  {
    id: 'model',
    category: 'Model Configuration',
    label: 'AI Model Router',
    description: 'Groq → OpenRouter → Gemini free-tier routing',
    icon: Cpu,
  },
  {
    id: 'input',
    category: 'GitHub Integration',
    label: 'Issue / Repo Input',
    description: 'Issue URL, description, or repository target',
    icon: Github,
  },
  {
    id: 'rag',
    category: 'RAG Assistant',
    label: 'RAG Code Indexer',
    description: 'Repository file tree and context retrieval',
    icon: Database,
  },
  {
    id: 'output',
    category: 'Repository Analysis',
    label: 'Execution Output',
    description: 'Structured implementation plan & architecture',
    icon: Terminal,
  },
];

export function AIAssistantPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { refreshContributions } = useUserContext();
  const passedIssue = (location.state as { issue?: GitHubIssueSummary } | null)?.issue;

  const initialMode: AssistantMode =
    searchParams.get('mode') === 'understand-repo' ? 'understand-repo' : 'solve-issue';
  const [activeMode, setActiveMode] = useState<AssistantMode>(initialMode);

  // Panels & Canvas viewport state
  const [leftPanelOpen, setLeftPanelOpen] = useState(true);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [rightTab, setRightTab] = useState<'output' | 'code' | 'logs'>('output');
  const [toolSearch, setToolSearch] = useState('');
  const [selectedNode, setSelectedNode] = useState<NodeId>('input');
  const [nodePositions, setNodePositions] = useState<Record<NodeId, WorkflowNodePos>>(DEFAULT_POSITIONS);
  const [edges, setEdges] = useState<WorkflowEdge[]>(DEFAULT_EDGES);
  const [connectingFrom, setConnectingFrom] = useState<NodeId | null>(null);
  const [zoom, setZoom] = useState(0.95);
  const [pan, setPan] = useState({ x: 16, y: 12 });

  const dragRef = useRef<{
    type: 'node' | 'pan';
    nodeId?: NodeId;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  // Provider status & logs
  const [aiStatus, setAiStatus] = useState<AIStatusConfig | null>(null);
  const [execLogs, setExecLogs] = useState<Array<{ time: string; message: string; status: 'ok' | 'info' | 'err' }>>([
    { time: new Date().toLocaleTimeString(), message: 'Workflow canvas ready.', status: 'info' },
  ]);

  // Mode A & Mode B inputs/results
  const [issueOrDescInput, setIssueOrDescInput] = useState(() => {
    if (passedIssue?.htmlUrl) return passedIssue.htmlUrl;
    const r = searchParams.get('repo');
    const num = searchParams.get('issue');
    if (r && num) return `https://github.com/${r}/issues/${num}`;
    return '';
  });
  const [solveResult, setSolveResult] = useState<SolveIssueResult | null>(null);
  const [solvingIssue, setSolvingIssue] = useState(false);

  const [understandRepoUrl, setUnderstandRepoUrl] = useState(
    searchParams.get('repo') ? `https://github.com/${searchParams.get('repo')}` : ''
  );
  const [understandResult, setUnderstandResult] = useState<UnderstandRepoResult | null>(null);
  const [understandingRepo, setUnderstandingRepo] = useState(false);

  // Shared Code & Follow-up chat state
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
    '// Select any repository file from Code & Files after indexing,\n// or paste a snippet for explanation, tests, or debugging.\n'
  );
  const [suggestedCode, setSuggestedCode] = useState('');
  const [approvedCode, setApprovedCode] = useState('');
  const [planSteps, setPlanSteps] = useState<string[]>([]);
  const [bottomPrompt, setBottomPrompt] = useState('');

  const [messages, setMessages] = useState<ChatMessageItem[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Select Mode A (Solve Issue) or Mode B (Understand Repository), execute the workflow node, and ask follow-up questions below.',
      providerLabel: 'AI Router',
    },
  ]);
  const [aiLoading, setAiLoading] = useState(false);
  const [prModalOpen, setPrModalOpen] = useState(false);
  const [prDraft, setPrDraft] = useState<{ title: string; body: string; checklist: string[] } | null>(null);

  const appendLog = (message: string, status: 'ok' | 'info' | 'err' = 'info') => {
    setExecLogs((prev) => [{ time: new Date().toLocaleTimeString(), message, status }, ...prev.slice(0, 29)]);
  };

  useEffect(() => {
    aiService.getStatus().then(setAiStatus).catch(() => {});
  }, []);

  const parseOwnerRepo = (target = repoInput) => {
    const cleaned = target.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '');
    const [owner, repo] = cleaned.split('/').map((s) => s.trim());
    return { owner: owner || 'expressjs', repo: repo || 'express' };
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

  const handleIndexRepo = async (targetRepo?: string, customFocusTitle?: string) => {
    const { owner, repo } = parseOwnerRepo(targetRepo || repoInput);
    setIndexing(true);
    appendLog(`Indexing repository ${owner}/${repo} for RAG retrieval...`, 'info');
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
      setIndexSummary(`${status.indexedFiles}/${status.totalFilesScanned} files · ${status.totalChunks} chunks (${status.retrievalMode})`);
      appendLog(`Indexed ${status.indexedFiles} files (${status.retrievalMode} mode).`, 'ok');
      if (status.files[0]) {
        await handleSelectFile(status.files[0], owner, repo, status.branch);
      }
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to index repository');
      appendLog(msg, 'err');
      toast.error(msg);
    } finally {
      setIndexing(false);
    }
  };

  const appendMessage = (msg: Omit<ChatMessageItem, 'id'>) => {
    setMessages((prev) => [...prev, { ...msg, id: `${Date.now()}-${Math.random()}` }]);
  };

  const handleSolveIssueSubmit = async (overrideInput?: string) => {
    const input = (overrideInput ?? issueOrDescInput).trim();
    if (!input) {
      toast.error('Paste a GitHub issue URL or issue description.');
      return;
    }
    setSolvingIssue(true);
    setSelectedNode('output');
    setRightPanelOpen(true);
    setRightTab('output');
    appendLog(`Executing Solve Issue workflow...`, 'info');
    try {
      const isUrl = /github\.com\/[^/\s]+\/[^/\s]+\/issues\/\d+/i.test(input);
      const res = await aiService.solveIssueMode(isUrl ? { issueUrl: input } : { description: input });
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
      if (res.sections?.implementationPlan) setPlanSteps(res.sections.implementationPlan);
      if (res.sections?.codeGuidance?.suggestedSnippet) setSuggestedCode(res.sections.codeGuidance.suggestedSnippet);
      appendMessage({
        role: 'assistant',
        content: res.sections
          ? `Prepared 7-part fix guide for ${res.repositoryFullName} #${res.issue?.number || ''}.`
          : res.freeformExplanation || 'Issue explanation ready.',
        providerLabel: res.providerUsed || aiStatus?.model || 'AI Router',
      });
      appendLog(`Solve Issue completed (${res.repositoryFullName || 'freeform'}).`, 'ok');
      if (res.repositoryFullName) void handleIndexRepo(res.repositoryFullName, res.issue?.title);
      toast.success('Issue workflow completed');
    } catch (err) {
      const msg = extractErrorMessage(err, 'Could not analyze issue');
      appendLog(msg, 'err');
      toast.error(msg);
    } finally {
      setSolvingIssue(false);
    }
  };

  const handleUnderstandRepositorySubmit = async (overrideUrl?: string) => {
    const url = (overrideUrl ?? understandRepoUrl).trim();
    if (!url) {
      toast.error('Paste a GitHub repository URL.');
      return;
    }
    setUnderstandingRepo(true);
    setSelectedNode('output');
    setRightPanelOpen(true);
    setRightTab('output');
    appendLog(`Executing Repository Understanding workflow for ${url}...`, 'info');
    try {
      const res = await aiService.understandRepositoryMode(url);
      setUnderstandResult(res);
      setRepoInput(res.repository.fullName);
      setIssueTitle(`Contributing to ${res.repository.fullName}`);
      appendMessage({
        role: 'assistant',
        content: `Analyzed ${res.repository.fullName} architecture (${res.verifiedFacts.openIssuesCount} open issues).`,
        providerLabel: `${res.aiArchitectureAnalysis.providerUsed} (${res.aiArchitectureAnalysis.model})`,
      });
      appendLog(`Repository analysis completed via ${res.aiArchitectureAnalysis.providerUsed}.`, 'ok');
      void handleIndexRepo(res.repository.fullName, res.repository.name);
      toast.success(`Analyzed ${res.repository.fullName}`);
    } catch (err) {
      const msg = extractErrorMessage(err, 'Could not inspect repository');
      appendLog(msg, 'err');
      toast.error(msg);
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

  const handleSendPrompt = async (prompt: string) => {
    const history = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));
    appendMessage({ role: 'user', content: prompt });
    setAiLoading(true);
    setRightPanelOpen(true);
    setRightTab('output');
    appendLog(`Sending prompt to AI Router (${repoInput})...`, 'info');
    try {
      const res = await aiService.chat({
        question: prompt,
        repositoryFullName: repoInput,
        issueNumber,
        issueTitle,
        issueBody: issueBody || understandResult?.aiArchitectureAnalysis.architectureSummary || '',
        filePath: selectedPath,
        code: originalCode,
        history,
      });
      if (res.autoIndexed && !indexSummary) {
        setIndexSummary(`Auto-indexed ${repoInput} (${res.retrievedChunks.length} chunks · ${res.retrievalMode})`);
      }
      appendMessage({
        role: 'assistant',
        content: res.answer,
        providerLabel: res.providerUsed,
        isDemo: res.isDemoResponse,
      });
      appendLog(`Response received from ${res.providerUsed}.`, 'ok');
      aiService.getStatus().then(setAiStatus).catch(() => {});
    } catch (err) {
      const msg = extractErrorMessage(err, 'AI request failed');
      appendLog(msg, 'err');
      toast.error(msg);
      appendMessage({ role: 'assistant', content: `Error: ${msg}`, providerLabel: 'Error' });
    } finally {
      setAiLoading(false);
    }
  };

  const handleExplainCode = async () => {
    const prompt = `Explain ${selectedPath} in relation to "${issueTitle}".`;
    appendMessage({ role: 'user', content: prompt });
    setAiLoading(true);
    setRightPanelOpen(true);
    try {
      const res = await aiService.explainCode({
        repositoryFullName: repoInput,
        filePath: selectedPath,
        code: originalCode,
        question: prompt,
      });
      appendMessage({ role: 'assistant', content: res.explanation, providerLabel: res.providerUsed, isDemo: res.isDemoResponse });
      appendLog(`Code explanation via ${res.providerUsed}.`, 'ok');
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to explain code');
      appendLog(msg, 'err');
      toast.error(msg);
    } finally {
      setAiLoading(false);
    }
  };

  const handleSuggestSolution = async () => {
    appendMessage({ role: 'user', content: `Suggest implementation for: ${issueTitle}` });
    setAiLoading(true);
    setRightPanelOpen(true);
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
      appendMessage({ role: 'assistant', content: res.explanation, providerLabel: res.providerUsed, isDemo: res.isDemoResponse });
      appendLog(`Implementation draft ready (${res.providerUsed}).`, 'ok');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to suggest implementation'));
    } finally {
      setAiLoading(false);
    }
  };

  const handleDebugError = async (errorMessage: string) => {
    appendMessage({ role: 'user', content: `Debug:\n${errorMessage}` });
    setAiLoading(true);
    setRightPanelOpen(true);
    try {
      const res = await aiService.debugCode({ repositoryFullName: repoInput, code: originalCode, errorMessage });
      setSuggestedCode(res.suggestedPatch);
      appendMessage({
        role: 'assistant',
        content: `Root cause:\n${res.rootCause}\n\nSteps:\n- ${res.fixSteps.join('\n- ')}`,
        providerLabel: res.providerUsed,
      });
      appendLog(`Debug diagnosis completed (${res.providerUsed}).`, 'ok');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Debug failed'));
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerateTests = async () => {
    appendMessage({ role: 'user', content: `Generate tests for ${selectedPath}` });
    setAiLoading(true);
    setRightPanelOpen(true);
    try {
      const res = await aiService.generateTests({
        repositoryFullName: repoInput,
        filePath: selectedPath,
        code: approvedCode || originalCode,
        framework: 'Project Test Suite',
      });
      setSuggestedCode(res.testCode);
      appendMessage({
        role: 'assistant',
        content: `Generated ${res.framework} test draft in Code & Files.\n\nNotes:\n- ${res.coverageNotes.join('\n- ')}`,
        providerLabel: res.providerUsed,
      });
      appendLog(`Tests drafted via ${res.providerUsed}.`, 'ok');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Test generation failed'));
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
          ? `Reviewed changes in ${selectedPath} for #${issueNumber}.`
          : `Proposed changes in ${selectedPath} for #${issueNumber}.`,
      });
      setPrDraft(res);
      setPrModalOpen(true);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setAiLoading(false);
    }
  };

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
      toast.success('Saved plan');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  // Drag & Pan handlers
  const handlePointerMove = (e: React.PointerEvent) => {
    const active = dragRef.current;
    if (!active) return;
    const dx = e.clientX - active.startX;
    const dy = e.clientY - active.startY;
    if (active.type === 'pan') {
      setPan({ x: active.originX + dx, y: active.originY + dy });
    } else if (active.type === 'node' && active.nodeId) {
      const id = active.nodeId;
      setNodePositions((prev) => ({
        ...prev,
        [id]: {
          ...prev[id],
          x: Math.max(8, Math.round(active.originX + dx / zoom)),
          y: Math.max(8, Math.round(active.originY + dy / zoom)),
        },
      }));
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const startNodeDrag = (nodeId: NodeId, e: React.PointerEvent) => {
    e.stopPropagation();
    setSelectedNode(nodeId);
    dragRef.current = {
      type: 'node',
      nodeId,
      startX: e.clientX,
      startY: e.clientY,
      originX: nodePositions[nodeId].x,
      originY: nodePositions[nodeId].y,
    };
  };

  const startPan = (e: React.PointerEvent) => {
    if (e.target !== e.currentTarget) return;
    dragRef.current = {
      type: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
  };

  const handlePortClick = (nodeId: NodeId, portKind: 'in' | 'out', e: React.MouseEvent) => {
    e.stopPropagation();
    if (portKind === 'out') {
      setConnectingFrom(nodeId);
      toast.success(`Select target input node to connect from ${nodeId}`);
    } else if (connectingFrom && connectingFrom !== nodeId) {
      const exists = edges.some((ed) => ed.from === connectingFrom && ed.to === nodeId);
      if (exists) {
        setEdges((prev) => prev.filter((ed) => !(ed.from === connectingFrom && ed.to === nodeId)));
      } else {
        setEdges((prev) => [...prev, { id: `e-${connectingFrom}-${nodeId}`, from: connectingFrom, to: nodeId }]);
      }
      setConnectingFrom(null);
    }
  };

  const filteredPalette = useMemo(() => {
    const q = toolSearch.trim().toLowerCase();
    if (!q) return PALETTE_COMPONENTS;
    return PALETTE_COMPONENTS.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [toolSearch]);

  return (
    <DashboardLayout title="AI Workflow Studio" fullBleed>
      <div className="flex-1 flex flex-col lg:flex-row min-h-[calc(100vh-3rem)] bg-[#080808] overflow-hidden">
        {/* LEFT PANEL: Collapsible Component Palette */}
        {leftPanelOpen ? (
          <aside className="w-full lg:w-64 shrink-0 bg-[#111111] border-b lg:border-b-0 lg:border-r border-[#292929] flex flex-col">
            <div className="px-3.5 py-2.5 border-b border-[#292929] flex items-center justify-between">
              <span className="text-xs font-medium text-[#F5F5F5]">Workflow Components</span>
              <button
                onClick={() => setLeftPanelOpen(false)}
                className="p-1 rounded text-[#999999] hover:text-[#F5F5F5] hover:bg-[#1B1B1B] cursor-pointer"
                aria-label="Collapse components panel"
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-2.5 border-b border-[#292929]">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#666666] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={toolSearch}
                  onChange={(e) => setToolSearch(e.target.value)}
                  placeholder="Search components..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-[#080808] border border-[#292929] text-xs outline-none"
                />
              </div>
            </div>

            <div className="p-2.5 space-y-1.5 overflow-y-auto flex-1">
              {filteredPalette.map((item) => {
                const Icon = item.icon;
                const active = selectedNode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedNode(item.id)}
                    className={`w-full text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1A1A1A] border-[#404040] text-[#F5F5F5]'
                        : 'bg-[#151515] border-[#292929] text-[#CCCCCC] hover:border-[#3A3A3A]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="w-3.5 h-3.5 text-[#999999] shrink-0" />
                      <span className="text-xs font-medium">{item.label}</span>
                    </div>
                    <p className="text-[11px] text-[#777777] mt-1">{item.description}</p>
                  </button>
                );
              })}

              <div className="pt-3 mt-2 border-t border-[#292929] space-y-2 text-[11px] text-[#999999] px-1">
                <p className="font-medium text-[#CCCCCC]">Active Free Router</p>
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span>Primary</span>
                    <span className="text-[#F5F5F5] uppercase">{aiStatus?.activeProvider || 'groq'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Fallback</span>
                    <span className="text-emerald-400">
                      {aiStatus?.fallbackEnabled === false ? 'Off' : 'Enabled'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Model</span>
                    <span className="font-mono text-[#CCCCCC] truncate max-w-[120px]">
                      {aiStatus?.model || 'openai/gpt-oss-20b'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        ) : (
          <div className="bg-[#111111] border-r border-[#292929] p-1.5 flex lg:flex-col items-center">
            <button
              onClick={() => setLeftPanelOpen(true)}
              className="p-1.5 rounded text-[#999999] hover:text-[#F5F5F5] hover:bg-[#1B1B1B] cursor-pointer"
              aria-label="Expand components panel"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* CENTER PANEL: Pure Black Dotted Interactive Node Canvas */}
        <section
          className="flex-1 relative bg-dot-grid min-h-[620px] overflow-hidden select-none"
          onPointerDown={startPan}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          {/* Top-left Mode Bar inside Canvas */}
          <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 bg-[#111111] border border-[#292929] p-1 rounded-md">
            <button
              type="button"
              onClick={() => setActiveMode('solve-issue')}
              className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeMode === 'solve-issue'
                  ? 'bg-[#F5F5F5] text-[#050505]'
                  : 'text-[#999999] hover:text-[#F5F5F5]'
              }`}
            >
              <Wrench className="w-3 h-3" />
              Solve Issue
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('understand-repo')}
              className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeMode === 'understand-repo'
                  ? 'bg-[#F5F5F5] text-[#050505]'
                  : 'text-[#999999] hover:text-[#F5F5F5]'
              }`}
            >
              <FolderGit2 className="w-3 h-3" />
              Understand Repo
            </button>
          </div>

          {/* Transformed Node & Connection Plane */}
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
            className="absolute inset-0 pointer-events-none"
          >
            {/* SVG Connections */}
            <svg className="w-[1600px] h-[900px] overflow-visible pointer-events-none">
              {edges.map((edge) => {
                const fromPos = nodePositions[edge.from];
                const toPos = nodePositions[edge.to];
                const x1 = fromPos.x + fromPos.width;
                const y1 = fromPos.y + 42;
                const x2 = toPos.x;
                const y2 = toPos.y + 42;
                const cx = Math.abs(x2 - x1) * 0.48;
                const isSelectedEdge = selectedNode === edge.from || selectedNode === edge.to;
                return (
                  <path
                    key={edge.id}
                    d={`M ${x1} ${y1} C ${x1 + cx} ${y1}, ${x2 - cx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={isSelectedEdge ? '#888888' : '#333333'}
                    strokeWidth={isSelectedEdge ? 1.6 : 1.2}
                  />
                );
              })}
            </svg>

            {/* NODE 1: Model Router */}
            <div
              onClick={() => setSelectedNode('model')}
              style={{
                left: nodePositions.model.x,
                top: nodePositions.model.y,
                width: nodePositions.model.width,
              }}
              className={`pointer-events-auto absolute rounded-lg bg-[#151515] border transition-colors ${
                selectedNode === 'model' ? 'border-[#666666]' : 'border-[#292929]'
              }`}
            >
              <div
                onPointerDown={(e) => startNodeDrag('model', e)}
                className="px-3 py-2 border-b border-[#292929] flex items-center justify-between cursor-grab active:cursor-grabbing"
              >
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="text-xs font-medium text-[#F5F5F5]">Model Router</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => handlePortClick('model', 'out', e)}
                  title="Connect output"
                  className="w-2.5 h-2.5 rounded-full bg-[#3A3A3A] hover:bg-[#F5F5F5] border border-[#666666] cursor-pointer"
                />
              </div>
              <div className="p-3 space-y-2 text-xs">
                <p className="text-[11px] text-[#999999]">Free-tier failover pipeline</p>
                <div className="p-2 rounded bg-[#0B0B0B] border border-[#292929] font-mono text-[11px] text-[#F5F5F5] truncate">
                  {aiStatus?.model || 'openai/gpt-oss-20b'}
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#777777]">
                  <span>Groq → OpenRouter → Gemini</span>
                  <Link to="/settings" className="text-[#CCCCCC] hover:text-white underline">
                    Status
                  </Link>
                </div>
              </div>
            </div>

            {/* NODE 2: GitHub Issue / Repository Input */}
            <div
              onClick={() => setSelectedNode('input')}
              style={{
                left: nodePositions.input.x,
                top: nodePositions.input.y,
                width: nodePositions.input.width,
              }}
              className={`pointer-events-auto absolute rounded-lg bg-[#151515] border transition-colors ${
                selectedNode === 'input' ? 'border-[#666666]' : 'border-[#292929]'
              }`}
            >
              <div
                onPointerDown={(e) => startNodeDrag('input', e)}
                className="px-3 py-2 border-b border-[#292929] flex items-center justify-between cursor-grab active:cursor-grabbing"
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => handlePortClick('input', 'in', e)}
                    title="Input port"
                    className="w-2.5 h-2.5 rounded-full bg-[#3A3A3A] hover:bg-[#F5F5F5] border border-[#666666] cursor-pointer"
                  />
                  <Github className="w-3.5 h-3.5 text-[#999999]" />
                  <span className="text-xs font-medium text-[#F5F5F5]">
                    {activeMode === 'solve-issue' ? 'Issue Target' : 'Repository Target'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => handlePortClick('input', 'out', e)}
                  title="Output port"
                  className="w-2.5 h-2.5 rounded-full bg-[#3A3A3A] hover:bg-[#F5F5F5] border border-[#666666] cursor-pointer"
                />
              </div>

              <div className="p-3 space-y-2.5">
                {activeMode === 'solve-issue' ? (
                  <>
                    <textarea
                      rows={3}
                      value={issueOrDescInput}
                      onChange={(e) => setIssueOrDescInput(e.target.value)}
                      placeholder="Paste GitHub issue URL or problem description..."
                      className="w-full px-2.5 py-2 rounded bg-[#0B0B0B] border border-[#292929] text-xs text-[#F5F5F5] outline-none resize-none"
                    />
                    <Button
                      size="sm"
                      className="w-full"
                      loading={solvingIssue}
                      onClick={() => void handleSolveIssueSubmit()}
                      icon={<Play className="w-3 h-3" />}
                    >
                      Run Solve Issue
                    </Button>
                  </>
                ) : (
                  <>
                    <input
                      value={understandRepoUrl}
                      onChange={(e) => setUnderstandRepoUrl(e.target.value)}
                      placeholder="https://github.com/owner/repo"
                      className="w-full px-2.5 py-2 rounded bg-[#0B0B0B] border border-[#292929] text-xs text-[#F5F5F5] outline-none"
                    />
                    <Button
                      size="sm"
                      className="w-full"
                      loading={understandingRepo}
                      onClick={() => void handleUnderstandRepositorySubmit()}
                      icon={<Play className="w-3 h-3" />}
                    >
                      Run Understand Repository
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* NODE 3: RAG Code Indexer */}
            <div
              onClick={() => setSelectedNode('rag')}
              style={{
                left: nodePositions.rag.x,
                top: nodePositions.rag.y,
                width: nodePositions.rag.width,
              }}
              className={`pointer-events-auto absolute rounded-lg bg-[#151515] border transition-colors ${
                selectedNode === 'rag' ? 'border-[#666666]' : 'border-[#292929]'
              }`}
            >
              <div
                onPointerDown={(e) => startNodeDrag('rag', e)}
                className="px-3 py-2 border-b border-[#292929] flex items-center justify-between cursor-grab active:cursor-grabbing"
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => handlePortClick('rag', 'in', e)}
                    className="w-2.5 h-2.5 rounded-full bg-[#3A3A3A] hover:bg-[#F5F5F5] border border-[#666666] cursor-pointer"
                  />
                  <Database className="w-3.5 h-3.5 text-[#999999]" />
                  <span className="text-xs font-medium text-[#F5F5F5]">RAG Context</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => handlePortClick('rag', 'out', e)}
                  className="w-2.5 h-2.5 rounded-full bg-[#3A3A3A] hover:bg-[#F5F5F5] border border-[#666666] cursor-pointer"
                />
              </div>

              <div className="p-3 space-y-2 text-xs">
                <input
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="owner/repo"
                  className="w-full px-2.5 py-1.5 rounded bg-[#0B0B0B] border border-[#292929] font-mono text-[11px] outline-none"
                />
                <p className="text-[11px] text-[#999999] truncate">
                  {indexSummary || 'Click Index Repo to ground responses in source files'}
                </p>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" className="flex-1" loading={indexing} onClick={() => void handleIndexRepo()}>
                    Index Repo
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setRightPanelOpen(true);
                      setRightTab('code');
                    }}
                  >
                    Files ({files.length})
                  </Button>
                </div>
              </div>
            </div>

            {/* NODE 4: Execution Output Preview */}
            <div
              onClick={() => setSelectedNode('output')}
              style={{
                left: nodePositions.output.x,
                top: nodePositions.output.y,
                width: nodePositions.output.width,
              }}
              className={`pointer-events-auto absolute rounded-lg bg-[#151515] border transition-colors ${
                selectedNode === 'output' ? 'border-[#666666]' : 'border-[#292929]'
              }`}
            >
              <div
                onPointerDown={(e) => startNodeDrag('output', e)}
                className="px-3 py-2 border-b border-[#292929] flex items-center justify-between cursor-grab active:cursor-grabbing"
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => handlePortClick('output', 'in', e)}
                    className="w-2.5 h-2.5 rounded-full bg-[#3A3A3A] hover:bg-[#F5F5F5] border border-[#666666] cursor-pointer"
                  />
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      solveResult || understandResult ? 'bg-emerald-500' : 'bg-[#666666]'
                    }`}
                  />
                  <span className="text-xs font-medium text-[#F5F5F5]">Execution Result</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRightPanelOpen(true);
                    setRightTab('output');
                  }}
                  className="text-[11px] text-[#999999] hover:text-[#F5F5F5] cursor-pointer"
                >
                  Inspect →
                </button>
              </div>

              <div className="p-3 space-y-2.5 text-xs">
                {activeMode === 'solve-issue' && solveResult?.sections ? (
                  <>
                    <p className="font-medium text-[#F5F5F5] line-clamp-2">
                      {solveResult.repositoryFullName} #{solveResult.issue?.number}: {solveResult.issue?.title}
                    </p>
                    <p className="text-[11px] text-[#999999] line-clamp-3">
                      {solveResult.sections.issueUnderstanding.whatIsTheIssue}
                    </p>
                    <div className="text-[11px] text-[#CCCCCC]">
                      {solveResult.sections.filesToInvestigate.length} verified file(s) ·{' '}
                      {solveResult.sections.implementationPlan.length} steps
                    </div>
                  </>
                ) : activeMode === 'solve-issue' && solveResult?.freeformExplanation ? (
                  <p className="text-[11px] text-[#CCCCCC] line-clamp-5 whitespace-pre-wrap">
                    {solveResult.freeformExplanation}
                  </p>
                ) : activeMode === 'understand-repo' && understandResult ? (
                  <>
                    <p className="font-medium text-[#F5F5F5]">{understandResult.repository.fullName}</p>
                    <p className="text-[11px] text-[#999999] line-clamp-3">
                      {understandResult.aiArchitectureAnalysis.architectureSummary}
                    </p>
                    <div className="text-[11px] text-[#CCCCCC]">
                      {understandResult.contributionSuggestions.length} contribution paths ·{' '}
                      {understandResult.verifiedFacts.openIssuesCount} open issues
                    </div>
                  </>
                ) : (
                  <p className="text-[11px] text-[#777777] py-4">
                    Run the input node to generate structured issue guidance or repository analysis.
                  </p>
                )}

                <div className="pt-2 border-t border-[#292929] flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setRightPanelOpen(true);
                      setRightTab('output');
                    }}
                  >
                    View Full Output
                  </Button>
                  {solveResult?.sections && (
                    <Button size="sm" variant="ghost" onClick={() => void handleSaveImplementationPlan()}>
                      Save Plan
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right-edge Canvas Zoom Controls matching screenshot */}
          <div className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-1 bg-[#111111] border border-[#292929] p-1 rounded-md">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
              className="p-1.5 rounded text-[#CCCCCC] hover:text-[#F5F5F5] hover:bg-[#1B1B1B] cursor-pointer"
              title="Zoom in"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(2))))}
              className="p-1.5 rounded text-[#CCCCCC] hover:text-[#F5F5F5] hover:bg-[#1B1B1B] cursor-pointer"
              title="Zoom out"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(0.95);
                setPan({ x: 16, y: 12 });
              }}
              className="p-1.5 rounded text-[#CCCCCC] hover:text-[#F5F5F5] hover:bg-[#1B1B1B] cursor-pointer"
              title="Fit view"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setNodePositions(DEFAULT_POSITIONS);
                setEdges(DEFAULT_EDGES);
                setPan({ x: 16, y: 12 });
                setZoom(0.95);
              }}
              className="p-1.5 rounded text-[#CCCCCC] hover:text-[#F5F5F5] hover:bg-[#1B1B1B] cursor-pointer"
              title="Reset layout"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Bottom Floating Prompt Bar matching screenshot */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!bottomPrompt.trim()) return;
              const q = bottomPrompt.trim();
              setBottomPrompt('');
              void handleSendPrompt(q);
            }}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-1.5rem)] max-w-xl bg-[#111111] border border-[#292929] rounded-lg p-2 space-y-2"
          >
            <div className="flex items-center gap-2">
              <input
                value={bottomPrompt}
                onChange={(e) => setBottomPrompt(e.target.value)}
                placeholder={`Ask follow-up question about ${repoInput}...`}
                className="flex-1 px-2.5 py-1.5 rounded bg-[#080808] border border-[#292929] text-xs text-[#F5F5F5] outline-none"
              />
              <Button size="sm" type="submit" loading={aiLoading} icon={<Send className="w-3 h-3" />}>
                Run
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#999999]">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleExplainCode()}
                  className="px-2 py-0.5 rounded bg-[#151515] border border-[#292929] hover:text-[#F5F5F5] cursor-pointer"
                >
                  Explain File
                </button>
                <button
                  type="button"
                  onClick={() => void handleSuggestSolution()}
                  className="px-2 py-0.5 rounded bg-[#151515] border border-[#292929] hover:text-[#F5F5F5] cursor-pointer"
                >
                  Suggest Patch
                </button>
                <button
                  type="button"
                  onClick={() => void handleGenerateTests()}
                  className="px-2 py-0.5 rounded bg-[#151515] border border-[#292929] hover:text-[#F5F5F5] cursor-pointer"
                >
                  Draft Tests
                </button>
                <button
                  type="button"
                  onClick={() => void handleGeneratePr()}
                  className="px-2 py-0.5 rounded bg-[#151515] border border-[#292929] hover:text-[#F5F5F5] cursor-pointer"
                >
                  PR Draft
                </button>
              </div>
              <span className="font-mono text-[10px] text-[#777777]">{Math.round(zoom * 100)}%</span>
            </div>
          </form>
        </section>

        {/* RIGHT PANEL: Collapsible Output / Code / Logs Inspector */}
        {rightPanelOpen ? (
          <aside className="w-full lg:w-[420px] xl:w-[460px] shrink-0 bg-[#111111] border-t lg:border-t-0 lg:border-l border-[#292929] flex flex-col max-h-[calc(100vh-3rem)]">
            <div className="px-3.5 py-2 border-b border-[#292929] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {(['output', 'code', 'logs'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setRightTab(tab)}
                    className={`px-2.5 py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer ${
                      rightTab === tab
                        ? 'bg-[#1D1D1D] text-[#F5F5F5] border border-[#323232]'
                        : 'text-[#999999] hover:text-[#F5F5F5]'
                    }`}
                  >
                    {tab === 'code' ? 'Code & Files' : tab}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setRightPanelOpen(false)}
                className="p-1 rounded text-[#999999] hover:text-[#F5F5F5] hover:bg-[#1B1B1B] cursor-pointer"
                aria-label="Collapse inspector panel"
              >
                <PanelRightClose className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
              {rightTab === 'output' && (
                <>
                  {activeMode === 'solve-issue' && solveResult?.sections && (
                    <div className="space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#292929]">
                        <span className="font-medium text-[#F5F5F5]">
                          {solveResult.repositoryFullName} #{solveResult.issue?.number}
                        </span>
                        <div className="flex gap-1.5">
                          <Button size="sm" variant="secondary" onClick={() => void handleSaveImplementationPlan()} icon={<Bookmark className="w-3 h-3" />}>
                            Save
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => navigate(`/testing-lab?repo=${encodeURIComponent(solveResult.repositoryFullName || repoInput)}`)}
                          >
                            Testing Lab
                          </Button>
                        </div>
                      </div>

                      <div className="p-3 rounded-md bg-[#151515] border border-[#292929] space-y-1.5">
                        <p className="font-medium text-[#F5F5F5]">A. Issue Understanding</p>
                        <p className="text-[#CCCCCC]">{solveResult.sections.issueUnderstanding.whatIsTheIssue}</p>
                        <p className="text-[#999999]">Why: {solveResult.sections.issueUnderstanding.whyItOccurs}</p>
                        <p className="text-emerald-400">Expected: {solveResult.sections.issueUnderstanding.expectedBehavior}</p>
                      </div>

                      <div className="p-3 rounded-md bg-[#151515] border border-[#292929] space-y-1.5">
                        <p className="font-medium text-[#F5F5F5]">B. Required Knowledge</p>
                        <div className="flex flex-wrap gap-1">
                          {solveResult.sections.requiredKnowledge.map((k) => (
                            <span key={k} className="px-2 py-0.5 rounded bg-[#0B0B0B] border border-[#292929] text-[11px] text-[#CCCCCC]">
                              {k}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="p-3 rounded-md bg-[#151515] border border-[#292929] space-y-1.5">
                        <p className="font-medium text-[#F5F5F5]">C. Files to Investigate</p>
                        {solveResult.sections.filesToInvestigate.map((f) => (
                          <button
                            key={f.path}
                            onClick={() => {
                              setRightTab('code');
                              void handleSelectFile(f.path);
                            }}
                            className="w-full text-left p-2 rounded bg-[#0B0B0B] border border-[#292929] hover:border-[#444444] cursor-pointer"
                          >
                            <p className="font-mono text-[11px] text-[#F5F5F5] flex items-center gap-1">
                              <FileCode2 className="w-3 h-3 text-[#999999]" /> {f.path}
                            </p>
                            <p className="text-[11px] text-[#999999] mt-0.5">{f.purpose}</p>
                          </button>
                        ))}
                      </div>

                      <div className="p-3 rounded-md bg-[#151515] border border-[#292929] space-y-1.5">
                        <p className="font-medium text-[#F5F5F5]">D. Implementation Plan</p>
                        <ol className="list-decimal list-inside space-y-1 text-[#CCCCCC]">
                          {solveResult.sections.implementationPlan.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      </div>

                      <div className="p-3 rounded-md bg-[#151515] border border-[#292929] space-y-1.5">
                        <p className="font-medium text-[#F5F5F5]">E. Code Guidance</p>
                        <p className="text-[#CCCCCC]">{solveResult.sections.codeGuidance.approach}</p>
                        {solveResult.sections.codeGuidance.suggestedSnippet && (
                          <pre className="p-2 rounded bg-[#050505] border border-[#292929] font-mono text-[11px] overflow-x-auto text-[#F5F5F5]">
                            {solveResult.sections.codeGuidance.suggestedSnippet}
                          </pre>
                        )}
                      </div>

                      <div className="p-3 rounded-md bg-[#151515] border border-[#292929] space-y-1.5">
                        <p className="font-medium text-[#F5F5F5]">F. Testing Instructions</p>
                        {solveResult.sections.testingInstructions.verifiedCommands.map((cmd, i) => (
                          <div key={i} className="p-1.5 rounded bg-[#0B0B0B] border border-[#292929] font-mono text-[11px]">
                            {cmd.command} <span className="text-[#777777]">({cmd.verifiedInFile})</span>
                          </div>
                        ))}
                        <p className="text-[#999999]">{solveResult.sections.testingInstructions.guidance}</p>
                      </div>

                      <div className="p-3 rounded-md bg-[#151515] border border-[#292929] space-y-1.5">
                        <p className="font-medium text-[#F5F5F5]">G. Pull Request Preparation</p>
                        <p className="text-[#CCCCCC]">{solveResult.sections.pullRequestPreparation.title}</p>
                        <ul className="space-y-1 text-[#999999]">
                          {solveResult.sections.pullRequestPreparation.checklist.map((c, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{c}</span>
                            </li>
                          ))}
                        </ul>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            const prep = solveResult.sections!.pullRequestPreparation;
                            setPrDraft({ title: prep.title, body: prep.description, checklist: prep.checklist });
                            setPrModalOpen(true);
                          }}
                        >
                          Open PR Draft
                        </Button>
                      </div>
                    </div>
                  )}

                  {activeMode === 'understand-repo' && understandResult && (
                    <div className="space-y-3 text-xs">
                      <div className="p-3 rounded-md bg-[#151515] border border-[#292929] space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-emerald-400">Verified Facts</span>
                          <a href={understandResult.repository.htmlUrl} target="_blank" rel="noreferrer" className="text-[#999999] hover:text-[#F5F5F5]">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                        <p className="text-[#CCCCCC]">{understandResult.verifiedFacts.overview}</p>
                        <div className="flex flex-wrap gap-1">
                          {understandResult.verifiedFacts.topLevelFolders.slice(0, 8).map((f) => (
                            <span key={f} className="px-1.5 py-0.5 rounded bg-[#0B0B0B] border border-[#292929] font-mono text-[10px]">
                              {f}/
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="p-3 rounded-md bg-[#151515] border border-[#292929] space-y-1.5">
                        <span className="font-medium text-[#F5F5F5]">Architecture Summary</span>
                        <p className="text-[#CCCCCC]">{understandResult.aiArchitectureAnalysis.architectureSummary}</p>
                        <p className="text-[#999999]">Testing: {understandResult.aiArchitectureAnalysis.testingWorkflow}</p>
                      </div>

                      <div className="space-y-2">
                        <p className="font-medium text-[#F5F5F5]">What Can I Contribute?</p>
                        {understandResult.contributionSuggestions.map((s, i) => (
                          <div key={i} className="p-2.5 rounded-md bg-[#151515] border border-[#292929] space-y-1">
                            <div className="flex justify-between text-[10px] text-[#999999]">
                              <span>{s.origin}</span>
                              <span className="uppercase">{s.difficulty}</span>
                            </div>
                            <p className="font-medium text-[#F5F5F5]">{s.title}</p>
                            <p className="text-[11px] text-[#999999]">{s.reason}</p>
                            {s.issueUrl && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setActiveMode('solve-issue');
                                  setIssueOrDescInput(s.issueUrl!);
                                  void handleSolveIssueSubmit(s.issueUrl!);
                                }}
                              >
                                Solve Issue
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Follow-up Conversation */}
                  <div className="pt-2 border-t border-[#292929]">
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
                </>
              )}

              {rightTab === 'code' && (
                <div className="space-y-3">
                  <FileExplorer
                    repositoryFullName={repoInput}
                    files={files}
                    selectedPath={selectedPath}
                    onSelectFile={(p) => void handleSelectFile(p)}
                    onIndexRepository={() => void handleIndexRepo()}
                    indexing={indexing}
                    indexSummary={indexSummary}
                  />
                  <CodeEditor
                    filePath={selectedPath}
                    originalCode={originalCode}
                    suggestedCode={suggestedCode}
                    approvedCode={approvedCode}
                    onChangeOriginal={setOriginalCode}
                    onApproveSuggestion={() => {
                      setApprovedCode(suggestedCode);
                      toast.success('Changes approved');
                    }}
                  />
                  <ImplementationPlan steps={planSteps} />
                </div>
              )}

              {rightTab === 'logs' && (
                <div className="space-y-1.5 font-mono text-[11px]">
                  {execLogs.map((log, i) => (
                    <div key={i} className="p-2 rounded bg-[#151515] border border-[#292929] flex items-start gap-2">
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                          log.status === 'ok'
                            ? 'bg-emerald-500'
                            : log.status === 'err'
                              ? 'bg-red-500'
                              : 'bg-[#777777]'
                        }`}
                      />
                      <div>
                        <span className="text-[#666666] mr-2">[{log.time}]</span>
                        <span className="text-[#CCCCCC]">{log.message}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        ) : (
          <div className="bg-[#111111] border-l border-[#292929] p-1.5 flex lg:flex-col items-center">
            <button
              onClick={() => setRightPanelOpen(true)}
              className="p-1.5 rounded text-[#999999] hover:text-[#F5F5F5] hover:bg-[#1B1B1B] cursor-pointer"
              aria-label="Expand inspector panel"
            >
              <PanelRightOpen className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Explicit PR Confirmation Modal */}
      <Modal
        open={prModalOpen}
        onClose={() => setPrModalOpen(false)}
        title="Confirm Pull Request Draft"
        subtitle="OpenSource Compass never auto-commits. Review, copy, and submit your PR manually."
        maxWidth="max-w-2xl"
      >
        {prDraft && (
          <div className="space-y-4">
            <div className="p-3 rounded bg-[#151515] border border-[#292929] text-xs flex items-center gap-2 text-[#CCCCCC]">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              Verify local tests and git diff before opening a pull request on GitHub.
            </div>
            <div>
              <label className="text-xs font-medium text-[#999999]">PR Title</label>
              <input
                value={prDraft.title}
                onChange={(e) => setPrDraft({ ...prDraft, title: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded bg-[#080808] border border-[#292929] text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#999999]">PR Description</label>
              <textarea
                rows={8}
                value={prDraft.body}
                onChange={(e) => setPrDraft({ ...prDraft, body: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded bg-[#080808] border border-[#292929] text-xs code-font"
              />
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              <Button
                variant="secondary"
                onClick={async () => {
                  await navigator.clipboard.writeText(`${prDraft.title}\n\n${prDraft.body}`);
                  toast.success('Copied PR draft');
                }}
              >
                Copy Text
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
                    toast.success('Logged to Contribution Tracker');
                  } catch {
                    // ignore
                  }
                  window.open(`https://github.com/${repoInput}/compare`, '_blank', 'noopener,noreferrer');
                  setPrModalOpen(false);
                }}
                icon={<GitPullRequest className="w-3.5 h-3.5" />}
              >
                Log &amp; Open GitHub Compare <ExternalLink className="w-3 h-3" />
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
