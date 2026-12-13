import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitPullRequest,
  HelpCircle,
  RefreshCw,
  Sparkles,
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
      <div className="glass-card rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-[#17152D] flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#8B5CF6]" />
            GitHub + GroqCloud Developer Intelligence
          </h3>
          <p className="text-sm text-[#64748B] mt-1">
            Run a live analysis of your GitHub repositories and contribution history to unlock personalized matches.
          </p>
          {error && <p className="text-xs text-rose-600 mt-2">{error}</p>}
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#8B5CF6] hover:bg-[#6D28D9] text-white text-sm font-semibold px-4 py-2.5 shadow-md shadow-[#8B5CF6]/20 transition-all disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Analyzing with GroqCloud...' : 'Analyze My GitHub Profile'}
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
    <div className="glass-card rounded-3xl p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8B5CF6]/10 px-3 py-1 text-xs font-semibold text-[#6D28D9]">
              <Sparkles className="h-3.5 w-3.5" />
              GroqCloud Intelligence
            </span>
            <span className="rounded-full bg-[#22D3EE]/15 px-3 py-1 text-xs font-semibold text-[#0E7490] capitalize">
              Level: {profile.developerLevel || profile.experienceLevel}
            </span>
            {typeof overallConfidence === 'number' && (
              <span className="rounded-full bg-white/80 border border-[#8B5CF6]/15 px-3 py-1 text-xs font-medium text-[#475569]">
                Confidence: {Math.round(overallConfidence * 100)}%
              </span>
            )}
          </div>
          <p className="text-xs text-[#64748B]">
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
          className="inline-flex items-center gap-2 rounded-2xl bg-[#17152D] hover:bg-[#272347] text-white text-xs font-semibold px-4 py-2.5 shadow-sm transition-all disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Refreshing...' : 'Refresh My Developer Profile'}
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {profile.aiSummary && (
        <div className="reading-surface rounded-2xl border border-[#8B5CF6]/15 p-4 text-sm text-[#17152D]">
          {profile.aiSummary}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white/75 border border-white/90 p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            Confirmed Skills ({confirmed.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {confirmed.slice(0, 10).map((s) => (
              <span
                key={s}
                className="rounded-lg bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-xs font-medium text-emerald-800"
              >
                {s}
              </span>
            ))}
            {confirmed.length === 0 && (
              <span className="text-xs text-[#64748B]">No confirmed skills yet</span>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white/75 border border-white/90 p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9]">
            <Sparkles className="h-4 w-4" />
            Probable Skills ({probable.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {probable.slice(0, 8).map((s) => (
              <span
                key={s}
                className="rounded-lg bg-[#EDE9FE] px-2 py-0.5 text-xs font-medium text-[#6D28D9]"
              >
                {s}
              </span>
            ))}
            {probable.length === 0 && (
              <span className="text-xs text-[#64748B]">None inferred separately</span>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white/75 border border-white/90 p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
            <HelpCircle className="h-4 w-4" />
            Growth Areas & Unverified ({gaps.length + unknown.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[...gaps, ...unknown].slice(0, 8).map((s) => (
              <span
                key={s}
                className="rounded-lg bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-xs font-medium text-amber-800"
              >
                {s}
              </span>
            ))}
            {gaps.length === 0 && unknown.length === 0 && (
              <span className="text-xs text-[#64748B]">All declared skills corroborated</span>
            )}
          </div>
        </div>
      </div>

      {profile.contributionExperience && (
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#475569] pt-1">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <GitPullRequest className="h-3.5 w-3.5 text-[#8B5CF6]" />
            PRs Created: {String(profile.contributionExperience.pullRequestsCreated)} · Merged:{' '}
            {String(profile.contributionExperience.pullRequestsMerged)}
          </span>
          <span>Commits Sampled: {profile.contributionExperience.commitsAnalyzed}</span>
          <span>Reviews: {String(profile.contributionExperience.codeReviews)}</span>
        </div>
      )}

      {profile.unavailableData && profile.unavailableData.length > 0 && (
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/75 px-4 py-3 text-xs text-amber-800 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Unavailable / Restricted Signals: </span>
            {profile.unavailableData.join(' · ')}
          </div>
        </div>
      )}
    </div>
  );
}
