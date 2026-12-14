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
      subtitle="Skill-matched open GitHub issues categorized as Good Match, Learning Opportunity, or Advanced — analyzing issue body beyond labels."
    >
      <div className="space-y-6">
        {/* Method B: Paste GitHub Repository URL */}
        <div className="glass-card rounded-3xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#FFB347]" />
              Method B: Inspect Open Issues From Any GitHub Repository URL
            </h2>
            <span className="text-[11px] text-[#64748B] dark:text-slate-400">
              Validates the URL, fetches real open GitHub issues, and detects misleading labels.
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={repoUrlInput}
              onChange={(e) => setRepoUrlInput(e.target.value)}
              placeholder="Paste a GitHub repository URL to discover suitable issues (e.g. https://github.com/expressjs/express)"
              className="flex-1 px-4 py-2.5 rounded-2xl reading-surface text-sm outline-none focus:border-[#FFB347]"
            />
            <Button loading={loading && discoveryMode === 'repo-url'} onClick={() => void fetchRepoUrlIssues()}>
              Fetch Repository Issues
            </Button>
          </div>
        </div>

        {/* Switch between Recommended vs Filter Search */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void loadRecommendedIssues()}
            className={`px-4 py-2 rounded-2xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              discoveryMode === 'recommended'
                ? 'bg-gradient-to-r from-[#F07D24] to-[#FFB347] text-[#120C08]'
                : 'glass-card text-[#64748B] dark:text-slate-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Method A: From Recommended Repositories
          </button>
          <button
            onClick={() => void runSearch(1)}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer ${
              discoveryMode === 'search'
                ? 'bg-gradient-to-r from-[#F07D24] to-[#FFB347] text-[#120C08]'
                : 'glass-card text-[#64748B] dark:text-slate-300'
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
          <div className="p-3.5 rounded-2xl glass-card border-amber-500/40 text-xs text-amber-800 dark:text-amber-300">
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
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : issues.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center text-sm text-[#64748B]">
            No open issues matched those criteria. Try another repository URL or broaden your filters.
          </div>
        ) : (
          <>
            <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
              Showing {issues.length} scored open issues
              {discoveryMode === 'search' ? ` (Total GitHub matches: ${totalCount.toLocaleString()})` : ''}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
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
            )}
          </>
        )}
      </div>

      <IssueDetails issue={selectedIssue} onClose={() => setSelectedIssue(null)} />
    </DashboardLayout>
  );
}
