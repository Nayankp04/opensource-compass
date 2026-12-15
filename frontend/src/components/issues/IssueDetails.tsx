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
      <div className="space-y-4">
        {match && (
          <div className="p-4 rounded-lg bg-[#151515] border border-[#292929] space-y-4">
            <div className="flex items-start gap-3">
              <MatchScore score={match.overallScore} />
              <div>
                <h4 className="font-medium text-xs text-[#F5F5F5]">{match.recommendation}</h4>
                <p className="text-xs text-[#CCCCCC] mt-1 leading-relaxed">
                  {match.explanation}
                </p>
                <p className="text-[11px] text-[#737373] mt-1">
                  {match.disclaimer}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 text-xs">
              {match.matchingSkills.map((s) => (
                <span
                  key={`m-${s}`}
                  className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[11px]"
                >
                  ✓ Matching: {s}
                </span>
              ))}
              {match.missingSkills.map((s) => (
                <span
                  key={`miss-${s}`}
                  className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px]"
                >
                  + Missing: {s}
                </span>
              ))}
            </div>

            <div className="space-y-2">
              {factorRows.map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between text-[11px] text-[#CCCCCC]">
                    <span>{row.label}</span>
                    <span className="font-mono">{row.value}/100</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#0B0B0B] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#CCCCCC]"
                      style={{ width: `${row.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {match.supportingEvidence?.length > 0 && (
              <div className="space-y-1 text-xs pt-2 border-t border-[#292929]">
                <p className="font-medium uppercase text-[10px] tracking-wider text-[#999999]">
                  Supporting Evidence
                </p>
                <ul className="list-disc list-inside space-y-0.5 text-[#999999]">
                  {match.supportingEvidence.map((ev, idx) => (
                    <li key={idx}>{ev}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {match?.readiness && <ReadinessPanel readiness={match.readiness} />}

        <div className="p-4 rounded-lg bg-[#151515] border border-[#292929] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#999999]" />
              <h4 className="text-xs font-medium uppercase tracking-wider text-[#F5F5F5]">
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
                  <p className="text-[#CCCCCC]">
                    Analyzed <strong>{history.closedIssuesAnalyzed}</strong> closed issues,{' '}
                    <strong>{history.issueDiscussionsAnalyzed}</strong> discussion comments, and{' '}
                    <strong>{history.mergedPullRequestsAnalyzed}</strong> merged PRs
                    {history.averageResolutionHours !== null
                      ? ` (avg resolution: ${history.averageResolutionHours}h)`
                      : ''}
                    .
                  </p>
                  {history.resolutionPatterns.length > 0 && (
                    <ul className="list-disc list-inside space-y-0.5 text-[#999999]">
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
                          className="px-2 py-0.5 rounded bg-[#0B0B0B] border border-[#292929] text-[#CCCCCC] font-mono text-[11px]"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-amber-300">
                  {history.missingEvidence.join(' ') || 'No historical evidence available.'}
                </p>
              )}
            </div>
          )}
        </div>

        <div>
          <h4 className="text-[11px] font-medium uppercase tracking-wider text-[#999999] mb-2">
            Issue Description
          </h4>
          <div className="p-3.5 rounded-lg bg-[#0B0B0B] text-xs text-[#CCCCCC] whitespace-pre-wrap max-h-56 overflow-y-auto border border-[#292929] leading-relaxed">
            {issue.body || 'No description body provided.'}
          </div>
        </div>
      </div>
    </Modal>
  );
}
