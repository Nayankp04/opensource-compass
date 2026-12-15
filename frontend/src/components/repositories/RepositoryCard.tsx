import { ArrowRight, Bookmark, CircleDot, ExternalLink, GitFork, Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GitHubRepositorySummary } from '../../types/repository';
import { formatCompactNumber, formatRelativeDate } from '../../utils/formatters';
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
    <div className="rounded-lg border border-[#292929] bg-[#151515] p-5 flex flex-col justify-between gap-4 h-full hover:border-[#3A3A3A] transition-colors">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <img
                src={repo.owner.avatarUrl || 'https://avatars.githubusercontent.com/u/583231?v=4'}
                alt={repo.owner.login}
                className="w-6 h-6 rounded-md border border-[#292929]"
              />
              <h3
                onClick={() => navigate(repoRoute, { state: { repo } })}
                className="font-medium text-sm truncate text-[#F5F5F5] hover:underline cursor-pointer"
              >
                {repo.fullName}
              </h3>
            </div>
            {repo.isDemoData && (
              <span className="inline-block mt-1.5 px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-500/10 border border-amber-500/25 text-amber-300">
                Sample Demo Data
              </span>
            )}
          </div>

          {typeof repo.matchScore === 'number' && (
            <span className="shrink-0 px-2 py-0.5 rounded-md text-xs font-mono bg-[#111111] text-[#F5F5F5] border border-[#292929]">
              {repo.matchScore <= 1 ? Math.round(repo.matchScore * 100) : Math.round(repo.matchScore)}% match
            </span>
          )}
        </div>

        <p className="text-xs text-[#999999] line-clamp-2 leading-relaxed">
          {repo.description || 'No description provided by repository maintainer.'}
        </p>

        <div className="flex flex-wrap gap-1.5">
          {repo.language && (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#111111] border border-[#292929] text-[#F5F5F5]">
              {repo.language}
            </span>
          )}
          {details && (
            <>
              <span className="px-2 py-0.5 rounded-md text-[11px] capitalize bg-[#111111] border border-[#292929] text-[#CCCCCC]">
                {details.estimatedComplexity}
              </span>
              {details.readiness && (
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${getReadinessBadgeClasses(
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
              className="px-2 py-0.5 rounded-md text-[11px] bg-[#0B0B0B] border border-[#292929] text-[#999999]"
            >
              #{topic}
            </span>
          ))}
        </div>

        {details && (
          <div className="p-3 rounded-lg bg-[#111111] border border-[#292929] space-y-1.5 text-xs">
            <p className="text-[10px] font-medium uppercase tracking-wider text-[#999999]">
              Why recommended
            </p>
            <p className="text-[#CCCCCC] line-clamp-2 leading-relaxed">
              {details.explanation}
            </p>
            <div className="flex flex-wrap gap-1 pt-0.5">
              {details.matchingSkills.slice(0, 4).map((s) => (
                <span
                  key={`rm-${s}`}
                  className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[11px]"
                >
                  ✓ {s}
                </span>
              ))}
              {details.missingSkills.slice(0, 2).map((s) => (
                <span
                  key={`rmiss-${s}`}
                  className="px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px]"
                >
                  + {s}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3 pt-3 border-t border-[#292929]">
        <div className="flex items-center justify-between text-[11px] text-[#999999]">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <Star className="w-3.5 h-3.5 text-[#737373]" />
              {formatCompactNumber(repo.stargazersCount)}
            </span>
            <span className="flex items-center gap-1">
              <GitFork className="w-3.5 h-3.5 text-[#737373]" />
              {formatCompactNumber(repo.forksCount)}
            </span>
            <span className="flex items-center gap-1">
              <CircleDot className="w-3.5 h-3.5 text-[#737373]" />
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
              className={`p-2 rounded-lg border transition cursor-pointer ${
                isSaved
                  ? 'bg-[#F5F5F5] text-[#050505] border-[#F5F5F5]'
                  : 'bg-[#111111] border-[#292929] text-[#999999] hover:text-[#F5F5F5]'
              }`}
              title={isSaved ? 'Saved' : 'Save Repository'}
              aria-label="Save Repository"
            >
              <Bookmark className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
