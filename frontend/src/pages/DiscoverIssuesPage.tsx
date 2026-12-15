import { useCallback, useEffect, useState } from 'react';
import { Link2, Sparkles } from 'lucide-react';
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
import { recommendationService } from '../services/recommendationService';
import { contributionService } from '../services/contributionService';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useUserContext } from '../context/UserContext';
import { GitHubIssueSummary } from '../types/issue';

export function DiscoverIssuesPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { savedIssues, recordViewedIssue, refreshContributions } = useUserContext();

  const [discoveryMode, setDiscoveryMode] = useState<'recommended' | 'repo-url' | 'search'>(
    searchParams.get('repo') ? 'search' : 'recommended'
  );
  const [repoUrlInput, setRepoUrlInput] = useState(
    searchParams.get('repo') ? `https://github.com/${searchParams.get('repo')}` : ''
  );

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

  const loadRecommendedIssues = useCallback(async () => {
    setLoading(true);
    setError(null);
    setDiscoveryMode('recommended');
    try {
      const res = await recommendationService.getRecommendedIssues();
      setIssues(res.issues);
      setTotalCount(res.issues.length);
      setIsDemoFallback(res.isDemoFallback);
      setPage(1);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load issues from recommended repositories'));
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchRepoUrlIssues = async () => {
    const trimmed = repoUrlInput.trim();
    if (!trimmed) {
      toast.error('Paste a public GitHub repository URL or owner/repo.');
      return;
    }
    setLoading(true);
    setError(null);
    setDiscoveryMode('repo-url');
    try {
      const data = await githubService.analyzeRepositoryUrl(trimmed);
      setIssues(data.issues);
      setTotalCount(data.issues.length);
      setIsDemoFallback(false);
      setPage(1);
      toast.success(`Loaded ${data.issues.length} open issues from ${data.repository.fullName}`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not fetch issues for this repository URL'));
    } finally {
      setLoading(false);
    }
  };

  const runSearch = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      setError(null);
      setDiscoveryMode('search');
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
    if (searchParams.get('repo')) {
      void runSearch(1);
    } else if (user) {
      void loadRecommendedIssues();
    } else {
      void runSearch(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const handleInspectIssue = (issue: GitHubIssueSummary) => {
    recordViewedIssue({
      id: issue.id,
      number: issue.number,
      title: issue.title,
      repositoryFullName: issue.repositoryFullName,
      htmlUrl: issue.htmlUrl,
    });
    setSelectedIssue(issue);
  };

  return (
    <DashboardLayout
      title="Find Issues"
      subtitle="Skill-matched open GitHub issues categorized as Good Match, Learning Opportunity, or Advanced — inspecting issue content beyond labels."
    >
      <div className="space-y-5">
        <div className="rounded-lg border border-[#292929] bg-[#111111] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#999999]" />
              Inspect Open Issues From Any GitHub Repository URL
            </h2>
            <span className="text-[11px] text-[#737373]">
              Fetches live open GitHub issues and detects misleading labels.
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              value={repoUrlInput}
              onChange={(e) => setRepoUrlInput(e.target.value)}
              placeholder="Paste a GitHub repository URL (e.g. https://github.com/expressjs/express)"
              className="flex-1 px-3.5 py-2 rounded-lg bg-[#0B0B0B] border border-[#292929] text-xs text-[#F5F5F5] placeholder-[#737373] outline-none focus:border-[#737373]"
            />
            <Button size="sm" loading={loading && discoveryMode === 'repo-url'} onClick={() => void fetchRepoUrlIssues()}>
              Fetch Repository Issues
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#292929] bg-[#111111] p-1 w-fit">
          <button
            onClick={() => void loadRecommendedIssues()}
            className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
              discoveryMode === 'recommended'
                ? 'bg-[#F5F5F5] text-[#050505]'
                : 'text-[#999999] hover:text-[#F5F5F5]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            From Recommended Repositories
          </button>
          <button
            onClick={() => void runSearch(1)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
              discoveryMode === 'search'
                ? 'bg-[#F5F5F5] text-[#050505]'
                : 'text-[#999999] hover:text-[#F5F5F5]'
            }`}
          >
            Global GitHub Issue Search
          </button>
        </div>

        <IssueFilters
          values={filters}
          onChange={setFilters}
          onSubmit={() => void runSearch(1)}
          loading={loading}
        />

        {isDemoFallback && (
          <div className="p-3.5 rounded-lg border border-amber-500/35 bg-amber-500/10 text-xs text-amber-200">
            GitHub issue search API was rate-limited or unreachable. Displaying clearly labeled{' '}
            <strong>Sample Demo Issues</strong>.
          </div>
        )}

        {error && (
          <ErrorState
            message={error}
            onRetry={() => (discoveryMode === 'recommended' ? loadRecommendedIssues() : runSearch(page))}
          />
        )}

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : issues.length === 0 ? (
          <div className="rounded-lg border border-[#292929] bg-[#111111] p-10 text-center text-xs text-[#999999]">
            No open issues matched those criteria. Try another repository URL or broaden your filters.
          </div>
        ) : (
          <>
            <div className="text-xs text-[#999999]">
              Showing {issues.length} scored open issues
              {discoveryMode === 'search' ? ` (Total GitHub matches: ${totalCount.toLocaleString()})` : ''}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {issues.map((issue) => (
                <IssueCard
                  key={issue.id}
                  issue={issue}
                  onInspect={handleInspectIssue}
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

            {discoveryMode === 'search' && (
              <div className="flex items-center justify-center gap-3 pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1 || loading}
                  onClick={() => runSearch(page - 1)}
                >
                  Previous
                </Button>
                <span className="text-xs font-medium text-[#CCCCCC]">Page {page}</span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={issues.length < 12 || loading}
                  onClick={() => runSearch(page + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      <IssueDetails issue={selectedIssue} onClose={() => setSelectedIssue(null)} />
    </DashboardLayout>
  );
}
