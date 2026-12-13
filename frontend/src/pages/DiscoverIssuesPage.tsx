import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { IssueCard } from '../components/issues/IssueCard';
import { IssueDetails } from '../components/issues/IssueDetails';
import { IssueFilters, IssueFilterValues } from '../components/issues/IssueFilters';
import { CardSkeleton } from '../components/common/Skeleton';
import { ErrorState } from '../components/common/ErrorState';
import { Button } from '../components/common/Button';
import { githubService } from '../services/githubService';
import { contributionService } from '../services/contributionService';
import { extractErrorMessage } from '../services/api';
import { useUserContext } from '../context/UserContext';
import { GitHubIssueSummary } from '../types/issue';

export function DiscoverIssuesPage() {
  const [searchParams] = useSearchParams();
  const { savedIssues, refreshContributions } = useUserContext();

  const [filters, setFilters] = useState<IssueFilterValues>({
    q: searchParams.get('q') || '',
    language: 'all',
    difficulty: 'all',
    repository: searchParams.get('repo') || '',
    requiredSkill: '',
    goodFirstIssue: false,
    helpWanted: false,
  });

  const [page, setPage] = useState(1);
  const [issues, setIssues] = useState<GitHubIssueSummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isDemoFallback, setIsDemoFallback] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedIssue, setSelectedIssue] = useState<GitHubIssueSummary | null>(null);

  const runSearch = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      setError(null);
      try {
        const res = await githubService.searchIssues({
          q: filters.q,
          language: filters.language,
          difficulty: filters.difficulty,
          repository: filters.repository,
          requiredSkill: filters.requiredSkill,
          goodFirstIssue: filters.goodFirstIssue,
          helpWanted: filters.helpWanted,
          page: targetPage,
          perPage: 12,
        });
        setIssues(res.issues);
        setTotalCount(res.totalCount);
        setIsDemoFallback(res.isDemoFallback);
        setPage(targetPage);
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to fetch GitHub issues'));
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
      title="Find Issues"
      subtitle="Live GitHub issues ranked with explainable 5-factor compatibility and developer readiness."
    >
      <div className="space-y-6">
        <IssueFilters
          values={filters}
          onChange={setFilters}
          onSubmit={() => runSearch(1)}
          loading={loading}
        />

        {isDemoFallback && (
          <div className="p-3.5 rounded-2xl glass-card border-amber-500/40 text-xs text-amber-800 dark:text-amber-300">
            GitHub issue search API was rate-limited or unreachable. Displaying clearly labeled{' '}
            <strong>Sample Demo Issues</strong>.
          </div>
        )}

        {error && <ErrorState message={error} onRetry={() => runSearch(page)} />}

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : issues.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center text-sm text-[#64748B]">
            No issues matched those criteria. Try broadening your filters or unchecking label restrictions.
          </div>
        ) : (
          <>
            <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
              Showing {issues.length} scored issues (Total GitHub matches: {totalCount.toLocaleString()})
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {issues.map((issue) => (
                <IssueCard
                  key={issue.id}
                  issue={issue}
                  onInspect={setSelectedIssue}
                  isSaved={savedIssues.some((s) => s.issueUrl === issue.htmlUrl)}
                  onSave={async (iss) => {
                    try {
                      await contributionService.saveIssue({
                        issueId: iss.id,
                        issueNumber: iss.number,
                        repositoryName: iss.repositoryFullName,
                        issueTitle: iss.title,
                        issueUrl: iss.htmlUrl,
                        requiredSkills: iss.match?.requiredSkills || [],
                        matchScore: iss.match?.overallScore || 0,
                      });
                      await refreshContributions();
                      toast.success('Issue bookmarked!');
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
                disabled={issues.length < 12 || loading}
                onClick={() => runSearch(page + 1)}
              >
                Next
              </Button>
            </div>
          </>
        )}
      </div>

      <IssueDetails issue={selectedIssue} onClose={() => setSelectedIssue(null)} />
    </DashboardLayout>
  );
}
