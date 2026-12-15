import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useUserContext } from '../context/UserContext';
import { profileService } from '../services/profileService';
import { AnalysisStage, DeveloperAnalysisJobStatus } from '../types/user';

const ORDERED_STAGES: Array<{ key: AnalysisStage; label: string }> = [
  { key: 'connecting_github', label: 'Connecting GitHub Account' },
  { key: 'fetching_profile', label: 'Fetching Profile Metadata' },
  { key: 'analyzing_repositories', label: 'Analyzing Repositories & Contribution History' },
  { key: 'running_groq_intelligence', label: 'Running AI Skill Synthesis' },
  { key: 'discovering_recommendations', label: 'Discovering Personalized Matches' },
  { key: 'completed', label: 'Profile Ready' },
];

export function AnalyzingProfilePage() {
  const navigate = useNavigate();
  const { refreshProfile } = useUserContext();
  const [job, setJob] = useState<DeveloperAnalysisJobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;

    const poll = async () => {
      try {
        const status = await profileService.getAnalysisStatus();
        if (cancelled) return;
        setJob(status);

        if (status.status === 'idle') {
          await profileService.triggerDeveloperAnalysis({ async: true });
        }

        if (status.status === 'completed') {
          await refreshProfile();
          setTimeout(() => {
            if (!cancelled) navigate('/dashboard', { replace: true });
          }, 700);
          return;
        }

        if (status.status === 'failed') {
          setError(status.error || status.stageMessage || 'Developer analysis failed.');
          return;
        }

        timer = window.setTimeout(poll, 1200);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not fetch analysis progress.');
        }
      }
    };

    void poll();

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [navigate, refreshProfile, retryTick]);

  const handleRetry = async () => {
    setError(null);
    await profileService.triggerDeveloperAnalysis({ async: true });
    setRetryTick((t) => t + 1);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050505] bg-dot-grid text-[#F5F5F5] px-4 py-12">
      <div className="w-full max-w-lg rounded-xl border border-[#292929] bg-[#111111] p-7 space-y-6">
        <div className="flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-lg border border-[#292929] bg-[#151515] flex items-center justify-center">
            <Loader2 className="h-5 w-5 text-[#F5F5F5] animate-spin" />
          </div>
          <div>
            <h1 className="text-base font-medium text-[#F5F5F5]">
              Analyzing Your GitHub Profile
            </h1>
            <p className="text-xs text-[#999999]">
              {job?.stageMessage || 'Building your personalized developer profile...'}
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {ORDERED_STAGES.map((item) => {
            const completed = job?.stagesCompleted?.includes(item.key);
            const isCurrent = job?.stage === item.key && job?.status === 'running';

            return (
              <div
                key={item.key}
                className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs transition-colors ${
                  completed
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : isCurrent
                      ? 'border-[#525252] bg-[#181818] text-[#F5F5F5]'
                      : 'border-[#292929] bg-[#151515] text-[#999999]'
                }`}
              >
                <span className="font-medium">{item.label}</span>
                {completed ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : isCurrent ? (
                  <Loader2 className="h-4 w-4 text-[#F5F5F5] animate-spin" />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-[#3A3A3A]" />
                )}
              </div>
            );
          })}
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-300 space-y-3">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{error}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5F5F5] px-3.5 py-2 text-xs font-medium text-[#050505] hover:bg-white cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Analysis
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#292929] bg-[#151515] px-3.5 py-2 text-xs font-medium text-[#F5F5F5] hover:bg-[#1C1C1C] cursor-pointer"
              >
                Continue to Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
