import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  GitPullRequest,
  HelpCircle,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useUserContext } from '../../context/UserContext';
import { profileService } from '../../services/profileService';
import { extractErrorMessage } from '../../services/api';

export function DeveloperIntelligenceSummary() {
  const { user } = useAuth();
  const { profile, refreshProfile } = useUserContext();
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRefresh = async () => {
    setRefreshing(true);
    setError(null);
    try {
      await profileService.triggerDeveloperAnalysis({
        githubUsername: user?.githubUsername,
      });
      await refreshProfile();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to refresh developer intelligence.'));
    } finally {
      setRefreshing(false);
    }
  };

  if (!profile) {
    return (
      <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-medium text-[#F5F5F5] flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#CCCCCC]" />
            Developer Intelligence
          </h3>
          <p className="text-xs text-[#999999] mt-1">
            Run a live analysis of your GitHub repositories and contribution history to unlock personalized matches.
          </p>
          {error && <p className="text-xs text-rose-400 mt-2">{error}</p>}
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-lg bg-[#F5F5F5] hover:bg-white text-[#050505] text-xs font-medium px-3.5 py-2 transition disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Analyzing...' : 'Analyze My GitHub Profile'}
        </button>
      </div>
    );
  }

  const confirmed = profile.confirmedSkills || profile.inferredSkills || [];
  const probable = profile.probableSkills || [];
  const unknown = profile.unknownSkills || [];
  const gaps = profile.skillGaps || [];
  const overallConfidence = profile.analysisConfidence?.overall;

  return (
    <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#292929] pb-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#151515] border border-[#292929] px-2.5 py-0.5 text-xs font-medium text-[#F5F5F5]">
              <Cpu className="h-3.5 w-3.5 text-[#999999]" />
              Skill Intelligence
            </span>
            <span className="rounded-md bg-[#151515] border border-[#292929] px-2.5 py-0.5 text-xs font-medium text-[#CCCCCC] capitalize">
              Level: {profile.developerLevel || profile.experienceLevel}
            </span>
            {typeof overallConfidence === 'number' && (
              <span className="rounded-md bg-[#151515] border border-[#292929] px-2.5 py-0.5 text-xs text-[#999999]">
                Confidence: {Math.round(overallConfidence * 100)}%
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#737373]">
            Last analyzed:{' '}
            {profile.profileLastAnalyzedAt
              ? new Date(profile.profileLastAnalyzedAt).toLocaleString()
              : 'Not yet recorded'}{' '}
            {profile.profileVersion ? `· Version v${profile.profileVersion}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-lg bg-[#151515] hover:bg-[#1C1C1C] border border-[#292929] text-[#F5F5F5] text-xs font-medium px-3.5 py-2 transition disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Refreshing...' : 'Refresh Profile'}
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      {profile.aiSummary && (
        <div className="rounded-lg bg-[#151515] border border-[#292929] p-3.5 text-xs text-[#CCCCCC] leading-relaxed">
          {profile.aiSummary}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-lg bg-[#151515] border border-[#292929] p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Confirmed Skills ({confirmed.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {confirmed.slice(0, 10).map((s) => (
              <span
                key={s}
                className="rounded-md bg-[#0B0B0B] border border-[#292929] px-2 py-0.5 text-xs text-[#F5F5F5]"
              >
                {s}
              </span>
            ))}
            {confirmed.length === 0 && (
              <span className="text-xs text-[#737373]">No confirmed skills yet</span>
            )}
          </div>
        </div>

        <div className="rounded-lg bg-[#151515] border border-[#292929] p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#CCCCCC]">
            <Cpu className="h-3.5 w-3.5 text-[#999999]" />
            Probable Skills ({probable.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {probable.slice(0, 8).map((s) => (
              <span
                key={s}
                className="rounded-md bg-[#0B0B0B] border border-[#292929] px-2 py-0.5 text-xs text-[#CCCCCC]"
              >
                {s}
              </span>
            ))}
            {probable.length === 0 && (
              <span className="text-xs text-[#737373]">None inferred separately</span>
            )}
          </div>
        </div>

        <div className="rounded-lg bg-[#151515] border border-[#292929] p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-400">
            <HelpCircle className="h-3.5 w-3.5" />
            Growth &amp; Unverified ({gaps.length + unknown.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[...gaps, ...unknown].slice(0, 8).map((s) => (
              <span
                key={s}
                className="rounded-md bg-[#0B0B0B] border border-[#292929] px-2 py-0.5 text-xs text-[#999999]"
              >
                {s}
              </span>
            ))}
            {gaps.length === 0 && unknown.length === 0 && (
              <span className="text-xs text-[#737373]">All declared skills corroborated</span>
            )}
          </div>
        </div>
      </div>

      {profile.contributionExperience && (
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#999999] pt-1">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#CCCCCC]">
            <GitPullRequest className="h-3.5 w-3.5 text-[#999999]" />
            PRs Created: {String(profile.contributionExperience.pullRequestsCreated)} · Merged:{' '}
            {String(profile.contributionExperience.pullRequestsMerged)}
          </span>
          <span>Commits Sampled: {profile.contributionExperience.commitsAnalyzed}</span>
          <span>Reviews: {String(profile.contributionExperience.codeReviews)}</span>
        </div>
      )}

      {profile.unavailableData && profile.unavailableData.length > 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
          <div>
            <span className="font-medium">Unavailable / Restricted Signals: </span>
            {profile.unavailableData.join(' · ')}
          </div>
        </div>
      )}
    </div>
  );
}
