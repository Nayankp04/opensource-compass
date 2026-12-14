import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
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
import { RecommendationPanel } from '../components/dashboard/RecommendationPanel';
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
import { LearningPathItem } from '../types/contribution';

export function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { profile, contributions, savedIssues, savedRepositories, refreshContributions } =
    useUserContext();
  const { repositories, issues, isDemoFallback, loading, error, loadRecommendations } =
    useRecommendations();

  const [ghUser, setGhUser] = useState<GitHubUserSummary | null>(null);
  const [learningItems, setLearningItems] = useState<LearningPathItem[]>([]);
  const [selectedIssue, setSelectedIssue] = useState<GitHubIssueSummary | null>(null);

  useEffect(() => {
    loadRecommendations();
    contributionService
      .getLearningRecommendations()
      .then(setLearningItems)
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

  const inProgressCount = contributions.filter((c) => c.status === 'In Progress').length;
  const submittedOrMergedCount = contributions.filter(
    (c) => c.status === 'PR Submitted' || c.status === 'Merged'
  ).length;
  const mergedCount = contributions.filter((c) => c.status === 'Merged').length;
  const publicRepoCount = ghUser?.publicRepos ?? profile?.observedEvidence?.repoCount ?? 0;

  return (
    <DashboardLayout
      title={`Hello, ${user?.displayName?.split(' ')[0] || 'Developer'}!`}
      subtitle="Your personalized open-source discovery, readiness, and AI contribution dashboard."
    >
      <div className="space-y-6">
        {isDemoFallback && (
          <div className="p-3.5 rounded-2xl glass-card border-amber-500/40 text-xs text-amber-800 dark:text-amber-300">
            GitHub API rate limit or network restriction encountered. Showing clearly marked{' '}
            <strong>Sample Demo Data</strong> until live GitHub access resumes.
          </div>
        )}

        {/* Hero Row (matching uploaded OpenSource Compass screenshot) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5 space-y-4">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#09090B] dark:text-white leading-tight">
              Good Morning, {user?.displayName?.split(' ')[0] || 'Developer'}! 👋
            </h1>
            <p className="text-sm sm:text-base font-medium text-[#09090B] dark:text-slate-200">
              Your AI-powered open source journey starts here.
            </p>
            <Link to="/repositories" className="inline-block">
              <span className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#8B5CF6] to-[#A78BFA] text-white font-semibold text-sm px-6 py-3 shadow-[0_12px_28px_-8px_rgba(124,58,237,0.5)] hover:opacity-95 transition">
                Explore Recommendations
                <ArrowRight className="w-4 h-4" />
              </span>
            </Link>
          </div>

          <div className="lg:col-span-3 flex justify-center">
            <CompassIllustration compact />
          </div>

          <div className="lg:col-span-4">
            <TiltCard intensity={4}>
              <div className="glass-card rounded-3xl p-5 flex items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-[#09090B] dark:text-slate-200">
                    <Github className="w-4 h-4 text-[#09090B] dark:text-white" />
                    Your GitHub Profile
                  </div>
                  <p className="text-2xl font-extrabold capitalize text-[#09090B] dark:text-white">
                    {profile?.developerLevel || profile?.experienceLevel || 'Intermediate'}
                  </p>
                  <p className="text-xs font-semibold text-[#09090B] dark:text-slate-300">
                    Developer Level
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
                        stroke="rgba(124,58,237,0.14)"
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
                          <stop offset="0%" stopColor="#22D3EE" />
                          <stop offset="100%" stopColor="#7C3AED" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <span className="absolute text-base font-extrabold text-[#09090B] dark:text-white">
                      {avgSkillCompatibility !== null ? `${avgSkillCompatibility}%` : '—'}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#09090B] dark:text-slate-300 mt-1">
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
            value={submittedOrMergedCount}
            icon={<GitPullRequest className="w-5 h-5" />}
            accent="blue"
            ringPercent={
              contributions.length > 0
                ? Math.round((submittedOrMergedCount / contributions.length) * 100)
                : 0
            }
            hint={`${mergedCount} merged · ${contributions.length} tracked`}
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

        {/* Row 3: Two-Column Insights & Recommended Repositories (matching uploaded image) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-6 space-y-5 flex flex-col justify-between">
            <div className="glass-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#09090B] dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#7C3AED]" />
                  Your Personalized Insights
                </h2>
                <Link
                  to="/profile"
                  className="text-xs font-bold text-[#6D28D9] dark:text-[#22D3EE] hover:underline flex items-center gap-1"
                >
                  View Details <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#A78BFA] text-white flex items-center justify-center text-lg font-extrabold shadow-lg shadow-[#7C3AED]/30 shrink-0">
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
                  className="text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] hover:underline flex items-center gap-1"
                >
                  View All <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
              </div>
              {issues.length === 0 && !loading ? (
                <div className="rounded-2xl bg-white/75 dark:bg-white/5 p-4 text-xs font-medium text-[#09090B] dark:text-slate-300">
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
                      className="rounded-2xl bg-white/80 dark:bg-white/5 border border-white/95 dark:border-white/10 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <span className="inline-block rounded-full bg-emerald-100 text-emerald-900 px-2.5 py-0.5 text-xs font-bold">
                          {badgeText}
                        </span>
                        <p className="text-sm font-bold text-[#09090B] dark:text-white truncate">
                          {issue.title}
                        </p>
                        <p className="text-xs font-medium text-[#09090B] dark:text-slate-300 truncate">
                          {issue.repositoryFullName}
                        </p>
                      </div>
                      <button
                        onClick={() => setSelectedIssue(issue)}
                        className="shrink-0 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white text-xs font-semibold px-4 py-2 shadow-sm hover:opacity-95 transition flex items-center gap-1 cursor-pointer"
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
                  <Github className="w-4 h-4 text-[#09090B] dark:text-white" aria-hidden="true" />
                  Recommended Repositories
                </h2>
                <Link
                  to="/repositories"
                  className="text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] hover:underline flex items-center gap-1"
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
                <div className="rounded-2xl bg-white/75 dark:bg-white/5 p-5 text-xs font-medium text-[#09090B] dark:text-slate-300">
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
                        className="rounded-2xl bg-white/80 dark:bg-white/5 border border-white/95 dark:border-white/10 p-3.5 flex items-center justify-between gap-3"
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
                                <span className="text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD]">
                                  {matchPct}%
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-medium text-[#09090B] dark:text-slate-300 line-clamp-1">
                              {repo.description || 'Open-source repository matched to your stack.'}
                            </p>
                            <div className="flex items-center gap-3 text-xs font-semibold text-[#09090B] dark:text-slate-300">
                              <span className="inline-flex items-center gap-0.5">
                                <Star className="w-3 h-3 text-amber-500 fill-amber-400" aria-hidden="true" />
                                {repo.stargazersCount.toLocaleString()}
                              </span>
                              <span>· {repo.language || 'Multi'}</span>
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
                            className="rounded-full bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white text-xs font-semibold px-4 py-2 shadow-sm hover:opacity-95 transition flex items-center gap-1 cursor-pointer"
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
                            className="p-2 rounded-full hover:bg-purple-100/70 text-[#09090B] dark:text-slate-200 cursor-pointer"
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

            {/* Vivid Purple "Let AI Guide You" Banner with generated 3D AI robot */}
            <div className="rounded-3xl p-6 bg-gradient-to-r from-[#7C3AED] via-[#6D5DFB] to-[#93C5FD] text-white shadow-[0_24px_54px_-16px_rgba(109,40,217,0.45)] flex items-center justify-between gap-4 relative overflow-hidden">
              <div className="space-y-3 relative z-10 max-w-xs">
                <p className="text-lg font-extrabold flex items-center gap-2 text-white">
                  <Sparkles className="w-4 h-4 text-[#BAE6FD]" aria-hidden="true" />
                  Let AI Guide You
                </p>
                <p className="text-xs text-white/95 leading-relaxed">
                  Get personalized implementation help, repo explanations, and test drafts from GroqCloud.
                </p>
                <Link
                  to="/ai-assistant"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#09090B] font-bold text-xs px-4 py-2.5 shadow-md hover:bg-slate-50 transition"
                >
                  Open AI Assistant
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
              <img
                src="/images/ai-robot-3d.jpg"
                alt="3D AI contribution assistant robot"
                className="w-24 h-24 rounded-2xl object-cover shrink-0 shadow-xl border border-white/50"
              />
            </div>
          </div>
        </div>

        {/* Row 4: Full GroqCloud Developer Intelligence, Skills & Learning Roadmap */}
        <DeveloperIntelligenceSummary />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6">
            <SkillsCard user={user} profile={profile} />
          </div>
          <div className="lg:col-span-6">
            <RecommendationPanel items={learningItems} />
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
