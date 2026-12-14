import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { FloatingCard } from '../components/animations/FloatingCard';
import { useUserContext } from '../context/UserContext';
import { profileService } from '../services/profileService';
import { AnalysisStage, DeveloperAnalysisJobStatus } from '../types/user';

const ORDERED_STAGES: Array<{ key: AnalysisStage; label: string }> = [
  { key: 'connecting_github', label: 'Connecting GitHub Account' },
  { key: 'fetching_profile', label: 'Fetching Profile Metadata' },
  { key: 'analyzing_repositories', label: 'Analyzing Repositories & Contribution History' },
  { key: 'running_groq_intelligence', label: 'Running GroqCloud Skill Synthesis' },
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
    <div className="relative min-h-screen flex items-center justify-center bg-[#120C08] text-[#F4EFE8] px-4 py-12 overflow-hidden">
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
        <div className="absolute -top-32 right-[20%] w-[520px] h-[420px] rounded-full bg-[#D9BC85]/22 blur-[130px]" />
        <div className="absolute -bottom-32 -left-20 w-[480px] h-[420px] rounded-full bg-[#F07D24]/26 blur-[130px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="relative z-10 w-full max-w-lg"
      >
        <FloatingCard className="glass-card rounded-3xl p-8 space-y-6">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#F07D24] to-[#FFB347] flex items-center justify-center shadow-[0_0_24px_rgba(240,125,36,0.4)] animate-pulse">
              <Loader2 className="h-6 w-6 text-[#120C08] animate-spin" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-[#F4EFE8]">
                Analyzing Your GitHub Intelligence
              </h1>
              <p className="text-xs text-[#D9BC85]">
                {job?.stageMessage || 'Building your personalized developer profile with GroqCloud...'}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {ORDERED_STAGES.map((item) => {
              const completed = job?.stagesCompleted?.includes(item.key);
              const isCurrent = job?.stage === item.key && job?.status === 'running';

              return (
                <div
                  key={item.key}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-sm transition-all ${
                    completed
                      ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                      : isCurrent
                        ? 'border-[#FFB347]/45 bg-[#FFB347]/12 text-[#F4EFE8] shadow-sm'
                        : 'border-[#F4EFE8]/10 bg-[#120C08]/55 text-[#B8ABA0]'
                  }`}
                >
                  <span className="font-medium">{item.label}</span>
                  {completed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : isCurrent ? (
                    <Loader2 className="h-4 w-4 text-[#FFB347] animate-spin" />
                  ) : (
                    <span className="h-2.5 w-2.5 rounded-full bg-[#F4EFE8]/25" />
                  )}
                </div>
              );
            })}
          </div>

          {error && (
            <div className="rounded-2xl border border-rose-500/35 bg-rose-500/15 p-4 text-xs text-rose-200 space-y-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{error}</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleRetry}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#F07D24] to-[#FFB347] px-4 py-2 text-xs font-bold text-[#120C08]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Analysis
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#F4EFE8]/20 bg-[#F4EFE8]/10 px-4 py-2 text-xs font-semibold text-[#F4EFE8]"
                >
                  Continue to Dashboard
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </FloatingCard>
      </motion.div>
    </div>
  );
}
