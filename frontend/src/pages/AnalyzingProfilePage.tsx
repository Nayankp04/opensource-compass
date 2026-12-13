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
import { GradientOrb } from '../components/animations/GradientOrb';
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
    <div className="relative min-h-screen flex items-center justify-center bg-dot-grid bg-[#F5F3FF] px-4 py-12 overflow-hidden">
      <GradientOrb variant="purple" className="-top-24 -right-24 h-80 w-80" />
      <GradientOrb variant="cyan" className="-bottom-24 -left-24 h-80 w-80" />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="w-full max-w-lg"
      >
        <FloatingCard className="glass-card rounded-3xl p-8 space-y-6">
          <div className="flex items-center gap-3.5">
            <img
              src="/images/compass-3d.jpg"
              alt="OpenSource Compass 3D emblem"
              className="h-12 w-12 rounded-2xl object-cover shadow-lg border border-white/80 animate-pulse"
            />
            <div>
              <h1 className="text-xl font-bold text-[#17152D]">
                Analyzing Your GitHub Intelligence
              </h1>
              <p className="text-xs text-[#64748B]">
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
                      ? 'border-emerald-200 bg-emerald-50/75 text-emerald-900'
                      : isCurrent
                        ? 'border-[#8B5CF6]/40 bg-white/90 text-[#17152D] shadow-sm'
                        : 'border-white/60 bg-white/45 text-[#64748B]'
                  }`}
                >
                  <span className="font-medium">{item.label}</span>
                  {completed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : isCurrent ? (
                    <Loader2 className="h-4 w-4 text-[#8B5CF6] animate-spin" />
                  ) : (
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                  )}
                </div>
              );
            })}
          </div>

          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-xs text-rose-700 space-y-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleRetry}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B5CF6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Analysis
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#17152D]"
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
