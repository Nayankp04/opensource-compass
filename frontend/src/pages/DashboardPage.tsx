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
  Terminal,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { StatsCard } from '../components/dashboard/StatsCard';
import { SkillsCard } from '../components/dashboard/SkillsCard';
import { ActivityChart } from '../components/dashboard/ActivityChart';
import { DeveloperIntelligenceSummary } from '../components/dashboard/DeveloperIntelligenceSummary';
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
      .catch(() => { });
    contributionService
      .getLearningRoadmap()
      .then(setActiveRoadmap)
      .catch(() => { });
    githubService
      .getContributions()
      .then(setGhContrib)
      .catch(() => { });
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
      .catch(() => { });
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
      title="Overview"
      subtitle="Personalized workspace built from your GitHub profile and open-source signals."
    >
      <div className="space-y-6">
        {isDemoFallback && (
          <div className="p-3.5 rounded-lg border border-amber-500/35 bg-amber-500/10 text-xs text-amber-200">
            GitHub API rate limit or network restriction encountered. Showing clearly marked{' '}
            <strong>Sample Demo Data</strong> until live GitHub access resumes.
          </div>
        )}

        {/* Header Workspace Summary */}
        <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <h1 className="text-xl font-medium text-[#F5F5F5]">
              Welcome back, {user?.displayName?.split(' ')[0] || 'Developer'}
            </h1>
            <p className="text-xs text-[#999999] leading-relaxed">
              Based on your GitHub activity across{' '}
              <span className="text-[#F5F5F5] font-medium">{detectedStackSummary}</span>, your workspace is synced with matched repositories and open issues.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link to="/repositories">
                <Button size="sm" icon={<ArrowRight className="w-3.5 h-3.5" />}>
                  Explore Repositories
                </Button>
              </Link>
              <Link to="/ai-assistant">
                <Button size="sm" variant="secondary" icon={<Terminal className="w-3.5 h-3.5" />}>
                  Open AI Workflow
                </Button>
              </Link>
            </div>
          </div>

          <div className="rounded-lg border border-[#292929] bg-[#151515] px-4 py-3.5 flex items-center gap-5 shrink-0">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs text-[#999999]">
                <Github className="w-3.5 h-3.5 text-[#CCCCCC]" />
                @{ghUser?.login || profile?.githubUsername || user?.githubUsername || 'github'}
              </div>
              <p className="text-base font-medium capitalize text-[#F5F5F5]">
                {profile?.developerLevel || profile?.experienceLevel || 'Intermediate'}
              </p>
              <p className="text-[11px] text-[#737373]">
                {publicRepoCount} public repos
              </p>
            </div>
            <div className="h-10 w-px bg-[#292929]" />
            <div className="text-right">
              <span className="text-[11px] uppercase tracking-wider text-[#999999] block">
                Skill Fit
              </span>
              <span className="text-xl font-medium font-mono text-[#F5F5F5]">
                {avgSkillCompatibility !== null ? `${avgSkillCompatibility}%` : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* 4 KPI Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatsCard
            label="Public Repositories"
            value={publicRepoCount}
            icon={<FolderGit2 className="w-4 h-4" />}
            accent="silver"
            hint={ghUser ? `@${ghUser.login} · ${ghUser.followers} followers` : 'Link GitHub in Profile'}
          />
          <StatsCard
            label="Readiness Score"
            value={avgReadiness ?? 0}
            displayValue={avgReadiness !== null ? `${avgReadiness}%` : '—'}
            icon={<Sparkles className="w-4 h-4" />}
            accent="green"
            hint={avgReadiness !== null ? 'Verified issue readiness' : 'Analyze profile to compute'}
          />
          <StatsCard
            label="Pull Requests"
            value={realPrCount}
            icon={<GitPullRequest className="w-4 h-4" />}
            accent="white"
            hint={
              typeof ghContrib?.pullRequestsCreated === 'number'
                ? `${ghContrib.pullRequestsCreated} GitHub PRs · ${mergedCount} merged`
                : `${mergedCount} merged · ${contributions.length} tracked`
            }
          />
          <StatsCard
            label="Saved Items"
            value={savedIssues.length + savedRepositories.length}
            icon={<Bookmark className="w-4 h-4" />}
            accent="muted"
            hint={`${savedRepositories.length} repos · ${savedIssues.length} issues`}
          />
        </div>

        {/* Insights & Recommended Repositories */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-6 space-y-5 flex flex-col justify-between">
            <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[#292929]">
                <h2 className="text-sm font-medium text-[#F5F5F5]">
                  Language Stack Activity
                </h2>
                <Link
                  to="/profile"
                  className="text-xs font-medium text-[#999999] hover:text-[#F5F5F5] flex items-center gap-1"
                >
                  View Details <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="h-52">
                <ActivityChart
                  variant="bar"
                  data={languageChartData}
                  title="Detected Languages (KB)"
                />
              </div>
            </div>

            {/* Top Recommended Issues preview */}
            <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-[#292929]">
                <h2 className="text-sm font-medium text-[#F5F5F5]">
                  Top Recommended Issues
                </h2>
                <Link
                  to="/issues"
                  className="text-xs font-medium text-[#999999] hover:text-[#F5F5F5] flex items-center gap-1"
                >
                  View All <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
              </div>
              {issues.length === 0 && !loading ? (
                <div className="rounded-lg bg-[#151515] border border-[#292929] p-4 text-xs text-[#999999]">
                  No personalized issues loaded yet. Click &ldquo;Refresh Profile&rdquo; or open Find Issues to search GitHub.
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
                      className="rounded-lg bg-[#151515] border border-[#292929] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 px-2 py-0.5 text-[11px] font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          {badgeText}
                        </span>
                        <p className="text-xs font-medium text-[#F5F5F5] truncate">
                          {issue.title}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] text-[#999999] truncate">
                          <span className="font-mono">{issue.repositoryFullName}</span>
                          <a
                            href={issue.htmlUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#CCCCCC] hover:text-[#F5F5F5]"
                          >
                            GitHub <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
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
                      >
                        Inspect
                      </Button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Recommended Repositories + Workflow Action Card */}
          <div className="lg:col-span-6 space-y-5 flex flex-col justify-between">
            <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-[#292929]">
                <h2 className="text-sm font-medium text-[#F5F5F5] flex items-center gap-2">
                  <Github className="w-4 h-4 text-[#999999]" aria-hidden="true" />
                  Recommended Repositories
                </h2>
                <Link
                  to="/repositories"
                  className="text-xs font-medium text-[#999999] hover:text-[#F5F5F5] flex items-center gap-1"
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
                <div className="rounded-lg bg-[#151515] border border-[#292929] p-4 text-xs text-[#999999]">
                  No repository recommendations available yet. Analyze your GitHub profile or explore repositories directly.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {repositories.slice(0, 3).map((repo) => {
                    const [owner, name] = repo.fullName.split('/');
                    const rawScore = repo.matchScore;
                    const matchPct =
                      typeof rawScore === 'number'
                        ? Math.round(rawScore <= 1 ? rawScore * 100 : rawScore)
                        : null;
                    return (
                      <div
                        key={repo.id}
                        className="rounded-lg bg-[#151515] border border-[#292929] p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <h3 className="text-xs font-medium text-[#F5F5F5] truncate">
                              {repo.fullName}
                            </h3>
                            {matchPct !== null && (
                              <span className="text-[11px] font-mono text-[#CCCCCC]">
                                {matchPct}%
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#999999] line-clamp-1">
                            {repo.description || 'Open-source repository matched to your stack.'}
                          </p>
                          <div className="flex items-center gap-3 text-[11px] text-[#737373]">
                            <span className="inline-flex items-center gap-1">
                              <Star className="w-3 h-3" aria-hidden="true" />
                              {repo.stargazersCount.toLocaleString()}
                            </span>
                            <span>{repo.language || 'Multi'}</span>
                            <a
                              href={repo.htmlUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 text-[#CCCCCC] hover:text-[#F5F5F5]"
                            >
                              GitHub <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              navigate(`/repositories/${encodeURIComponent(`${owner}__${name}`)}`, {
                                state: { repo },
                              })
                            }
                          >
                            Explore
                          </Button>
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
                            className="p-2 rounded-lg border border-[#292929] bg-[#111111] hover:bg-[#1C1C1C] text-[#CCCCCC] cursor-pointer"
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

            {/* AI Workflow Card */}
            <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium flex items-center gap-2 text-[#F5F5F5]">
                  <Terminal className="w-4 h-4 text-[#999999]" aria-hidden="true" />
                  AI Contribution Workflow
                </p>
                <span className="text-[11px] font-mono text-[#737373]">RAG + Router</span>
              </div>
              <p className="text-xs text-[#999999] leading-relaxed">
                Launch the node-based workflow editor to resolve an issue step-by-step or inspect repository architecture.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link to="/ai-assistant?mode=solve-issue">
                  <Button size="sm" icon={<ArrowRight className="w-3.5 h-3.5" />}>
                    Solve an Issue
                  </Button>
                </Link>
                <Link to="/ai-assistant?mode=understand-repo">
                  <Button size="sm" variant="secondary">
                    Understand Repo
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Full Developer Intelligence & Skills */}
        <DeveloperIntelligenceSummary />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5">
            <SkillsCard user={user} profile={profile} />
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-[#292929]">
                <h3 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#999999]" />
                  Active Learning Roadmap
                </h3>
                <Link
                  to="/learning"
                  className="text-xs font-medium text-[#999999] hover:text-[#F5F5F5] flex items-center gap-1"
                >
                  Open <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              {activeRoadmap ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#F5F5F5]">Goal: {activeRoadmap.goal}</span>
                    <span className="text-[#999999]">
                      {completedStagesCount}/{activeRoadmap.stages.length} stages
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {activeRoadmap.stages.map((st) => (
                      <div key={st.stageNumber} className="p-2 rounded-md bg-[#151515] border border-[#292929] flex items-center justify-between text-xs">
                        <span className="truncate text-[#CCCCCC]">L{st.stageNumber}: {st.title}</span>
                        <span className={st.completed ? 'text-emerald-400 font-medium' : 'text-[#999999]'}>
                          {st.completed ? 'Done' : 'Active'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {learningItems.slice(0, 3).map((item) => (
                    <div key={item.documentId} className="p-2.5 rounded-md bg-[#151515] border border-[#292929] text-xs flex items-center justify-between">
                      <span className="font-medium text-[#F5F5F5]">{item.skillName}</span>
                      <span className="text-[10px] uppercase text-[#999999]">{item.level}</span>
                    </div>
                  ))}
                  {learningItems.length === 0 && (
                    <p className="text-xs text-[#737373]">
                      Set your learning goal in Learning Roadmap to generate a 4-level project path.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-1 border-b border-[#292929]">
                  <h3 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
                    <Bookmark className="w-3.5 h-3.5 text-[#999999]" />
                    Saved Repositories ({savedRepositories.length})
                  </h3>
                  <Link to="/saved" className="text-xs font-medium text-[#999999] hover:text-[#F5F5F5]">
                    Manage
                  </Link>
                </div>
                {savedRepositories.length === 0 ? (
                  <p className="text-xs text-[#737373]">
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
                        className="block p-2 rounded-md bg-[#151515] border border-[#292929] text-xs font-medium text-[#CCCCCC] hover:text-[#F5F5F5] hover:border-[#3A3A3A] transition truncate"
                      >
                        {sr.fullName}
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-[#292929]">
                <h3 className="text-xs font-medium text-[#F5F5F5] flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#999999]" />
                  Recently Viewed Issues ({recentlyViewedIssues.length})
                </h3>
                {recentlyViewedIssues.length === 0 ? (
                  <p className="text-xs text-[#737373]">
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
                        className="block p-2 rounded-md bg-[#151515] border border-[#292929] text-xs text-[#CCCCCC] truncate hover:text-[#F5F5F5] hover:border-[#3A3A3A] transition"
                      >
                        #{ri.number} {ri.title} <span className="text-[#737373]">· {ri.repositoryFullName}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Recommended Issues */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-medium text-[#F5F5F5]">Recommended Issues</h2>
              <p className="text-xs text-[#999999]">
                Compatibility scores (0–100) with developer readiness and verified evidence.
              </p>
            </div>
            <Link to="/issues">
              <Button variant="secondary" size="sm" icon={<ArrowRight className="w-3.5 h-3.5" />}>
                Open Issue Finder
              </Button>
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <CardSkeleton />
              <CardSkeleton />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
