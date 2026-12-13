import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Code2,
  ExternalLink,
  FileCode2,
  History,
  MessageSquare,
  Play,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';
import { Loader } from '../components/common/Loader';
import { ErrorState } from '../components/common/ErrorState';
import { ReadinessPanel } from '../components/common/ReadinessPanel';
import { MatchScore } from '../components/issues/MatchScore';
import { useAuth } from '../hooks/useAuth';
import { useUserContext } from '../context/UserContext';
import { aiService } from '../services/aiService';
import { contributionService } from '../services/contributionService';
import { githubService } from '../services/githubService';
import { extractErrorMessage } from '../services/api';
import { AIContributionGuide } from '../types/ai';
import {
  DeveloperReadinessAssessment,
  GitHubIssueSummary,
  HistoricalIssueEvidence,
} from '../types/issue';
import { formatRelativeDate } from '../utils/formatters';

function parseIssueRouteParam(rawParam?: string): { owner: string; repo: string; issueNumber: number } {
  const decoded = decodeURIComponent(rawParam || 'expressjs__express__5920');
  const parts = decoded.split('__');
  if (parts.length >= 3) {
    return {
      owner: parts[0] || 'expressjs',
      repo: parts[1] || 'express',
      issueNumber: Number(parts[2]) || 5920,
    };
  }
  return { owner: 'expressjs', repo: 'express', issueNumber: 5920 };
}

export function IssueDetailsPage() {
  const { id, issueId } = useParams();
  const routeParam = id || issueId;
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { savedIssues, refreshContributions } = useUserContext();

  const passedIssue = (location.state as { issue?: GitHubIssueSummary } | null)?.issue;
  const parsed = parseIssueRouteParam(routeParam);

  const [owner, setOwner] = useState(
    passedIssue?.repositoryFullName.split('/')[0] || parsed.owner
  );
  const [repo, setRepo] = useState(
    passedIssue?.repositoryFullName.split('/')[1] || parsed.repo
  );
  const [issueNumber, setIssueNumber] = useState<number>(passedIssue?.number || parsed.issueNumber);

  const [issueMeta, setIssueMeta] = useState<GitHubIssueSummary | null>(passedIssue || null);
  const [comments, setComments] = useState<
    Array<{ id: number; author: string; avatarUrl: string; body: string; createdAt: string }>
  >([]);
  const [guide, setGuide] = useState<AIContributionGuide | null>(null);
  const [readiness, setReadiness] = useState<DeveloperReadinessAssessment | null>(
    passedIssue?.match?.readiness || null
  );
  const [historicalEvidence, setHistoricalEvidence] = useState<HistoricalIssueEvidence | null>(null);
  const [retrievalNote, setRetrievalNote] = useState('');

  const [loading, setLoading] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(
    async (targetOwner = owner, targetRepo = repo, targetNum = issueNumber) => {
      setLoading(true);
      setError(null);
      try {
        const [detailRes, aiRes] = await Promise.allSettled([
          githubService.getIssueDetails(targetOwner, targetRepo, targetNum),
          aiService.analyzeIssue({
            owner: targetOwner,
            repo: targetRepo,
            issueNumber: targetNum,
            title: passedIssue?.title,
            body: passedIssue?.body,
            labels: passedIssue?.labels,
          }),
        ]);

        if (detailRes.status === 'fulfilled') {
          setIssueMeta(detailRes.value.issue);
          setComments(detailRes.value.comments || []);
          if (detailRes.value.historicalEvidence) {
            setHistoricalEvidence(detailRes.value.historicalEvidence);
          }
          if (detailRes.value.issue.match?.readiness) {
            setReadiness(detailRes.value.issue.match.readiness);
          }
        }

        if (aiRes.status === 'fulfilled') {
          setGuide(aiRes.value.guide);
          if (!detailRes || detailRes.status !== 'fulfilled') {
            setIssueMeta(aiRes.value.issue);
          }
          if (aiRes.value.readiness) {
            setReadiness(aiRes.value.readiness);
          }
          if (aiRes.value.guide.historicalEvidence) {
            setHistoricalEvidence(aiRes.value.guide.historicalEvidence);
          }
          setRetrievalNote(`${aiRes.value.retrievalMode.toUpperCase()} retrieval: ${aiRes.value.retrievalNote}`);
        } else if (detailRes.status === 'rejected') {
          throw aiRes.reason;
        }
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load issue intelligence'));
      } finally {
        setLoading(false);
      }
    },
    [owner, repo, issueNumber, passedIssue]
  );

  useEffect(() => {
    const next = parseIssueRouteParam(routeParam);
    const nextOwner = passedIssue?.repositoryFullName.split('/')[0] || next.owner;
    const nextRepo = passedIssue?.repositoryFullName.split('/')[1] || next.repo;
    const nextNum = passedIssue?.number || next.issueNumber;
    setOwner(nextOwner);
    setRepo(nextRepo);
    setIssueNumber(nextNum);
    loadAll(nextOwner, nextRepo, nextNum);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeParam]);

  const handleIndexAndRefresh = async () => {
    setIndexing(true);
    try {
      const status = await aiService.indexRepository({ owner, repo, maxFiles: 24 });
      toast.success(`Indexed ${status.indexedFiles} files (${status.totalChunks} chunks). Refreshing guide...`);
      await loadAll(owner, repo, issueNumber);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to index repository'));
    } finally {
      setIndexing(false);
    }
  };

  const handleStartContributing = async () => {
    if (!user) {
      navigate(`/ai-assistant?repo=${encodeURIComponent(`${owner}/${repo}`)}&issue=${issueNumber}`, {
        state: { issue: issueMeta },
      });
      return;
    }
    try {
      if (issueMeta) {
        await contributionService.createContribution({
          repositoryName: `${owner}/${repo}`,
          issueNumber,
          issueTitle: issueMeta.title,
          issueUrl: issueMeta.htmlUrl,
          status: 'In Progress',
          notes: 'Started from Issue Details workspace',
        });
        await refreshContributions();
        toast.success('Logged as In Progress in My Contributions!');
      }
    } catch {
      // continue to AI workspace
    }
    navigate(`/ai-assistant?repo=${encodeURIComponent(`${owner}/${repo}`)}&issue=${issueNumber}`, {
      state: { issue: issueMeta },
    });
  };

  const match = issueMeta?.match;
  const isSaved = savedIssues.some((s) => s.issueUrl === issueMeta?.htmlUrl);
  const factorRows = match
    ? [
        {
          label: `Skill Compatibility (${Math.round((match.weights?.skillCompatibility ?? 0.35) * 100)}%)`,
          value: match.components.skillCompatibility,
        },
        {
          label: `Complexity Suitability (${Math.round((match.weights?.complexitySuitability ?? 0.25) * 100)}%)`,
          value: match.components.complexitySuitability,
        },
        {
          label: `Interest Match (${Math.round((match.weights?.interestMatch ?? 0.2) * 100)}%)`,
          value: match.components.interestMatch,
        },
        {
          label: `Activity Suitability (${Math.round((match.weights?.activitySuitability ?? 0.1) * 100)}%)`,
          value: match.components.activitySuitability,
        },
        {
          label: `Experience Compatibility (${Math.round((match.weights?.experienceCompatibility ?? 0.1) * 100)}%)`,
          value: match.components.experienceCompatibility,
        },
      ]
    : [];

  return (
    <DashboardLayout
      title={`${owner}/${repo} #${issueNumber}`}
      subtitle="Explainable issue match, developer readiness, historical PR patterns, and AI implementation plan."
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link to="/issues">
              <Button variant="ghost" size="sm" icon={<ArrowLeft className="w-4 h-4" />}>
                Back to Issues
              </Button>
            </Link>
            <Link to={`/repositories/${encodeURIComponent(`${owner}__${repo}`)}`}>
              <Button variant="secondary" size="sm">
                View {owner}/{repo}
              </Button>
            </Link>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`/issues/${encodeURIComponent(`${owner}__${repo}__${issueNumber}`)}`);
            }}
            className="flex flex-wrap items-center gap-2 text-xs"
          >
            <input
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              placeholder="owner"
              className="w-28 px-2.5 py-1.5 rounded-xl reading-surface outline-none"
            />
            <input
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              placeholder="repo"
              className="w-28 px-2.5 py-1.5 rounded-xl reading-surface outline-none"
            />
            <input
              type="number"
              value={issueNumber}
              onChange={(e) => setIssueNumber(Number(e.target.value))}
              className="w-20 px-2.5 py-1.5 rounded-xl reading-surface outline-none"
            />
            <Button type="submit" size="sm" loading={loading} icon={<Sparkles className="w-3.5 h-3.5" />}>
              Analyze
            </Button>
          </form>
        </div>

        {error && <ErrorState message={error} onRetry={() => loadAll(owner, repo, issueNumber)} />}
        {loading && !guide && <Loader label="Analyzing GitHub issue, historical PRs, and repository RAG context..." />}

        {issueMeta && (
          <div className="glass-card gradient-border-subtle rounded-3xl p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                  <span className="font-bold text-[#6D28D9] dark:text-[#22D3EE]">
                    {issueMeta.repositoryFullName} #{issueMeta.number}
                  </span>
                  <span>· Updated {formatRelativeDate(issueMeta.updatedAt)}</span>
                  <span className="flex items-center gap-1">
                    <MessageSquare className="w-3.5 h-3.5" /> {issueMeta.commentsCount} comments
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold leading-snug">
                  {issueMeta.title}
                </h1>
                <div className="flex flex-wrap gap-1.5">
                  {match && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold capitalize bg-purple-500/15 text-[#6D28D9] dark:text-purple-300">
                      {match.estimatedDifficulty} · {match.estimatedEffort}
                    </span>
                  )}
                  {issueMeta.labels.map((l) => (
                    <span
                      key={l}
                      className="px-2.5 py-0.5 rounded-full text-xs reading-surface text-[#64748B] dark:text-slate-300"
                    >
                      {l}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {match && <MatchScore score={match.overallScore} size={64} />}
                <Button onClick={handleStartContributing} icon={<Play className="w-4 h-4" />}>
                  Start Contributing
                </Button>
                <Button
                  variant="secondary"
                  loading={indexing}
                  onClick={handleIndexAndRefresh}
                  icon={<RefreshCw className="w-4 h-4" />}
                >
                  Index Repo RAG
                </Button>
                {user && (
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      await contributionService.saveIssue({
                        issueId: issueMeta.id,
                        issueNumber: issueMeta.number,
                        repositoryName: issueMeta.repositoryFullName,
                        issueTitle: issueMeta.title,
                        issueUrl: issueMeta.htmlUrl,
                        requiredSkills: match?.requiredSkills || guide?.requiredTechnicalSkills || [],
                        matchScore: match?.overallScore || 0,
                      });
                      await refreshContributions();
                      toast.success('Bookmarked issue!');
                    }}
                    icon={<Bookmark className="w-4 h-4" />}
                  >
                    {isSaved ? 'Saved' : 'Save'}
                  </Button>
                )}
                <a href={issueMeta.htmlUrl} target="_blank" rel="noreferrer">
                  <Button variant="ghost" icon={<ExternalLink className="w-4 h-4" />}>
                    GitHub
                  </Button>
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Why This Issue Matches You + Developer Readiness */}
        {(match || readiness) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {match && (
              <div className="lg:col-span-6 glass-card rounded-3xl p-5 space-y-4">
                <h2 className="text-sm font-bold text-[#6D28D9] dark:text-[#22D3EE]">
                  Why This Issue Matches You
                </h2>
                <p className="text-sm text-[#17152D] dark:text-slate-200">{match.explanation}</p>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {match.matchingSkills.map((s) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold"
                    >
                      ✓ Matching: {s}
                    </span>
                  ))}
                  {match.missingSkills.map((s) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold"
                    >
                      + Missing: {s}
                    </span>
                  ))}
                </div>
                <div className="space-y-2">
                  {factorRows.map((row) => (
                    <div key={row.label} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium">
                        <span>{row.label}</span>
                        <span>{row.value}/100</span>
                      </div>
                      <div className="h-2 rounded-full bg-purple-200/60 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE]"
                          style={{ width: `${row.value}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                {match.supportingEvidence?.length > 0 && (
                  <ul className="list-disc list-inside text-xs text-[#64748B] dark:text-slate-300 space-y-0.5">
                    {match.supportingEvidence.map((ev, idx) => (
                      <li key={idx}>{ev}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {readiness && (
              <div className={match ? 'lg:col-span-6' : 'lg:col-span-12'}>
                <ReadinessPanel readiness={readiness} />
              </div>
            )}
          </div>
        )}

        {/* Issue Description & Comments (Clean Readable Surface) */}
        {issueMeta && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 glass-card rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-bold">Issue Description</h2>
              <div className="reading-surface rounded-2xl p-4 text-sm whitespace-pre-wrap max-h-72 overflow-y-auto leading-relaxed">
                {issueMeta.body || 'No description body provided.'}
              </div>
            </div>

            <div className="lg:col-span-5 glass-card rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-bold">Discussion ({comments.length})</h2>
              <div className="space-y-2.5 max-h-72 overflow-y-auto">
                {comments.length > 0 ? (
                  comments.map((c) => (
                    <div key={c.id} className="p-3 rounded-2xl reading-surface text-xs space-y-1">
                      <div className="flex items-center justify-between font-semibold">
                        <span>@{c.author}</span>
                        <span className="text-[#64748B]">{formatRelativeDate(c.createdAt)}</span>
                      </div>
                      <p className="text-[#64748B] dark:text-slate-300 whitespace-pre-wrap">
                        {c.body}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#64748B]">No discussion comments loaded.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Historical Issue & PR Intelligence */}
        {historicalEvidence && (
          <div className="glass-card rounded-3xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#6D28D9] dark:text-[#22D3EE] flex items-center gap-2">
                <History className="w-4 h-4" />
                Historical Issue &amp; Pull Request Evidence
              </h2>
              <span className="text-xs text-[#64748B]">
                {historicalEvidence.closedIssuesAnalyzed} closed issues ·{' '}
                {historicalEvidence.issueDiscussionsAnalyzed} discussion comments ·{' '}
                {historicalEvidence.mergedPullRequestsAnalyzed} merged PRs
              </span>
            </div>
            {historicalEvidence.evidenceAvailable && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                <ul className="list-disc list-inside space-y-1 text-[#17152D] dark:text-slate-200">
                  {historicalEvidence.resolutionPatterns.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                  {historicalEvidence.discussionInsights.slice(0, 3).map((d, i) => (
                    <li key={`d-${i}`} className="text-[#64748B] dark:text-slate-300">
                      {d}
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-1.5 items-start">
                  {historicalEvidence.recurringModifiedPaths.map((p) => (
                    <span
                      key={p}
                      className="px-2.5 py-1 rounded-lg reading-surface font-mono text-[11px]"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {historicalEvidence.missingEvidence.length > 0 && (
              <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 px-3 py-2 rounded-xl">
                Missing historical evidence: {historicalEvidence.missingEvidence.join(' ')}
              </p>
            )}
          </div>
        )}

        {/* AI Explanation & Suggested Implementation Plan */}
        {guide && (
          <div className="space-y-5">
            <div className="glass-dark text-white rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#22D3EE] font-semibold">
                  {guide.providerUsed} {guide.isDemoResponse ? '(Demo Mode)' : ''}
                </p>
                <p className="text-xs text-slate-300 mt-0.5">{retrievalNote}</p>
              </div>
              <Button
                size="sm"
                variant="cyan"
                onClick={() =>
                  navigate(`/ai-assistant?repo=${encodeURIComponent(`${owner}/${repo}`)}&issue=${issueNumber}`, {
                    state: { issue: issueMeta },
                  })
                }
                icon={<Code2 className="w-3.5 h-3.5" />}
              >
                Open in AI Assistant
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {[
                { title: 'Issue Overview', body: guide.issueOverview },
                { title: 'AI Problem Explanation', body: guide.problemExplanation },
                { title: 'Why This Issue Exists', body: guide.whyThisIssueExists },
                { title: 'Repository Architecture', body: guide.repositoryArchitecture },
              ].map((sec) => (
                <div key={sec.title} className="glass-card rounded-3xl p-5 space-y-2">
                  <h3 className="text-sm font-bold text-[#6D28D9] dark:text-[#22D3EE]">
                    {sec.title}
                  </h3>
                  <p className="text-sm leading-relaxed">{sec.body}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="glass-card rounded-3xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#6D28D9] dark:text-[#22D3EE]">
                  Required Technical Skills
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {guide.requiredTechnicalSkills.map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-500/12 text-[#6D28D9] dark:text-purple-300"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="glass-card rounded-3xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#6D28D9] dark:text-[#22D3EE]">
                  Relevant Source Files
                </h3>
                {guide.relevantSourceFiles.length > 0 ? (
                  <ul className="space-y-2 text-xs">
                    {guide.relevantSourceFiles.map((f) => (
                      <li key={f.path} className="p-2.5 rounded-xl reading-surface">
                        <div className="font-semibold flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 truncate">
                            <FileCode2 className="w-3.5 h-3.5 text-[#8B5CF6]" />
                            {f.path}
                          </span>
                          {f.sourceUrl && (
                            <a href={f.sourceUrl} target="_blank" rel="noreferrer" className="text-[#22D3EE]">
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                        <p className="text-[#64748B] mt-0.5">{f.reason}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#64748B]">
                    Click <strong>Index Repo RAG</strong> above to retrieve source files.
                  </p>
                )}
              </div>

              <div className="glass-card rounded-3xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#6D28D9] dark:text-[#22D3EE]">
                  Important Functions
                </h3>
                {guide.importantFunctions.length > 0 ? (
                  <ul className="space-y-2 text-xs">
                    {guide.importantFunctions.map((fn) => (
                      <li key={`${fn.filePath}-${fn.name}`} className="p-2.5 rounded-xl reading-surface">
                        <p className="font-bold">
                          <code>{fn.name}()</code> · <span className="text-[#64748B]">{fn.filePath}</span>
                        </p>
                        <p className="text-[#64748B] mt-0.5">{fn.purpose}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#64748B]">
                    Index the repository to inspect function symbols.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="glass-card rounded-3xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#6D28D9] dark:text-[#22D3EE]">
                  Suggested Implementation Plan
                </h3>
                <ol className="list-decimal list-inside space-y-2 text-sm">
                  {guide.implementationStrategy.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="glass-dark text-slate-100 rounded-3xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#22D3EE]">
                  Suggested Code Changes (Review Required)
                </h3>
                <pre className="text-xs bg-[#11132B] p-4 rounded-2xl overflow-x-auto border border-white/10">
                  {guide.suggestedCodeChanges}
                </pre>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {[
                { title: 'Testing Strategy', items: guide.testingStrategy },
                { title: 'Potential Challenges', items: guide.potentialChallenges },
                { title: 'Next Steps', items: guide.nextSteps },
              ].map((col) => (
                <div key={col.title} className="glass-card rounded-3xl p-5 space-y-2">
                  <h3 className="text-sm font-bold text-[#6D28D9] dark:text-[#22D3EE]">
                    {col.title}
                  </h3>
                  <ul className="list-disc list-inside space-y-1.5 text-xs text-[#64748B] dark:text-slate-300">
                    {col.items.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
