import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Code2,
  ExternalLink,
  FileCode2,
  FolderTree,
  GitFork,
  GitPullRequest,
  History,
  Play,
  RefreshCw,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';
import { Loader } from '../components/common/Loader';
import { ErrorState } from '../components/common/ErrorState';
import { ReadinessPanel, getReadinessBadgeClasses } from '../components/common/ReadinessPanel';
import { useAuth } from '../hooks/useAuth';
import { useUserContext } from '../context/UserContext';
import { aiService } from '../services/aiService';
import { contributionService } from '../services/contributionService';
import { githubService } from '../services/githubService';
import { extractErrorMessage } from '../services/api';
import { RepositoryIndexStatus } from '../types/ai';
import { GitHubIssueSummary, HistoricalIssueEvidence } from '../types/issue';
import { GitHubRepositorySummary } from '../types/repository';
import { formatCompactNumber, formatRelativeDate } from '../utils/formatters';

function parseRepoId(rawId?: string): { owner: string; repo: string } {
  const decoded = decodeURIComponent(rawId || 'expressjs__express');
  if (decoded.includes('__')) {
    const [owner, repo] = decoded.split('__');
    return { owner: owner || 'expressjs', repo: repo || 'express' };
  }
  if (decoded.includes('/')) {
    const [owner, repo] = decoded.split('/');
    return { owner: owner || 'expressjs', repo: repo || 'express' };
  }
  return { owner: 'expressjs', repo: 'express' };
}

export function RepositoryDetailsPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { savedRepositories, refreshContributions } = useUserContext();

  const passedRepo = (location.state as { repo?: GitHubRepositorySummary } | null)?.repo;
  const { owner, repo } = parseRepoId(id);
  const fullName = `${owner}/${repo}`;

  const [repoData, setRepoData] = useState<GitHubRepositorySummary | null>(passedRepo || null);
  const [readme, setReadme] = useState('');
  const [contributors, setContributors] = useState<
    Array<{ login: string; avatarUrl: string; contributions: number; htmlUrl: string }>
  >([]);
  const [recentPrs, setRecentPrs] = useState<
    Array<{ id: number; number: number; title: string; state: string; mergedAt: string | null; htmlUrl: string; user: string }>
  >([]);
  const [issues, setIssues] = useState<GitHubIssueSummary[]>([]);
  const [treeFiles, setTreeFiles] = useState<Array<{ path: string; type: string; size?: number }>>([]);
  const [history, setHistory] = useState<HistoricalIssueEvidence | null>(null);
  const [ragStatus, setRagStatus] = useState<RepositoryIndexStatus | null>(null);

  const [issueTab, setIssueTab] = useState<'good-first' | 'all'>('good-first');
  const [loading, setLoading] = useState(true);
  const [indexing, setIndexing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [detailsRes, issuesRes, treeRes, histRes] = await Promise.allSettled([
        githubService.getRepositoryDetails(owner, repo),
        githubService.getRepositoryIssues(owner, repo, { state: 'open', perPage: 20 }),
        githubService.getRepositoryTree(owner, repo),
        githubService.getHistoricalIntelligence(owner, repo),
      ]);

      if (detailsRes.status === 'fulfilled') {
        setRepoData(detailsRes.value.repository);
        setReadme(detailsRes.value.readme);
        setContributors(detailsRes.value.contributors || []);
        setRecentPrs(detailsRes.value.recentPullRequests || []);
      } else if (!passedRepo) {
        throw detailsRes.reason;
      }

      if (issuesRes.status === 'fulfilled') {
        setIssues(issuesRes.value);
      }
      if (treeRes.status === 'fulfilled') {
        setTreeFiles(treeRes.value.files);
      }
      if (histRes.status === 'fulfilled') {
        setHistory(histRes.value);
      }
    } catch (err) {
      setError(extractErrorMessage(err, `Failed to load repository ${fullName}`));
    } finally {
      setLoading(false);
    }
  }, [owner, repo, fullName, passedRepo]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleRunRagAnalysis = async () => {
    setIndexing(true);
    try {
      const status = await aiService.indexRepository({ owner, repo, maxFiles: 24 });
      setRagStatus(status);
      toast.success(`Indexed ${status.indexedFiles} files (${status.totalChunks} chunks)`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to index repository'));
    } finally {
      setIndexing(false);
    }
  };

  const handleSave = async () => {
    if (!user) {
      toast.error('Sign in to bookmark repositories.');
      navigate('/login');
      return;
    }
    if (!repoData) return;
    try {
      await contributionService.saveRepository({
        repositoryId: repoData.id,
        fullName: repoData.fullName,
        description: repoData.description || '',
        language: repoData.language,
        stars: repoData.stargazersCount,
        repositoryUrl: repoData.htmlUrl,
      });
      await refreshContributions();
      toast.success(`Saved ${repoData.fullName}`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const goodFirstIssues = issues.filter((iss) =>
    iss.labels.some((l) => /good first issue|beginner|help wanted/i.test(l))
  );
  const displayedIssues = issueTab === 'good-first' ? goodFirstIssues : issues;
  const isSaved = savedRepositories.some(
    (s) => s.fullName.toLowerCase() === fullName.toLowerCase()
  );

  const languageEntries = Object.entries(repoData?.languages || {});
  const totalLangBytes = languageEntries.reduce((s, [, b]) => s + b, 0) || 1;
  const details = repoData?.recommendationDetails;

  return (
    <DashboardLayout
      title={fullName}
      subtitle="Repository intelligence, README, file structure, good first issues, and AI readiness."
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Link to="/repositories">
            <Button variant="ghost" size="sm" icon={<ArrowLeft className="w-3.5 h-3.5" />}>
              Back to Repositories
            </Button>
          </Link>
        </div>

        {loading && !repoData && <Loader label={`Loading ${fullName} from GitHub...`} />}
        {error && !repoData && <ErrorState message={error} onRetry={loadDetails} />}

        {repoData && (
          <>
            <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                <div className="space-y-3 min-w-0">
                  <div className="flex items-center gap-3">
                    <img
                      src={repoData.owner.avatarUrl || 'https://avatars.githubusercontent.com/u/583231?v=4'}
                      alt={repoData.owner.login}
                      className="w-10 h-10 rounded-lg border border-[#292929]"
                    />
                    <div className="min-w-0">
                      <h1 className="text-lg font-medium text-[#F5F5F5] truncate">{repoData.fullName}</h1>
                      <p className="text-xs text-[#999999]">
                        Default branch: <code className="text-[#CCCCCC]">{repoData.defaultBranch}</code> · License:{' '}
                        {repoData.license || 'Open Source'} · Updated {formatRelativeDate(repoData.updatedAt)}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-[#CCCCCC] max-w-3xl leading-relaxed">
                    {repoData.description || 'No description provided by maintainer.'}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {typeof repoData.matchScore === 'number' && (
                      <span className="px-2.5 py-0.5 rounded-md text-xs font-mono bg-[#F5F5F5] text-[#050505]">
                        {repoData.matchScore <= 1
                          ? Math.round(repoData.matchScore * 100)
                          : Math.round(repoData.matchScore)}
                        % Profile Match
                      </span>
                    )}
                    {details && (
                      <>
                        <span className="px-2.5 py-0.5 rounded-md text-xs capitalize bg-[#151515] border border-[#292929] text-[#CCCCCC]">
                          {details.estimatedComplexity} complexity
                        </span>
                        {details.readiness && (
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-xs font-medium border ${getReadinessBadgeClasses(
                              details.readiness.status
                            )}`}
                          >
                            {details.readiness.status} ({details.readiness.readinessScore}/100)
                          </span>
                        )}
                      </>
                    )}
                    {repoData.topics.slice(0, 6).map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded-md text-xs bg-[#151515] border border-[#292929] text-[#999999]"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <Button
                    size="sm"
                    icon={<Play className="w-3.5 h-3.5" />}
                    onClick={() => {
                      const targetIssue = goodFirstIssues[0] || issues[0];
                      if (targetIssue) {
                        navigate(`/issues/${encodeURIComponent(`${owner}__${repo}__${targetIssue.number}`)}`, {
                          state: { issue: targetIssue },
                        });
                      } else {
                        navigate(`/ai-assistant?repo=${encodeURIComponent(fullName)}`);
                      }
                    }}
                  >
                    Start Contributing
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={handleSave}
                    icon={<Bookmark className="w-3.5 h-3.5" />}
                  >
                    {isSaved ? 'Saved' : 'Save Repo'}
                  </Button>
                  <a href={repoData.htmlUrl} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="secondary" icon={<ExternalLink className="w-3.5 h-3.5" />}>
                      GitHub
                    </Button>
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#292929]">
                <div className="p-3 rounded-lg bg-[#151515] border border-[#292929] text-center">
                  <p className="text-base font-mono font-medium text-[#F5F5F5] flex items-center justify-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-[#999999]" />
                    {formatCompactNumber(repoData.stargazersCount)}
                  </p>
                  <p className="text-[11px] text-[#999999]">Stars</p>
                </div>
                <div className="p-3 rounded-lg bg-[#151515] border border-[#292929] text-center">
                  <p className="text-base font-mono font-medium text-[#F5F5F5] flex items-center justify-center gap-1.5">
                    <GitFork className="w-3.5 h-3.5 text-[#999999]" />
                    {formatCompactNumber(repoData.forksCount)}
                  </p>
                  <p className="text-[11px] text-[#999999]">Forks</p>
                </div>
                <div className="p-3 rounded-lg bg-[#151515] border border-[#292929] text-center">
                  <p className="text-base font-mono font-medium text-[#F5F5F5]">
                    {repoData.openIssuesCount.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-[#999999]">Open Issues</p>
                </div>
                <div className="p-3 rounded-lg bg-[#151515] border border-[#292929] text-center">
                  <p className="text-base font-mono font-medium text-emerald-400">
                    {goodFirstIssues.length}
                  </p>
                  <p className="text-[11px] text-[#999999]">Beginner-Friendly Open</p>
                </div>
              </div>
            </div>

            {details && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-6 rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
                  <h2 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#999999]" />
                    Why This Repository Matches You
                  </h2>
                  <p className="text-xs text-[#CCCCCC] leading-relaxed">{details.explanation}</p>
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {details.matchingSkills.map((s) => (
                      <span
                        key={s}
                        className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[11px]"
                      >
                        ✓ {s}
                      </span>
                    ))}
                    {details.missingSkills.map((s) => (
                      <span
                        key={s}
                        className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px]"
                      >
                        + Missing: {s}
                      </span>
                    ))}
                  </div>
                  <ul className="list-disc list-inside text-xs text-[#999999] space-y-1">
                    {details.supportingEvidence.map((ev, idx) => (
                      <li key={idx}>{ev}</li>
                    ))}
                  </ul>
                </div>

                {details.readiness && (
                  <div className="lg:col-span-6">
                    <ReadinessPanel readiness={details.readiness} />
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
                <h2 className="text-xs font-medium text-[#F5F5F5]">Languages &amp; Technologies</h2>
                {languageEntries.length > 0 ? (
                  <div className="space-y-2.5">
                    {languageEntries.slice(0, 6).map(([lang, bytes]) => {
                      const pct = Math.max(1, Math.round((bytes / totalLangBytes) * 100));
                      return (
                        <div key={lang} className="space-y-1 text-xs">
                          <div className="flex justify-between text-[#CCCCCC]">
                            <span>{lang}</span>
                            <span className="font-mono">{pct}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[#1C1C1C] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#CCCCCC]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[#999999]">
                    Primary language: {repoData.language || 'Unknown'}
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
                <h2 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#999999]" />
                  Top Contributors
                </h2>
                {contributors.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {contributors.map((c) => (
                      <a
                        key={c.login}
                        href={c.htmlUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#151515] border border-[#292929] text-xs text-[#F5F5F5] hover:border-[#4A4A4A] transition"
                      >
                        {c.avatarUrl && (
                          <img src={c.avatarUrl} alt={c.login} className="w-4 h-4 rounded-full" />
                        )}
                        <span className="font-medium">@{c.login}</span>
                        <span className="text-[11px] font-mono text-[#737373]">{c.contributions}</span>
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#737373]">
                    Contributor metadata unavailable (rate limit or empty repo).
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-[#999999]" />
                    AI Repository Analysis
                  </h2>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={indexing}
                    onClick={handleRunRagAnalysis}
                    icon={<RefreshCw className="w-3.5 h-3.5" />}
                  >
                    Index RAG
                  </Button>
                </div>
                {ragStatus ? (
                  <div className="text-xs space-y-2 bg-[#151515] border border-[#292929] p-3 rounded-lg">
                    <p className="font-medium text-[#F5F5F5]">
                      Indexed {ragStatus.indexedFiles}/{ragStatus.totalFilesScanned} files ({ragStatus.totalChunks} chunks)
                    </p>
                    <p className="text-[#999999]">
                      Context tokens: ~{ragStatus.totalContextTokens || 0} · Excluded {ragStatus.skippedFiles} non-source files
                    </p>
                    <Button
                      size="sm"
                      className="mt-1"
                      onClick={() => navigate(`/ai-assistant?repo=${encodeURIComponent(fullName)}`)}
                    >
                      Open in AI Workflow
                    </Button>
                  </div>
                ) : (
                  <p className="text-xs text-[#999999]">
                    Run selective RAG indexing to inspect source modules, symbol metadata, and jump directly into the AI Workflow.
                  </p>
                )}
              </div>
            </div>

            <section className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#292929]">
                <h2 className="text-sm font-medium text-[#F5F5F5]">Repository Issues</h2>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setIssueTab('good-first')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition cursor-pointer ${
                      issueTab === 'good-first'
                        ? 'bg-[#F5F5F5] text-[#050505] border-[#F5F5F5]'
                        : 'bg-[#151515] border-[#292929] text-[#999999] hover:text-[#F5F5F5]'
                    }`}
                  >
                    Good First / Help Wanted ({goodFirstIssues.length})
                  </button>
                  <button
                    onClick={() => setIssueTab('all')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition cursor-pointer ${
                      issueTab === 'all'
                        ? 'bg-[#F5F5F5] text-[#050505] border-[#F5F5F5]'
                        : 'bg-[#151515] border-[#292929] text-[#999999] hover:text-[#F5F5F5]'
                    }`}
                  >
                    All Open Issues ({issues.length})
                  </button>
                </div>
              </div>

              {displayedIssues.length === 0 ? (
                <p className="text-xs text-[#999999]">
                  No issues found in this filter. Switch tabs or browse via Find Issues.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {displayedIssues.slice(0, 8).map((iss) => (
                    <div
                      key={iss.id}
                      onClick={() =>
                        navigate(`/issues/${encodeURIComponent(`${owner}__${repo}__${iss.number}`)}`, {
                          state: { issue: iss },
                        })
                      }
                      className="p-3.5 rounded-lg bg-[#151515] border border-[#292929] hover:border-[#4A4A4A] cursor-pointer transition space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-medium text-[#F5F5F5] leading-snug">
                          #{iss.number} · {iss.title}
                        </p>
                        {iss.match && (
                          <span className="shrink-0 px-2 py-0.5 rounded text-[11px] font-mono bg-[#0B0B0B] border border-[#292929] text-[#CCCCCC]">
                            {iss.match.overallScore}%
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {iss.labels.slice(0, 3).map((l) => (
                          <span
                            key={l}
                            className="px-2 py-0.5 rounded text-[10px] bg-[#0B0B0B] border border-[#292929] text-[#999999]"
                          >
                            {l}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
                <h2 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
                  <FolderTree className="w-4 h-4 text-[#999999]" />
                  Repository Structure ({treeFiles.length} safe files)
                </h2>
                <div className="max-h-72 overflow-y-auto bg-[#080808] border border-[#292929] rounded-lg p-2.5 space-y-1">
                  {treeFiles.length > 0 ? (
                    treeFiles.slice(0, 60).map((f) => (
                      <button
                        key={f.path}
                        onClick={() => navigate(`/ai-assistant?repo=${encodeURIComponent(fullName)}`)}
                        className="w-full text-left flex items-center gap-2 px-2 py-1 rounded hover:bg-[#151515] text-xs font-mono text-[#CCCCCC] hover:text-[#F5F5F5] cursor-pointer"
                      >
                        <FileCode2 className="w-3.5 h-3.5 text-[#737373] shrink-0" />
                        <span className="truncate">{f.path}</span>
                      </button>
                    ))
                  ) : (
                    <p className="text-xs text-[#737373]">File tree unavailable.</p>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
                <h2 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
                  <History className="w-4 h-4 text-[#999999]" />
                  Historical Issue &amp; PR Patterns
                </h2>
                {history?.evidenceAvailable ? (
                  <div className="space-y-2.5 text-xs">
                    <ul className="list-disc list-inside space-y-1 text-[#CCCCCC]">
                      {history.resolutionPatterns.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                    {recentPrs.slice(0, 3).map((pr) => (
                      <a
                        key={pr.id}
                        href={pr.htmlUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block p-2.5 rounded-lg bg-[#151515] border border-[#292929] hover:border-[#4A4A4A]"
                      >
                        <span className="font-medium text-[#F5F5F5] flex items-center gap-1.5">
                          <GitPullRequest className="w-3.5 h-3.5 text-emerald-400" />
                          PR #{pr.number}: {pr.title}
                        </span>
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#737373]">
                    {history?.missingEvidence.join(' ') || 'Historical issue/PR evidence unavailable.'}
                  </p>
                )}
              </div>
            </div>

            <section className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
              <h2 className="text-sm font-medium text-[#F5F5F5]">README</h2>
              <div className="bg-[#080808] border border-[#292929] rounded-lg p-4 max-h-[440px] overflow-y-auto">
                {readme ? (
                  <pre className="whitespace-pre-wrap text-xs text-[#CCCCCC] leading-relaxed font-mono">
                    {readme}
                  </pre>
                ) : (
                  <p className="text-xs text-[#737373]">No README found for this repository.</p>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
