import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { RepositoryCard } from '../components/repositories/RepositoryCard';
import {
  RepositoryFilters,
  RepositoryFilterValues,
} from '../components/repositories/RepositoryFilters';
import { CardSkeleton } from '../components/common/Skeleton';
import { ErrorState } from '../components/common/ErrorState';
import { Button } from '../components/common/Button';
import { githubService } from '../services/githubService';
import { contributionService } from '../services/contributionService';
import { extractErrorMessage } from '../services/api';
import { useUserContext } from '../context/UserContext';
import { GitHubRepositorySummary } from '../types/repository';

export function DiscoverRepositoriesPage() {
  const { savedRepositories, refreshContributions } = useUserContext();
  const [filters, setFilters] = useState<RepositoryFilterValues>({
    q: '',
    language: 'all',
    difficulty: 'all',
    topic: '',
    minStars: 100,
    category: 'all',
    activity: 'recent',
  });
  const [page, setPage] = useState(1);
  const [repos, setRepos] = useState<GitHubRepositorySummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isDemoFallback, setIsDemoFallback] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      setError(null);
      try {
        const res = await githubService.searchRepositories({
          q: filters.q,
          language: filters.language,
          difficulty: filters.difficulty,
          topic: filters.topic,
          minStars: filters.minStars,
          category: filters.category,
          activity: filters.activity,
          page: targetPage,
          perPage: 12,
        });
        setRepos(res.repositories);
        setTotalCount(res.totalCount);
        setIsDemoFallback(res.isDemoFallback);
        setPage(targetPage);
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to search GitHub repositories'));
      } finally {
        setLoading(false);
      }
    },
    [filters]
  );

  useEffect(() => {
    runSearch(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <DashboardLayout
      title="Explore Repositories"
      subtitle="Search live GitHub repositories ranked by skill compatibility, complexity, and developer readiness."
    >
      <div className="space-y-6">
        <RepositoryFilters
          values={filters}
          onChange={setFilters}
          onSubmit={() => runSearch(1)}
          loading={loading}
        />

        {isDemoFallback && (
          <div className="p-3.5 rounded-2xl glass-card border-amber-500/40 text-xs text-amber-800 dark:text-amber-300">
            GitHub search API was unavailable or rate-limited. Displaying clearly labeled{' '}
            <strong>Sample Demo Repositories</strong>.
          </div>
        )}

        {error && <ErrorState message={error} onRetry={() => runSearch(page)} />}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <CardSkeleton key={idx} />
            ))}
          </div>
        ) : repos.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center text-sm text-[#64748B]">
            No repositories matched your filters. Try lowering the minimum stars or clearing difficulty/topics.
          </div>
        ) : (
          <>
            <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
              Showing {repos.length} repositories (Total matches: {totalCount.toLocaleString()})
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {repos.map((repo) => (
                <RepositoryCard
                  key={repo.id}
                  repo={repo}
                  isSaved={savedRepositories.some((s) => s.fullName === repo.fullName)}
                  onSave={async (r) => {
                    try {
                      await contributionService.saveRepository({
                        repositoryId: r.id,
                        fullName: r.fullName,
                        description: r.description || '',
                        language: r.language,
                        stars: r.stargazersCount,
                        repositoryUrl: r.htmlUrl,
                      });
                      await refreshContributions();
                      toast.success(`Saved ${r.fullName}`);
                    } catch (err) {
                      toast.error(extractErrorMessage(err));
                    }
                  }}
                />
              ))}
            </div>

            <div className="flex items-center justify-center gap-3 pt-4">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1 || loading}
                onClick={() => runSearch(page - 1)}
              >
                Previous
              </Button>
              <span className="text-xs font-semibold">Page {page}</span>
              <Button
                variant="secondary"
                size="sm"
                disabled={repos.length < 12 || loading}
                onClick={() => runSearch(page + 1)}
              >
                Next
              </Button>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
