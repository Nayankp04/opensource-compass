import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Code2, ExternalLink, FileCode2, History, RefreshCw, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';
import { Loader } from '../components/common/Loader';
import { ErrorState } from '../components/common/ErrorState';
import { ReadinessPanel } from '../components/common/ReadinessPanel';
import { aiService } from '../services/aiService';
import { extractErrorMessage } from '../services/api';
import { AIContributionGuide } from '../types/ai';
import { DeveloperReadinessAssessment, GitHubIssueSummary } from '../types/issue';

export function ContributionGuidePage() {
  const { issueId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const passedIssue = (location.state as { issue?: GitHubIssueSummary } | null)?.issue;

  const decoded = decodeURIComponent(issueId || 'expressjs__express__1');
  const parts = decoded.split('__');
  const [owner, setOwner] = useState(
    passedIssue?.repositoryFullName.split('/')[0] || (parts.length === 3 ? parts[0] : 'expressjs')
  );
  const [repo, setRepo] = useState(
    passedIssue?.repositoryFullName.split('/')[1] || (parts.length === 3 ? parts[1] : 'express')
  );
  const [issueNumber, setIssueNumber] = useState<number>(
    passedIssue?.number || (parts.length === 3 ? Number(parts[2]) || 1 : 5920)
  );

  const [guide, setGuide] = useState<AIContributionGuide | null>(null);
  const [readiness, setReadiness] = useState<DeveloperReadinessAssessment | null>(null);
  const [issueMeta, setIssueMeta] = useState<GitHubIssueSummary | null>(passedIssue || null);
  const [retrievalNote, setRetrievalNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadGuide = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await aiService.analyzeIssue({
        owner,
        repo,
        issueNumber,
        title: passedIssue?.title,
        body: passedIssue?.body,
        labels: passedIssue?.labels,
      });
      setGuide(res.guide);
      setReadiness(res.readiness || null);
      setIssueMeta(res.issue);
      setRetrievalNote(`${res.retrievalMode.toUpperCase()} retrieval: ${res.retrievalNote}`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to generate contribution guide'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGuide();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issueId]);

  const handleIndexAndRefresh = async () => {
    setIndexing(true);
    try {
      const status = await aiService.indexRepository({ owner, repo, maxFiles: 15 });
      toast.success(`Indexed ${status.indexedFiles} files (${status.totalChunks} chunks). Re-generating guide...`);
      await loadGuide();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to index repository'));
    } finally {
      setIndexing(false);
    }
  };

  const handleCustomAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    loadGuide();
  };

  return (
    <DashboardLayout
      title="AI Contribution Intelligence"
      subtitle="Grounded 12-section roadmap generated from GitHub issue data and retrieved repository context."
    >
      <div className="space-y-6">
        {/* Target issue selector */}
        <form
          onSubmit={handleCustomAnalyze}
          className="rounded-2xl bg-white dark:bg-[#1B1D3B] border border-purple-100 dark:border-purple-500/20 p-4 shadow-sm flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[140px]">
            <label className="block text-[11px] font-bold uppercase text-[#64748B] mb-1">Owner</label>
            <input
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 outline-none"
            />
          </div>
          <div className="flex-1 min-w-[140px]">
            <label className="block text-[11px] font-bold uppercase text-[#64748B] mb-1">Repository</label>
            <input
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 outline-none"
            />
          </div>
          <div className="w-28">
            <label className="block text-[11px] font-bold uppercase text-[#64748B] mb-1">Issue #</label>
            <input
              type="number"
              value={issueNumber}
              onChange={(e) => setIssueNumber(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm rounded-xl bg-[#F5F3FF] dark:bg-[#11132B] border border-purple-200 dark:border-purple-500/30 outline-none"
            />
          </div>
          <Button type="submit" loading={loading} icon={<Sparkles className="w-4 h-4" />}>
            Analyze Issue
          </Button>
          <Button
            type="button"
            variant="secondary"
            loading={indexing}
            onClick={handleIndexAndRefresh}
            icon={<RefreshCw className="w-4 h-4" />}
          >
            Index Repo RAG
          </Button>
          <Button
            type="button"
            variant="cyan"
            onClick={() =>
              navigate(`/ai-assistant?repo=${encodeURIComponent(`${owner}/${repo}`)}&issue=${issueNumber}`, {
                state: { issue: issueMeta },
              })
            }
            icon={<Code2 className="w-4 h-4" />}
          >
            Open in AI Workspace
          </Button>
        </form>

        {error && <ErrorState message={error} onRetry={loadGuide} />}
        {loading && <Loader label="Analyzing GitHub issue and retrieving repository context..." />}

        {!loading && guide && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-[#17152D] text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#22D3EE] font-semibold">
                  {guide.providerUsed} {guide.isDemoResponse ? '(Demo Mode)' : ''}
                </p>
                <p className="text-xs text-slate-300 mt-0.5">{retrievalNote}</p>
              </div>
              {issueMeta?.htmlUrl && (
                <a href={issueMeta.htmlUrl} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="secondary" icon={<ExternalLink className="w-3.5 h-3.5" />}>
                    Open Issue on GitHub
                  </Button>
                </a>
              )}
            </div>

            {readiness && <ReadinessPanel readiness={readiness} />}

            {/* Historical Issue Intelligence */}
            {guide.historicalEvidence && (
              <div className="rounded-2xl bg-white dark:bg-[#1B1D3B] border border-purple-100 dark:border-purple-500/20 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#6D5DFB] dark:text-[#22D3EE] flex items-center gap-2">
                    <History className="w-4 h-4" />
                    Historical Issue &amp; Pull Request Intelligence
                  </h3>
                  <div className="flex flex-wrap gap-2 text-xs text-[#64748B] dark:text-slate-300">
                    <span>{guide.historicalEvidence.closedIssuesAnalyzed} closed issues</span>
                    <span>· {guide.historicalEvidence.issueDiscussionsAnalyzed} discussion comments</span>
                    <span>· {guide.historicalEvidence.mergedPullRequestsAnalyzed} merged PRs</span>
                    {guide.historicalEvidence.averageResolutionHours !== null && (
                      <span>· Avg resolution: {guide.historicalEvidence.averageResolutionHours}h</span>
                    )}
                  </div>
                </div>

                {guide.historicalEvidence.evidenceAvailable ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-2">
                      <p className="font-bold uppercase text-[11px] text-[#64748B]">
                        Resolution Patterns &amp; Discussions
                      </p>
                      <ul className="list-disc list-inside space-y-1 text-[#17152D] dark:text-slate-200">
                        {guide.historicalEvidence.resolutionPatterns.map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                        {guide.historicalEvidence.discussionInsights.slice(0, 3).map((d, i) => (
                          <li key={`disc-${i}`} className="text-[#64748B] dark:text-slate-300">
                            {d}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-2">
                      <p className="font-bold uppercase text-[11px] text-[#64748B]">
                        Frequently Modified Paths &amp; Merged PRs
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {guide.historicalEvidence.recurringModifiedPaths.map((p) => (
                          <span
                            key={p}
                            className="px-2 py-0.5 rounded-md bg-purple-500/12 text-[#6D5DFB] dark:text-[#22D3EE] font-mono text-[11px]"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                      {guide.historicalEvidence.sampleMergedPrs.slice(0, 3).map((pr) => (
                        <div key={pr.number} className="p-2 rounded-xl bg-purple-50/70 dark:bg-white/5">
                          <a
                            href={pr.htmlUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-[#6D5DFB] dark:text-[#22D3EE] hover:underline"
                          >
                            PR #{pr.number}: {pr.title}
                          </a>
                          <p className="text-[11px] text-[#64748B] mt-0.5">
                            Changed {pr.changedFiles.length} file(s): {pr.changedFiles.slice(0, 3).join(', ')}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {guide.historicalEvidence.missingEvidence.length > 0 && (
                  <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 px-3 py-2 rounded-xl">
                    Missing historical evidence: {guide.historicalEvidence.missingEvidence.join(' ')}
                  </p>
                )}
              </div>
            )}

            {/* 12 structured sections */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {[
                { title: '1. Issue Overview', body: guide.issueOverview },
                { title: '2. Problem Explanation', body: guide.problemExplanation },
                { title: '3. Why This Issue Exists', body: guide.whyThisIssueExists },
                { title: '5. Repository Architecture', body: guide.repositoryArchitecture },
              ].map((sec) => (
                <div
                  key={sec.title}
                  className="rounded-2xl bg-white dark:bg-[#1B1D3B] border border-purple-100 dark:border-purple-500/20 p-5 space-y-2"
                >
                  <h3 className="text-sm font-bold text-[#6D5DFB] dark:text-[#22D3EE]">{sec.title}</h3>
                  <p className="text-sm text-[#17152D] dark:text-slate-200 leading-relaxed">{sec.body}</p>
                </div>
              ))}
            </div>

            {/* 4. Required Skills & 6. Relevant Files & 7. Important Functions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="rounded-2xl bg-white dark:bg-[#1B1D3B] border border-purple-100 dark:border-purple-500/20 p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#6D5DFB] dark:text-[#22D3EE]">
                  4. Required Technical Skills
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {guide.requiredTechnicalSkills.map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-500/12 text-[#6D5DFB] dark:text-purple-300"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#1B1D3B] border border-purple-100 dark:border-purple-500/20 p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#6D5DFB] dark:text-[#22D3EE]">
                  6. Relevant Source Files
                </h3>
                {guide.relevantSourceFiles.length > 0 ? (
                  <ul className="space-y-2 text-xs">
                    {guide.relevantSourceFiles.map((f) => (
                      <li key={f.path} className="p-2 rounded-xl bg-purple-50/70 dark:bg-white/5">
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
                        <p className="text-[#64748B] dark:text-slate-400 mt-0.5">{f.reason}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#64748B]">
                    Click <strong>Index Repo RAG</strong> above to scan and retrieve real source files.
                  </p>
                )}
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#1B1D3B] border border-purple-100 dark:border-purple-500/20 p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#6D5DFB] dark:text-[#22D3EE]">
                  7. Important Functions
                </h3>
                {guide.importantFunctions.length > 0 ? (
                  <ul className="space-y-2 text-xs">
                    {guide.importantFunctions.map((fn) => (
                      <li key={`${fn.filePath}-${fn.name}`} className="p-2 rounded-xl bg-purple-50/70 dark:bg-white/5">
                        <p className="font-bold">
                          <code>{fn.name}()</code> · <span className="text-[#64748B]">{fn.filePath}</span>
                        </p>
                        <p className="text-[#64748B] dark:text-slate-400 mt-0.5">{fn.purpose}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#64748B]">
                    No symbols extracted yet. Index the repository to inspect function boundaries.
                  </p>
                )}
              </div>
            </div>

            {/* 8. Strategy & 9. Suggested Code */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-2xl bg-white dark:bg-[#1B1D3B] border border-purple-100 dark:border-purple-500/20 p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#6D5DFB] dark:text-[#22D3EE]">
                  8. Implementation Strategy
                </h3>
                <ol className="list-decimal list-inside space-y-2 text-sm">
                  {guide.implementationStrategy.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="rounded-2xl bg-[#17152D] text-slate-100 border border-purple-500/25 p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#22D3EE]">
                  9. Suggested Code Changes (Review Required)
                </h3>
                <pre className="text-xs bg-[#11132B] p-3.5 rounded-xl overflow-x-auto border border-white/10">
                  {guide.suggestedCodeChanges}
                </pre>
              </div>
            </div>

            {/* 10. Testing, 11. Challenges, 12. Next Steps */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {[
                { title: '10. Testing Strategy', items: guide.testingStrategy },
                { title: '11. Potential Challenges', items: guide.potentialChallenges },
                { title: '12. Next Steps', items: guide.nextSteps },
              ].map((col) => (
                <div
                  key={col.title}
                  className="rounded-2xl bg-white dark:bg-[#1B1D3B] border border-purple-100 dark:border-purple-500/20 p-5 space-y-2"
                >
                  <h3 className="text-sm font-bold text-[#6D5DFB] dark:text-[#22D3EE]">{col.title}</h3>
                  <ul className="list-disc list-inside space-y-1.5 text-xs text-[#64748B] dark:text-slate-300">
                    {col.items.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Historical Issue Intelligence */}
            {guide.historicalEvidence && (
              <div className="rounded-2xl bg-white dark:bg-[#1B1D3B] border border-purple-100 dark:border-purple-500/20 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#6D5DFB] dark:text-[#22D3EE]">
                    Historical Issue &amp; Merged PR Intelligence
                  </h3>
                  <span className="text-xs text-[#64748B] dark:text-slate-400">
                    {guide.historicalEvidence.closedIssuesAnalyzed} closed issues ·{' '}
                    {guide.historicalEvidence.mergedPullRequestsAnalyzed} merged PRs analyzed
                    {guide.historicalEvidence.averageResolutionHours !== null
                      ? ` · Avg resolution ${guide.historicalEvidence.averageResolutionHours}h`
                      : ''}
                  </span>
                </div>

                {!guide.historicalEvidence.evidenceAvailable ||
                guide.historicalEvidence.missingEvidence.length > 0 ? (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300">
                    <strong>Missing Historical Evidence:</strong>{' '}
                    {guide.historicalEvidence.missingEvidence.join(' ')}
                  </div>
                ) : null}

                {guide.historicalEvidence.resolutionPatterns.length > 0 && (
                  <ul className="list-disc list-inside space-y-1 text-xs text-[#17152D] dark:text-slate-200">
                    {guide.historicalEvidence.resolutionPatterns.map((p, idx) => (
                      <li key={idx}>{p}</li>
                    ))}
                  </ul>
                )}

                {guide.historicalEvidence.sampleMergedPrs.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {guide.historicalEvidence.sampleMergedPrs.slice(0, 4).map((pr) => (
                      <a
                        key={pr.number}
                        href={pr.htmlUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="p-3 rounded-xl bg-purple-50/70 dark:bg-white/5 hover:border-[#8B5CF6] border border-transparent transition block"
                      >
                        <p className="font-semibold truncate">
                          PR #{pr.number}: {pr.title}
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-1 truncate">
                          Changed files: {pr.changedFiles.slice(0, 4).join(', ') || 'none listed'}
                        </p>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
