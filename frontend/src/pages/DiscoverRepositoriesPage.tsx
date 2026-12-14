import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link2, Sparkles, UserCheck } from 'lucide-react';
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
import { recommendationService } from '../services/recommendationService';
import { contributionService } from '../services/contributionService';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useUserContext } from '../context/UserContext';
import { GitHubRepositorySummary } from '../types/repository';

export function DiscoverRepositoriesPage() {
  const { user } = useAuth();
  const { profile, savedRepositories, refreshContributions } = useUserContext();
  const [viewMode, setViewMode] = useState<'recommended' | 'search'>('recommended');
  const [filters, setFilters] = useState<RepositoryFilterValues>({
    q: '',
    language: 'all',
    technology: '',
    difficulty: 'all',
    topic: '',
    minStars: 50,
    category: 'all',
    activity: 'recent',
    beginnerFriendly: false,
  });

  const [manualUrl, setManualUrl] = useState('');
  const [analyzingUrl, setAnalyzingUrl] = useState(false);
  const [analyzedRepo, setAnalyzedRepo] = useState<GitHubRepositorySummary | null>(null);

  const [page, setPage] = useState(1);
  const [repos, setRepos] = useState<GitHubRepositorySummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isDemoFallback, setIsDemoFallback] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPersonalized = useCallback(async () => {
    setLoading(true);
    setError(null);
    setViewMode('recommended');
    try {
      const res = await recommendationService.getRecommendedRepositories();
      setRepos(res.repositories);
      setTotalCount(res.repositories.length);
      setIsDemoFallback(res.isDemoFallback);
      setPage(1);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load personalized repository recommendations'));
    } finally {
      setLoading(false);
    }
  }, []);

  const runSearch = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      setError(null);
      setViewMode('search');
      try {
        const combinedQuery = [filters.q.trim(), filters.technology.trim()].filter(Boolean).join(' ');
        const res = await githubService.searchRepositories({
          q: combinedQuery,
          language: filters.language,
          difficulty: filters.beginnerFriendly ? 'beginner' : filters.difficulty,
          topic: filters.topic || filters.technology,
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
    if (user) {
      void loadPersonalized();
    } else {
      void runSearch(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const handleAnalyzeUrl = async () => {
    const trimmed = manualUrl.trim();
    if (!trimmed) {
      toast.error('Paste a public GitHub repository URL or owner/repo.');
      return;
    }
    setAnalyzingUrl(true);
    try {
      const data = await githubService.analyzeRepositoryUrl(trimmed);
      setAnalyzedRepo(data.repository);
      toast.success(`Analyzed ${data.repository.fullName}`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Invalid or inaccessible GitHub repository URL'));
    } finally {
      setAnalyzingUrl(false);
    }
  };

  const filteredRecommended = useMemo(() => {
    if (viewMode !== 'recommended') return repos;
    return repos.filter((repo) => {
      if (filters.language !== 'all' && repo.language?.toLowerCase() !== filters.language.toLowerCase()) {
        return false;
      }
      if (filters.beginnerFriendly && repo.recommendationDetails?.estimatedComplexity !== 'beginner') {
        return false;
      }
      if (
        filters.difficulty !== 'all' &&
        repo.recommendationDetails?.estimatedComplexity !== filters.difficulty
      ) {
        return false;
      }
      const techNeedle = (filters.technology || filters.q).trim().toLowerCase();
      if (techNeedle) {
        const hay = `${repo.fullName} ${repo.description || ''} ${repo.language || ''} ${repo.topics.join(' ')}`.toLowerCase();
        if (!hay.includes(techNeedle)) return false;
      }
      return repo.stargazersCount >= filters.minStars;
    });
  }, [repos, filters, viewMode]);

  const displayedRepos = viewMode === 'recommended' ? filteredRecommended : repos;

  const saveRepoHandler = async (r: GitHubRepositorySummary) => {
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
  };

  const demonstrated =
    profile?.confirmedSkills?.length
      ? profile.confirmedSkills
      : profile?.primaryLanguages || [];
  const emerging = profile?.probableSkills || profile?.secondaryLanguages || [];
  const interests = profile?.interests || [];
  const toImprove = profile?.skillGaps || [];

  return (
    <DashboardLayout
      title="Explore Repositories"
      subtitle="Personalized GitHub repository recommendations matched to your observed skill profile — or paste any repository URL to analyze."
    >
      <div className="space-y-6">
        {/* Developer Skill Profile Separation */}
        {profile && (
          <div className="glass-card rounded-3xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#FFB347]" />
                Your Developer Skill Profile
              </h2>
              <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                Inferred cautiously from GitHub repository evidence and preferences — not an absolute proficiency claim.
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-2xl reading-surface space-y-1.5">
                <p className="font-bold text-emerald-400">Demonstrated Skills</p>
                <div className="flex flex-wrap gap-1">
                  {demonstrated.length > 0 ? demonstrated.slice(0, 6).map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">{s}</span>
                  )) : <span className="text-[#64748B]">Analyze profile</span>}
                </div>
              </div>
              <div className="p-3 rounded-2xl reading-surface space-y-1.5">
                <p className="font-bold text-[#FFB347]">Emerging Skills</p>
                <div className="flex flex-wrap gap-1">
                  {emerging.length > 0 ? emerging.slice(0, 6).map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded-full bg-[#F07D24]/15 text-[#FFB347]">{s}</span>
                  )) : <span className="text-[#64748B]">None listed yet</span>}
                </div>
              </div>
              <div className="p-3 rounded-2xl reading-surface space-y-1.5">
                <p className="font-bold text-cyan-400">Interests</p>
                <div className="flex flex-wrap gap-1">
                  {interests.length > 0 ? interests.slice(0, 6).map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300">{s}</span>
                  )) : <span className="text-[#64748B]">Update in Profile</span>}
                </div>
              </div>
              <div className="p-3 rounded-2xl reading-surface space-y-1.5">
                <p className="font-bold text-amber-300">Needs Improvement</p>
                <div className="flex flex-wrap gap-1">
                  {toImprove.length > 0 ? toImprove.slice(0, 6).map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300">{s}</span>
                  )) : <span className="text-[#64748B]">None identified</span>}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Manual Repository Analysis by URL */}
        <div className="glass-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#FFB347]" />
              Analyze Any Public GitHub Repository URL
            </h2>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              placeholder="Paste any public GitHub URL (e.g. https://github.com/fastapi/fastapi)"
              className="flex-1 px-4 py-2.5 rounded-2xl reading-surface text-sm outline-none focus:border-[#FFB347]"
            />
            <Button loading={analyzingUrl} onClick={() => void handleAnalyzeUrl()}>
              Analyze Repository
            </Button>
          </div>
          {analyzedRepo && (
            <div className="pt-2">
              <RepositoryCard
                repo={analyzedRepo}
                isSaved={savedRepositories.some((s) => s.fullName === analyzedRepo.fullName)}
                onSave={saveRepoHandler}
              />
            </div>
          )}
        </div>

        {/* Personalized vs Search Switch */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="glass-card rounded-2xl p-1.5 inline-flex gap-1.5">
            <button
              onClick={() => void loadPersonalized()}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'recommended'
                  ? 'bg-gradient-to-r from-[#F07D24] to-[#FFB347] text-[#120C08]'
                  : 'text-[#64748B] dark:text-slate-300'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Personalized For You
            </button>
            <button
              onClick={() => void runSearch(1)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                viewMode === 'search'
                  ? 'bg-gradient-to-r from-[#F07D24] to-[#FFB347] text-[#120C08]'
                  : 'text-[#64748B] dark:text-slate-300'
              }`}
            >
              Live GitHub Search
            </button>
          </div>
        </div>

        <RepositoryFilters
          values={filters}
          onChange={setFilters}
          onSubmit={() => void runSearch(1)}
          loading={loading}
        />

        {isDemoFallback && (
          <div className="p-3.5 rounded-2xl glass-card border-amber-500/40 text-xs text-amber-800 dark:text-amber-300">
            GitHub search API was unavailable or rate-limited. Displaying clearly labeled{' '}
            <strong>Sample Demo Repositories</strong>.
          </div>
        )}

        {error && (
          <ErrorState
            message={error}
            onRetry={() => (viewMode === 'recommended' ? loadPersonalized() : runSearch(page))}
          />
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <CardSkeleton key={idx} />
            ))}
          </div>
        ) : displayedRepos.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center text-sm text-[#64748B]">
            No repositories matched those filters. Click &ldquo;Search GitHub&rdquo; or broaden your filters.
          </div>
        ) : (
          <>
            <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
              Showing {displayedRepos.length} repositories
              {viewMode === 'search' ? ` (Total GitHub matches: ${totalCount.toLocaleString()})` : ' tailored to your skills'}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {displayedRepos.map((repo) => (
                <RepositoryCard
                  key={repo.id}
                  repo={repo}
                  isSaved={savedRepositories.some((s) => s.fullName === repo.fullName)}
                  onSave={saveRepoHandler}
                />
              ))}
            </div>

            {viewMode === 'search' && (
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
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
