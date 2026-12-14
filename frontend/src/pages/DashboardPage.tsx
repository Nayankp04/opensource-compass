import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Clock,
  ExternalLink,
  FolderGit2,
  GitPullRequest,
  Github,
  Sparkles,
  Star,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { StatsCard } from '../components/dashboard/StatsCard';
import { SkillsCard } from '../components/dashboard/SkillsCard';
import { ActivityChart } from '../components/dashboard/ActivityChart';
import { DeveloperIntelligenceSummary } from '../components/dashboard/DeveloperIntelligenceSummary';
import { ArtThumbnail3D } from '../components/animations/ArtThumbnail3D';
import { CompassIllustration } from '../components/animations/CompassIllustration';
import { TiltCard } from '../components/animations/TiltCard';
import { IssueCard } from '../components/issues/IssueCard';
import { IssueDetails } from '../components/issues/IssueDetails';
import { CardSkeleton } from '../components/common/Skeleton';
import { ErrorState } from '../components/common/ErrorState';
import { Button } from '../components/common/Button';
import { useAuth } from '../hooks/useAuth';
import { useUserContext } from '../context/UserContext';
import { useRecommendations } from '../hooks/useRecommendations';
import { githubService } from '../services/githubService';
import { contributionService } from '../services/contributionService';
import { extractErrorMessage } from '../services/api';
import { GitHubUserSummary } from '../types/github';
import { GitHubIssueSummary } from '../types/issue';
import { ContributionEvidenceSummary } from '../types/user';
import { LearningPathItem, StructuredLearningRoadmap } from '../types/contribution';

export function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    profile,
    contributions,
    savedIssues,
    savedRepositories,
    recentlyViewedIssues,
    recordViewedIssue,
    refreshContributions,
  } = useUserContext();
  const { repositories, issues, isDemoFallback, loading, error, loadRecommendations } =
    useRecommendations();

  const [ghUser, setGhUser] = useState<GitHubUserSummary | null>(null);
  const [ghContrib, setGhContrib] = useState<ContributionEvidenceSummary | null>(null);
  const [learningItems, setLearningItems] = useState<LearningPathItem[]>([]);
  const [activeRoadmap, setActiveRoadmap] = useState<StructuredLearningRoadmap | null>(null);
  const [selectedIssue, setSelectedIssue] = useState<GitHubIssueSummary | null>(null);

  useEffect(() => {
    loadRecommendations();
    contributionService
      .getLearningRecommendations()
      .then(setLearningItems)
      .catch(() => {});
    contributionService
      .getLearningRoadmap()
      .then(setActiveRoadmap)
      .catch(() => {});
    githubService
      .getContributions()
      .then(setGhContrib)
      .catch(() => {});
  }, [loadRecommendations]);

  useEffect(() => {
    const username = profile?.githubUsername || user?.githubUsername;
    if (!username) {
      setGhUser(null);
      return;
    }
    githubService
      .getProfile(username)
      .then(setGhUser)
      .catch(() => {});
  }, [profile?.githubUsername, user?.githubUsername]);

  const languageChartData = useMemo(() => {
    if (profile?.observedEvidence?.languageBytes) {
      const entries = Object.entries(profile.observedEvidence.languageBytes)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6);
      if (entries.length > 0) {
        return entries.map(([name, bytes]) => ({
          name,
          value: Math.max(1, Math.round(bytes / 1024)),
        }));
      }
    }
    const langs = [
      ...(profile?.primaryLanguages || []),
      ...(profile?.secondaryLanguages || []),
      ...(profile?.programmingLanguages || []),
    ];
    const unique = Array.from(new Set(langs)).slice(0, 6);
    return unique.map((lang, i) => ({
      name: lang,
      value: Math.max(10, 100 - i * 15),
    }));
  }, [profile]);

  const avgSkillCompatibility = useMemo(() => {
    const scored = issues.filter((i) => typeof i.match?.overallScore === 'number');
    if (scored.length === 0) return null;
    return Math.round(
      scored.reduce((s, i) => s + (i.match?.components.skillCompatibility || i.match?.overallScore || 0), 0) /
        scored.length
    );
  }, [issues]);

  const avgReadiness = useMemo(() => {
    const scored = issues.filter((i) => typeof i.match?.readiness?.readinessScore === 'number');
    if (scored.length === 0) return null;
    return Math.round(
      scored.reduce((s, i) => s + (i.match?.readiness.readinessScore || 0), 0) / scored.length
    );
  }, [issues]);

  const detectedStackSummary = useMemo(() => {
    const stack = Array.from(
      new Set([
        ...(profile?.primaryLanguages || []),
        ...(profile?.programmingLanguages || []),
      ])
    ).slice(0, 3);
    return stack.length > 0 ? stack.join(' · ') : 'your analyzed GitHub stack';
  }, [profile]);

  const submittedOrMergedCount = contributions.filter(
    (c) => c.status === 'PR Submitted' || c.status === 'Merged'
  ).length;
  const mergedCount = contributions.filter((c) => c.status === 'Merged').length;
  const publicRepoCount = ghUser?.publicRepos ?? profile?.observedEvidence?.repoCount ?? 0;
  const realPrCount =
    typeof ghContrib?.pullRequestsCreated === 'number'
      ? ghContrib.pullRequestsCreated
      : submittedOrMergedCount;
  const completedStagesCount =
    activeRoadmap?.stages.filter((s) => s.completed).length ?? 0;

  return (
    <DashboardLayout
      title={`Hello, ${user?.displayName?.split(' ')[0] || 'Developer'}!`}
      subtitle="Welcome back! Based on your GitHub activity, here are repositories and issues that match your current skills."
    >
      <div className="space-y-6">
        {isDemoFallback && (
          <div className="p-3.5 rounded-2xl glass-card border-amber-500/40 text-xs text-amber-800 dark:text-amber-300">
            GitHub API rate limit or network restriction encountered. Showing clearly marked{' '}
            <strong>Sample Demo Data</strong> until live GitHub access resumes.
          </div>
        )}

        {/* Hero Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5 space-y-4">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#09090B] dark:text-[#F4EFE8] leading-tight">
              Welcome back, {user?.displayName?.split(' ')[0] || 'Developer'}!
            </h1>
            <p className="text-sm sm:text-base font-medium text-[#64748B] dark:text-slate-300">
              Based on your GitHub activity across <span className="text-[#FFB347] font-semibold">{detectedStackSummary}</span>, here are repositories and issues that match your current skills.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/repositories" className="inline-block">
                <span className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F07D24] to-[#FFB347] text-[#120C08] font-bold text-sm px-6 py-3 shadow-[0_12px_28px_-8px_rgba(240,125,36,0.5)] hover:opacity-95 transition">
                  Explore Repositories
                  <ArrowRight className="w-4 h-4" />
                </span>
              </Link>
              <Link to="/ai-assistant" className="inline-block">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#FFB347]/35 bg-[#FFB347]/10 text-[#120C08] dark:text-[#F4EFE8] font-semibold text-sm px-5 py-3 hover:bg-[#FFB347]/20 transition">
                  AI Assistant
                </span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-3 flex justify-center">
            <CompassIllustration compact />
          </div>

          <div className="lg:col-span-4">
            <TiltCard intensity={4}>
              <div className="glass-card rounded-3xl p-5 flex items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-[#09090B] dark:text-[#F4EFE8]">
                    <Github className="w-4 h-4 text-[#FFB347]" />
                    @{ghUser?.login || profile?.githubUsername || user?.githubUsername || 'github'}
                  </div>
                  <p className="text-2xl font-extrabold capitalize text-[#09090B] dark:text-white">
                    {profile?.developerLevel || profile?.experienceLevel || 'Intermediate'}
                  </p>
                  <p className="text-xs font-semibold text-[#64748B] dark:text-slate-300">
                    {publicRepoCount} public repos · Developer Level
                  </p>
                </div>

                <div className="flex flex-col items-center shrink-0">
                  <div className="relative w-20 h-20 flex items-center justify-center">
                    <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
                      <circle
                        cx="40"
                        cy="40"
                        r="32"
                        fill="none"
                        stroke="rgba(240,125,36,0.18)"
                        strokeWidth="8"
                      />
                      <circle
                        cx="40"
                        cy="40"
                        r="32"
                        fill="none"
                        stroke="url(#heroRingGrad)"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={201}
                        strokeDashoffset={201 - ((avgSkillCompatibility ?? 0) / 100) * 201}
                      />
                      <defs>
                        <linearGradient id="heroRingGrad" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#F07D24" />
                          <stop offset="100%" stopColor="#FFB347" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <span className="absolute text-base font-extrabold text-[#09090B] dark:text-white">
                      {avgSkillCompatibility !== null ? `${avgSkillCompatibility}%` : '—'}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-300 mt-1">
                    Skill Match
                  </span>
                </div>
              </div>
            </TiltCard>
          </div>
        </div>

        {/* Row 2: 4 KPI Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatsCard
            label="Public Repositories"
            value={publicRepoCount}
            icon={<FolderGit2 className="w-5 h-5" />}
            accent="purple"
            ringPercent={Math.min(100, Math.max(10, publicRepoCount * 4))}
            hint={ghUser ? `@${ghUser.login} · ${ghUser.followers} followers` : 'Link GitHub in Profile'}
          />
          <StatsCard
            label="Readiness Score"
            value={avgReadiness ?? 0}
            displayValue={avgReadiness !== null ? `${avgReadiness}%` : '—'}
            icon={<Sparkles className="w-5 h-5" />}
            accent="cyan"
            ringPercent={avgReadiness ?? 0}
            hint={avgReadiness !== null ? 'Verified issue readiness' : 'Analyze profile to compute'}
          />
          <StatsCard
            label="Pull Requests"
            value={realPrCount}
            icon={<GitPullRequest className="w-5 h-5" />}
            accent="blue"
            ringPercent={
              contributions.length > 0
                ? Math.round((submittedOrMergedCount / contributions.length) * 100)
                : realPrCount > 0
                  ? 75
                  : 0
            }
            hint={
              typeof ghContrib?.pullRequestsCreated === 'number'
                ? `${ghContrib.pullRequestsCreated} GitHub PRs · ${mergedCount} merged tracked`
                : `${mergedCount} merged · ${contributions.length} tracked`
            }
          />
          <StatsCard
            label="Saved Items"
            value={savedIssues.length + savedRepositories.length}
            icon={<Bookmark className="w-5 h-5" />}
            accent="green"
            ringPercent={Math.min(100, (savedIssues.length + savedRepositories.length) * 15)}
            hint={`${savedRepositories.length} repos · ${savedIssues.length} issues`}
          />
        </div>

        {/* Row 3: Two-Column Insights & Recommended Repositories */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-6 space-y-5 flex flex-col justify-between">
            <div className="glass-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#09090B] dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#FFB347]" />
                  Your Personalized Insights
                </h2>
                <Link
                  to="/profile"
                  className="text-xs font-bold text-[#F07D24] dark:text-[#FFB347] hover:underline flex items-center gap-1"
                >
                  View Details <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#F07D24] to-[#FFB347] text-[#120C08] flex items-center justify-center text-lg font-extrabold shadow-lg shadow-[#F07D24]/30 shrink-0">
                  {avgSkillCompatibility !== null ? `${avgSkillCompatibility}%` : '—'}
                </div>
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[#09090B] dark:text-white">
                    Your skill compatibility with recommended projects
                  </p>
                  <p className="text-xs font-medium text-[#09090B] dark:text-slate-300">
                    {avgSkillCompatibility !== null
                      ? `Tailored for ${profile?.developerLevel || profile?.experienceLevel || 'your'} level across ${detectedStackSummary}.`
                      : `Connect & refresh your GitHub intelligence to compute live fit across ${detectedStackSummary}.`}
                  </p>
                </div>
              </div>
              <div className="h-56">
                <ActivityChart
                  variant="bar"
                  data={languageChartData}
                  title="Language Stack Activity"
                />
              </div>
            </div>

            {/* Top Recommended Issues preview */}
            <div className="glass-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#09090B] dark:text-white">
                  Top Recommended Issues
                </h2>
                <Link
                  to="/issues"
                  className="text-xs font-bold text-[#F07D24] dark:text-[#FFB347] hover:underline flex items-center gap-1"
                >
                  View All <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
              </div>
              {issues.length === 0 && !loading ? (
                <div className="rounded-2xl reading-surface p-4 text-xs font-medium text-[#09090B] dark:text-slate-300">
                  No personalized issues loaded yet. Click &ldquo;Refresh My Developer Profile&rdquo; or open Find Issues to search GitHub.
                </div>
              ) : (
                issues.slice(0, 2).map((issue) => {
                  const badgeText =
                    issue.match?.readiness?.status ||
                    (typeof issue.match?.overallScore === 'number'
                      ? `${issue.match.overallScore}% Match`
                      : 'Open Issue');
                  return (
                    <div
                      key={issue.id}
                      className="rounded-2xl reading-surface border border-white/10 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <span className="inline-block rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 text-xs font-bold">
                          {badgeText}
                        </span>
                        <p className="text-sm font-bold text-[#09090B] dark:text-white truncate">
                          {issue.title}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-300 truncate">
                          <span>{issue.repositoryFullName}</span>
                          <a
                            href={issue.htmlUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#FFB347] hover:underline"
                          >
                            GitHub <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          recordViewedIssue({
                            id: issue.id,
                            number: issue.number,
                            title: issue.title,
                            repositoryFullName: issue.repositoryFullName,
                            htmlUrl: issue.htmlUrl,
                          });
                          setSelectedIssue(issue);
                        }}
                        className="shrink-0 rounded-full bg-gradient-to-r from-[#F07D24] to-[#FFB347] text-[#120C08] text-xs font-bold px-4 py-2 shadow-sm hover:opacity-95 transition flex items-center gap-1 cursor-pointer"
                      >
                        View Issue <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Recommended Repositories + Let AI Guide You Banner */}
          <div className="lg:col-span-6 space-y-5 flex flex-col justify-between">
            <div className="glass-card rounded-3xl p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#09090B] dark:text-white flex items-center gap-2">
                  <Github className="w-4 h-4 text-[#FFB347]" aria-hidden="true" />
                  Recommended Repositories
                </h2>
                <Link
                  to="/repositories"
                  className="text-xs font-bold text-[#F07D24] dark:text-[#FFB347] hover:underline flex items-center gap-1"
                >
                  View All <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
              </div>

              {error && <ErrorState message={error} onRetry={loadRecommendations} />}

              {loading ? (
                <div className="space-y-3">
                  <CardSkeleton />
                  <CardSkeleton />
                </div>
              ) : repositories.length === 0 ? (
                <div className="rounded-2xl reading-surface p-5 text-xs font-medium text-[#09090B] dark:text-slate-300">
                  No repository recommendations available yet. Analyze your GitHub profile or explore repositories directly.
                </div>
              ) : (
                <div className="space-y-3">
                  {repositories.slice(0, 3).map((repo, idx) => {
                    const [owner, name] = repo.fullName.split('/');
                    const rawScore = repo.matchScore;
                    const matchPct =
                      typeof rawScore === 'number'
                        ? Math.round(rawScore <= 1 ? rawScore * 100 : rawScore)
                        : null;
                    return (
                      <div
                        key={repo.id}
                        className="rounded-2xl reading-surface border border-white/10 p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-14 h-14 shrink-0">
                            <ArtThumbnail3D variant={idx} label={repo.language || 'OSS'} />
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-extrabold text-[#09090B] dark:text-white truncate">
                                {repo.fullName}
                              </h3>
                              {matchPct !== null && (
                                <span className="text-xs font-bold text-[#FFB347]">
                                  {matchPct}%
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-medium text-[#64748B] dark:text-slate-300 line-clamp-1">
                              {repo.description || 'Open-source repository matched to your stack.'}
                            </p>
                            <div className="flex items-center gap-3 text-xs font-semibold text-[#64748B] dark:text-slate-300">
                              <span className="inline-flex items-center gap-0.5">
                                <Star className="w-3 h-3 text-amber-500 fill-amber-400" aria-hidden="true" />
                                {repo.stargazersCount.toLocaleString()}
                              </span>
                              <span>· {repo.language || 'Multi'}</span>
                              <a
                                href={repo.htmlUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-0.5 text-[#FFB347] hover:underline"
                              >
                                GitHub <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() =>
                              navigate(`/repositories/${encodeURIComponent(`${owner}__${name}`)}`, {
                                state: { repo },
                              })
                            }
                            className="rounded-full bg-gradient-to-r from-[#F07D24] to-[#FFB347] text-[#120C08] text-xs font-bold px-4 py-2 shadow-sm hover:opacity-95 transition flex items-center gap-1 cursor-pointer"
                          >
                            Explore <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <button
                            onClick={async () => {
                              try {
                                await contributionService.saveRepository({
                                  repositoryId: repo.id,
                                  fullName: repo.fullName,
                                  description: repo.description || '',
                                  language: repo.language,
                                  stars: repo.stargazersCount,
                                  repositoryUrl: repo.htmlUrl,
                                });
                                await refreshContributions();
                                toast.success(`Saved ${repo.fullName}`);
                              } catch (err) {
                                toast.error(extractErrorMessage(err));
                              }
                            }}
                            className="p-2 rounded-full hover:bg-[#F07D24]/15 text-[#09090B] dark:text-slate-200 cursor-pointer"
                            aria-label={`Save ${repo.fullName}`}
                          >
                            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Warm Obsidian-Amber "Let AI Guide You" Banner */}
            <div className="rounded-3xl p-6 bg-gradient-to-r from-[#23170F] via-[#3A2210] to-[#F07D24]/90 text-[#F4EFE8] border border-[#FFB347]/30 shadow-[0_24px_54px_-16px_rgba(240,125,36,0.35)] flex items-center justify-between gap-4 relative overflow-hidden">
              <div className="space-y-3 relative z-10 max-w-sm">
                <p className="text-lg font-extrabold flex items-center gap-2 text-[#F4EFE8]">
                  <Sparkles className="w-4 h-4 text-[#FFB347]" aria-hidden="true" />
                  AI Contribution Mentor
                </p>
                <p className="text-xs text-[#F4EFE8]/90 leading-relaxed">
                  Paste any GitHub issue URL to get a step-by-step fix plan, or paste any repository URL to explore its architecture and contribution ideas.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to="/ai-assistant?mode=solve-issue"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FFB347] text-[#120C08] font-bold text-xs px-4 py-2.5 shadow-md hover:opacity-95 transition"
                  >
                    Solve an Issue
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/ai-assistant?mode=understand-repo"
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/15 text-[#F4EFE8] border border-white/25 font-bold text-xs px-4 py-2.5 hover:bg-white/25 transition"
                  >
                    Understand Repo
                  </Link>
                </div>
              </div>
              <img
                src="/images/ai-robot-3d.jpg"
                alt="AI contribution assistant"
                className="w-24 h-24 rounded-2xl object-cover shrink-0 shadow-xl border border-[#FFB347]/40 hidden sm:block"
              />
            </div>
          </div>
        </div>

        {/* Row 4: Full Developer Intelligence & Skills */}
        <DeveloperIntelligenceSummary />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <SkillsCard user={user} profile={profile} />
          </div>

          {/* Active Learning Roadmap + Saved Repositories + Recently Viewed */}
          <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Active Learning Roadmap */}
            <div className="glass-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#FFB347]" />
                  Active Learning Roadmap
                </h3>
                <Link
                  to="/learning"
                  className="text-xs font-semibold text-[#F07D24] dark:text-[#FFB347] hover:underline flex items-center gap-1"
                >
                  Open <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {activeRoadmap ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#FFB347]">Goal: {activeRoadmap.goal}</span>
                    <span className="text-[#64748B] dark:text-slate-300">
                      {completedStagesCount}/{activeRoadmap.stages.length} stages
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {activeRoadmap.stages.map((st) => (
                      <div key={st.stageNumber} className="p-2 rounded-xl reading-surface flex items-center justify-between text-xs">
                        <span className="truncate font-medium">L{st.stageNumber}: {st.title}</span>
                        <span className={st.completed ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
                          {st.completed ? 'Done' : 'Active'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {learningItems.slice(0, 3).map((item) => (
                    <div key={item.documentId} className="p-2.5 rounded-xl reading-surface text-xs">
                      <span className="font-semibold">{item.skillName}</span>
                      <span className="ml-2 text-[10px] uppercase text-[#FFB347] font-bold">{item.level}</span>
                    </div>
                  ))}
                  {learningItems.length === 0 && (
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      Set your learning goal in Learning Roadmap to generate a 4-level project path.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Saved Repositories & Recently Viewed Issues */}
            <div className="glass-card rounded-3xl p-5 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-[#FFB347]" />
                    Saved Repositories ({savedRepositories.length})
                  </h3>
                  <Link to="/saved" className="text-xs font-semibold text-[#F07D24] dark:text-[#FFB347] hover:underline">
                    Manage
                  </Link>
                </div>
                {savedRepositories.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    Bookmark repositories from Explore Repositories to track them here.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {savedRepositories.slice(0, 3).map((sr) => (
                      <a
                        key={sr.documentId}
                        href={sr.repositoryUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block p-2 rounded-xl reading-surface text-xs font-semibold hover:border-[#FFB347]/40 transition truncate"
                      >
                        {sr.fullName}
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-white/10">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#D9BC85]" />
                  Recently Viewed Issues ({recentlyViewedIssues.length})
                </h3>
                {recentlyViewedIssues.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    Issues you inspect appear here for quick follow-up.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {recentlyViewedIssues.slice(0, 3).map((ri) => (
                      <a
                        key={ri.id}
                        href={ri.htmlUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block p-2 rounded-xl reading-surface text-xs truncate hover:border-[#FFB347]/40 transition"
                      >
                        #{ri.number} {ri.title} <span className="text-[#64748B]">· {ri.repositoryFullName}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Row 5: Recommended Issues */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold">Recommended Issues</h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Explainable compatibility scores (0–100) with developer readiness and evidence.
              </p>
            </div>
            <Link to="/issues">
              <Button variant="secondary" size="sm" icon={<ArrowRight className="w-3.5 h-3.5" />}>
                Open Issue Finder
              </Button>
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <CardSkeleton />
              <CardSkeleton />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {issues.slice(0, 4).map((issue) => (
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
                      toast.success('Issue saved to your tracker!');
                    } catch (err) {
                      toast.error(extractErrorMessage(err));
                    }
                  }}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <IssueDetails issue={selectedIssue} onClose={() => setSelectedIssue(null)} />
    </DashboardLayout>
  );
}
