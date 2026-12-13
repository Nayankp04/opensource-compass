import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { githubService } from '../../services/githubService';
import { GitHubIssueSummary, HistoricalIssueEvidence } from '../../types/issue';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { ReadinessPanel } from '../common/ReadinessPanel';
import { MatchScore } from './MatchScore';

export function IssueDetails({
  issue,
  onClose,
}: {
  issue: GitHubIssueSummary | null;
  onClose: () => void;
}) {
  const [history, setHistory] = useState<HistoricalIssueEvidence | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    setHistory(null);
  }, [issue?.id]);

  if (!issue) return null;
  const match = issue.match;
  const [owner, repo] = issue.repositoryFullName.split('/');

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

  const handleLoadHistory = async () => {
    if (!owner || !repo) return;
    setLoadingHistory(true);
    try {
      const res = await githubService.getHistoricalIntelligence(owner, repo);
      setHistory(res);
    } catch {
      setHistory({
        repositoryFullName: issue.repositoryFullName,
        evidenceAvailable: false,
        closedIssuesAnalyzed: 0,
        issueDiscussionsAnalyzed: 0,
        mergedPullRequestsAnalyzed: 0,
        recurringSkills: [],
        recurringModifiedPaths: [],
        resolutionPatterns: [],
        discussionInsights: [],
        changeCategories: {},
        averageResolutionHours: null,
        sampleResolvedIssues: [],
        sampleMergedPrs: [],
        missingEvidence: ['Historical GitHub data could not be retrieved (rate limit or offline).'],
      });
    } finally {
      setLoadingHistory(false);
    }
  };

  return (
    <Modal
      open={Boolean(issue)}
      onClose={onClose}
      title={`#${issue.number} · ${issue.title}`}
      subtitle={issue.repositoryFullName}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-5">
        {match && (
          <div className="p-4 rounded-2xl bg-purple-50/80 dark:bg-white/5 border border-purple-200/70 dark:border-purple-500/25 space-y-4">
            <div className="flex items-center gap-4">
              <MatchScore score={match.overallScore} size={64} />
              <div>
                <h4 className="font-bold text-sm">{match.recommendation}</h4>
                <p className="text-xs text-[#17152D] dark:text-slate-200 mt-1">
                  {match.explanation}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1">
                  {match.disclaimer}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 text-xs">
              {match.matchingSkills.map((s) => (
                <span
                  key={`m-${s}`}
                  className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold"
                >
                  ✓ Matching: {s}
                </span>
              ))}
              {match.missingSkills.map((s) => (
                <span
                  key={`miss-${s}`}
                  className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold"
                >
                  + Missing: {s}
                </span>
              ))}
            </div>

            <div className="space-y-2.5">
              {factorRows.map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span>{row.label}</span>
                    <span>{row.value}/100</span>
                  </div>
                  <div className="h-2 rounded-full bg-purple-200/70 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE]"
                      style={{ width: `${row.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {match.supportingEvidence?.length > 0 && (
              <div className="space-y-1 text-xs pt-2 border-t border-purple-200/50 dark:border-white/10">
                <p className="font-bold uppercase text-[11px] text-[#64748B]">
                  Supporting Evidence
                </p>
                <ul className="list-disc list-inside space-y-0.5 text-[#64748B] dark:text-slate-300">
                  {match.supportingEvidence.map((ev, idx) => (
                    <li key={idx}>{ev}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {match?.readiness && <ReadinessPanel readiness={match.readiness} />}

        {/* Historical Issue Intelligence */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#11132B] border border-purple-100 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#8B5CF6]" />
              <h4 className="text-xs font-bold uppercase tracking-wider">
                Historical Issue &amp; PR Intelligence
              </h4>
            </div>
            <Button
              size="sm"
              variant="secondary"
              loading={loadingHistory}
              onClick={handleLoadHistory}
            >
              {history ? 'Refresh History' : 'Inspect Repo History'}
            </Button>
          </div>

          {history && (
            <div className="space-y-2 text-xs">
              {history.evidenceAvailable ? (
                <>
                  <p className="text-[#64748B] dark:text-slate-300">
                    Analyzed <strong>{history.closedIssuesAnalyzed}</strong> closed issues,{' '}
                    <strong>{history.issueDiscussionsAnalyzed}</strong> discussion comments, and{' '}
                    <strong>{history.mergedPullRequestsAnalyzed}</strong> merged PRs
                    {history.averageResolutionHours !== null
                      ? ` (avg resolution: ${history.averageResolutionHours}h)`
                      : ''}
                    .
                  </p>
                  {history.resolutionPatterns.length > 0 && (
                    <ul className="list-disc list-inside space-y-0.5 text-[#64748B] dark:text-slate-300">
                      {history.resolutionPatterns.map((p, idx) => (
                        <li key={idx}>{p}</li>
                      ))}
                    </ul>
                  )}
                  {history.recurringModifiedPaths.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {history.recurringModifiedPaths.map((p) => (
                        <span
                          key={p}
                          className="px-2 py-0.5 rounded-md bg-purple-500/12 text-[#6D5DFB] dark:text-[#22D3EE] font-mono text-[11px]"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-amber-700 dark:text-amber-300">
                  {history.missingEvidence.join(' ') || 'No historical evidence available.'}
                </p>
              )}
            </div>
          )}
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
            Issue Description
          </h4>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#11132B] text-sm whitespace-pre-wrap max-h-56 overflow-y-auto border border-purple-100 dark:border-white/10">
            {issue.body || 'No description body provided.'}
          </div>
        </div>
      </div>
    </Modal>
  );
}
