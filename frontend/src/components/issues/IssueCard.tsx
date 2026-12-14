import { ArrowRight, Bookmark, ExternalLink, MessageSquare, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GitHubIssueSummary } from '../../types/issue';
import { formatRelativeDate } from '../../utils/formatters';
import { TiltCard } from '../animations/TiltCard';
import { Button } from '../common/Button';
import { getReadinessBadgeClasses } from '../common/ReadinessPanel';
import { MatchScore } from './MatchScore';

export function IssueCard({
  issue,
  onSave,
  onInspect,
  isSaved = false,
}: {
  issue: GitHubIssueSummary;
  onSave?: (issue: GitHubIssueSummary) => void;
  onInspect?: (issue: GitHubIssueSummary) => void;
  isSaved?: boolean;
}) {
  const navigate = useNavigate();
  const [owner, repo] = issue.repositoryFullName.split('/');
  const issueRoute = `/issues/${encodeURIComponent(`${owner}__${repo}__${issue.number}`)}`;
  const match = issue.match;
  const issueTier = !match
    ? null
    : match.estimatedDifficulty === 'advanced' || (match.overallScore ?? 0) < 45
      ? {
          label: 'Advanced',
          desc: 'Requires substantial technical knowledge',
          cls: 'bg-rose-500/18 text-rose-300 border border-rose-400/25',
        }
      : match.missingSkills.length > 1 || (match.overallScore ?? 0) < 70
        ? {
            label: 'Learning Opportunity',
            desc: 'Requires some additional learning',
            cls: 'bg-amber-500/18 text-amber-300 border border-amber-400/25',
          }
        : {
            label: 'Good Match',
            desc: 'Skills already demonstrated',
            cls: 'bg-emerald-500/18 text-emerald-300 border border-emerald-400/25',
          };

  const hasGoodFirstLabel = issue.labels.some((l) => l.toLowerCase().includes('good first issue'));
  const hasMisleadingLabel =
    hasGoodFirstLabel &&
    !!match &&
    (match.estimatedDifficulty === 'advanced' || match.missingSkills.length >= 2);

  const difficultyBadge =
    match?.estimatedDifficulty === 'beginner'
      ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-400/25'
      : match?.estimatedDifficulty === 'advanced'
        ? 'bg-rose-500/18 text-rose-300 border border-rose-400/25'
        : 'bg-[#F07D24]/18 text-[#FFB347] border border-[#FFB347]/25';

  return (
    <TiltCard intensity={4} className="h-full">
      <div className="glass-card gradient-border-subtle rounded-3xl p-5 space-y-4 h-full flex flex-col justify-between">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                <span
                  onClick={() =>
                    navigate(`/repositories/${encodeURIComponent(`${owner}__${repo}`)}`)
                  }
                  className="font-bold text-[#F07D24] dark:text-[#FFB347] hover:underline cursor-pointer"
                >
                  {issue.repositoryFullName}
                </span>
                <span>#{issue.number}</span>
                <span className="capitalize">· {issue.state}</span>
                <span>· {formatRelativeDate(issue.updatedAt)}</span>
                {issue.isDemoData && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    Sample Demo Issue
                  </span>
                )}
              </div>
              <h3
                onClick={() => navigate(issueRoute, { state: { issue } })}
                className="font-bold text-base text-[#17152D] dark:text-white leading-snug hover:text-[#F07D24] dark:hover:text-[#FFB347] cursor-pointer transition"
              >
                {issue.title}
              </h3>
            </div>

            {match && <MatchScore score={match.overallScore} />}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {issueTier && (
              <span
                title={issueTier.desc}
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${issueTier.cls}`}
              >
                {issueTier.label}
              </span>
            )}
            {match && (
              <>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${difficultyBadge}`}>
                  {match.estimatedDifficulty} · {match.estimatedEffort}
                </span>
                {match.readiness && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getReadinessBadgeClasses(
                      match.readiness.status
                    )}`}
                  >
                    {match.readiness.status} ({match.readiness.readinessScore}/100)
                  </span>
                )}
              </>
            )}
            {issue.labels.slice(0, 3).map((label) => (
              <span
                key={label}
                className="px-2.5 py-0.5 rounded-full text-xs reading-surface text-[#64748B] dark:text-slate-300"
              >
                {label}
              </span>
            ))}
          </div>

          {hasMisleadingLabel && (
            <div className="px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-500/35 text-[11px] text-amber-300 font-medium">
              ⚠ Label check: Marked &ldquo;good first issue&rdquo; on GitHub, but issue details &amp; required skills suggest deeper complexity ({match?.missingSkills.join(', ')}).
            </div>
          )}

          {match && (
            <div className="p-3 rounded-2xl reading-surface space-y-2 text-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#FFB347]">
                Why it is suitable
              </p>
              <p className="text-[#17152D] dark:text-slate-200">{match.explanation}</p>
              <div className="flex flex-wrap gap-1.5">
                {match.matchingSkills.map((s) => (
                  <span
                    key={`match-${s}`}
                    className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold"
                  >
                    ✓ {s}
                  </span>
                ))}
                {match.missingSkills.map((s) => (
                  <span
                    key={`miss-${s}`}
                    className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 font-medium"
                  >
                    Learn: {s}
                  </span>
                ))}
              </div>
              {match.supportingEvidence?.length > 0 && (
                <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                  Evidence: {match.supportingEvidence[0]}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-purple-200/50 dark:border-white/10">
          <span className="text-xs text-[#64748B] dark:text-slate-400 flex items-center gap-1">
            <MessageSquare className="w-3.5 h-3.5" /> {issue.commentsCount} comments
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              onClick={() => navigate(issueRoute, { state: { issue } })}
              icon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              View Issue
            </Button>

            {onInspect && (
              <Button variant="ghost" size="sm" onClick={() => onInspect(issue)}>
                Quick Breakdown
              </Button>
            )}

            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                navigate(
                  `/ai-assistant?repo=${encodeURIComponent(issue.repositoryFullName)}&issue=${issue.number}`,
                  { state: { issue } }
                )
              }
              icon={<Sparkles className="w-3.5 h-3.5" />}
            >
              AI Help
            </Button>

            <a href={issue.htmlUrl} target="_blank" rel="noreferrer">
              <Button variant="ghost" size="sm" aria-label="Open on GitHub">
                <ExternalLink className="w-3.5 h-3.5" />
              </Button>
            </a>

            {onSave && (
              <button
                onClick={() => onSave(issue)}
                className={`p-2 rounded-xl border transition cursor-pointer ${
                  isSaved
                    ? 'bg-[#8B5CF6] text-white border-[#8B5CF6]'
                    : 'reading-surface text-[#64748B] hover:text-[#8B5CF6]'
                }`}
                title="Save Issue"
                aria-label="Save Issue"
              >
                <Bookmark className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </TiltCard>
  );
}
