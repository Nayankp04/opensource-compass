import { ArrowRight, Bookmark, CircleDot, ExternalLink, GitFork, Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GitHubRepositorySummary } from '../../types/repository';
import { formatCompactNumber, formatRelativeDate } from '../../utils/formatters';
import { TiltCard } from '../animations/TiltCard';
import { Button } from '../common/Button';
import { getReadinessBadgeClasses } from '../common/ReadinessPanel';

export function RepositoryCard({
  repo,
  onSave,
  isSaved = false,
}: {
  repo: GitHubRepositorySummary;
  onSave?: (repo: GitHubRepositorySummary) => void;
  onInspect?: (repo: GitHubRepositorySummary) => void;
  isSaved?: boolean;
}) {
  const navigate = useNavigate();
  const details = repo.recommendationDetails;
  const [owner, name] = repo.fullName.split('/');
  const repoRoute = `/repositories/${encodeURIComponent(`${owner}__${name}`)}`;

  return (
    <TiltCard intensity={4} className="h-full">
      <div className="glass-card gradient-border-subtle rounded-3xl p-5 flex flex-col justify-between gap-4 h-full">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <img
                  src={repo.owner.avatarUrl || 'https://avatars.githubusercontent.com/u/583231?v=4'}
                  alt={repo.owner.login}
                  className="w-7 h-7 rounded-xl border border-white/80 shadow-xs"
                />
                <h3
                  onClick={() => navigate(repoRoute, { state: { repo } })}
                  className="font-bold text-base truncate text-[#17152D] dark:text-white hover:text-[#F07D24] dark:hover:text-[#FFB347] cursor-pointer transition"
                >
                  {repo.fullName}
                </h3>
              </div>
              {repo.isDemoData && (
                <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  Sample Demo Data
                </span>
              )}
            </div>

            {typeof repo.matchScore === 'number' && (
              <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#F07D24]/20 text-[#FFB347] border border-[#FFB347]/35">
                {repo.matchScore <= 1 ? Math.round(repo.matchScore * 100) : Math.round(repo.matchScore)}% match
              </span>
            )}
          </div>

          <p className="text-sm text-[#64748B] dark:text-slate-300 line-clamp-2 leading-relaxed">
            {repo.description || 'No description provided by repository maintainer.'}
          </p>

          <div className="flex flex-wrap gap-1.5">
            {repo.language && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#3B82F6]/12 text-[#3B82F6] dark:text-blue-300">
                {repo.language}
              </span>
            )}
            {details && (
              <>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize bg-[#F07D24]/15 text-[#F07D24] dark:text-[#FFB347]">
                  {details.estimatedComplexity}
                </span>
                {details.readiness && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getReadinessBadgeClasses(
                      details.readiness.status
                    )}`}
                  >
                    {details.readiness.status}
                  </span>
                )}
              </>
            )}
            {repo.topics.slice(0, 2).map((topic) => (
              <span
                key={topic}
                className="px-2.5 py-0.5 rounded-full text-xs reading-surface text-[#64748B] dark:text-slate-300"
              >
                #{topic}
              </span>
            ))}
          </div>

          {details && (
            <div className="p-3 rounded-2xl reading-surface space-y-1.5 text-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#FFB347]">
                Why we recommend this repository
              </p>
              <p className="text-[#17152D] dark:text-slate-200 line-clamp-2">
                {details.explanation}
              </p>
              <div className="flex flex-wrap gap-1">
                {details.matchingSkills.slice(0, 4).map((s) => (
                  <span
                    key={`rm-${s}`}
                    className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold text-[11px]"
                  >
                    ✓ {s}
                  </span>
                ))}
                {details.missingSkills.slice(0, 2).map((s) => (
                  <span
                    key={`rmiss-${s}`}
                    className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px]"
                  >
                    + {s}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-3 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-500" />
                {formatCompactNumber(repo.stargazersCount)}
              </span>
              <span className="flex items-center gap-1">
                <GitFork className="w-3.5 h-3.5 text-[#D9BC85]" />
                {formatCompactNumber(repo.forksCount)}
              </span>
              <span className="flex items-center gap-1">
                <CircleDot className="w-3.5 h-3.5 text-[#FFB347]" />
                {repo.openIssuesCount} issues
              </span>
            </div>
            <span>{formatRelativeDate(repo.updatedAt)}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              className="flex-1"
              onClick={() => navigate(repoRoute, { state: { repo } })}
              icon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Inspect &amp; Issues
            </Button>

            <a href={repo.htmlUrl} target="_blank" rel="noreferrer">
              <Button variant="secondary" size="sm" aria-label="Open on GitHub">
                <ExternalLink className="w-3.5 h-3.5" />
              </Button>
            </a>

            {onSave && (
              <button
                onClick={() => onSave(repo)}
                className={`p-2 rounded-xl border transition cursor-pointer ${
                  isSaved
                    ? 'bg-[#F07D24] text-[#120C08] border-[#FFB347]'
                    : 'reading-surface text-[#64748B] hover:text-[#FFB347]'
                }`}
                title={isSaved ? 'Saved' : 'Save Repository'}
                aria-label="Save Repository"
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
