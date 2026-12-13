import { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { TiltCard } from '../components/animations/TiltCard';
import { Button } from '../components/common/Button';
import { Loader } from '../components/common/Loader';
import { contributionService } from '../services/contributionService';
import { extractErrorMessage } from '../services/api';
import { LearningPathItem } from '../types/contribution';

export function LearningPage() {
  const [items, setItems] = useState<LearningPathItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await contributionService.getLearningRecommendations();
      setItems(data);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRegenerate = async () => {
    setGenerating(true);
    try {
      const data = await contributionService.generateLearningPath();
      setItems(data);
      toast.success('Updated learning roadmap from live issue gaps!');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleProgressChange = async (item: LearningPathItem, progress: number) => {
    setItems((prev) => prev.map((p) => (p.documentId === item.documentId ? { ...p, progress } : p)));
    try {
      await contributionService.updateLearningProgress(item.documentId, progress);
    } catch {
      // ignore
    }
  };

  return (
    <DashboardLayout
      title="Learning Roadmap"
      subtitle="Personalized beginner-to-advanced skill progression derived from real issue gaps."
    >
      <div className="space-y-6">
        <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#64748B] dark:text-slate-300">
            Topics are prioritized by missing skills observed in recommended GitHub issues.
          </p>
          <Button
            onClick={handleRegenerate}
            loading={generating}
            icon={<RefreshCw className="w-4 h-4" />}
          >
            Refresh from Open Issues
          </Button>
        </div>

        {loading ? (
          <Loader label="Building personalized learning roadmap..." />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {items.map((item) => (
              <TiltCard key={item.documentId} intensity={3} className="h-full">
                <div className="glass-card gradient-border-subtle rounded-3xl p-5 space-y-4 h-full flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#22D3EE] text-white flex items-center justify-center">
                            <BookOpen className="w-4 h-4" />
                          </div>
                          <h3 className="font-bold text-base">{item.skillName}</h3>
                        </div>
                        <p className="text-xs text-[#64748B] dark:text-slate-400 mt-2">
                          {item.reasonToLearn}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#8B5CF6]/15 text-[#6D28D9] dark:text-purple-300">
                          {item.level}
                        </span>
                        <span className="text-[10px] font-semibold uppercase text-[#22D3EE]">
                          {item.priority} priority
                        </span>
                      </div>
                    </div>

                    <div className="reading-surface rounded-2xl p-3.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
                        Suggested Topics
                      </p>
                      <ul className="list-disc list-inside space-y-1 text-xs text-[#17152D] dark:text-slate-200">
                        {item.suggestedTopics.map((topic) => (
                          <li key={topic}>{topic}</li>
                        ))}
                      </ul>
                    </div>

                    {item.resources && item.resources.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
                          Learning Resources
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {item.resources.map((res) => (
                            <span
                              key={res}
                              className="px-2.5 py-1 rounded-full text-[11px] reading-surface text-[#6D28D9] dark:text-[#22D3EE]"
                            >
                              {res}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {item.relatedIssues.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
                          Related Open-Source Issues
                        </p>
                        <div className="space-y-1">
                          {item.relatedIssues.map((iss) => (
                            <a
                              key={iss.issueUrl}
                              href={iss.issueUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center justify-between gap-2 text-xs text-[#6D28D9] dark:text-[#22D3EE] hover:underline"
                            >
                              <span className="truncate">
                                {iss.repositoryName}: {iss.title}
                              </span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 pt-3 border-t border-purple-200/50 dark:border-white/10">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>Skill Progress</span>
                      <span>{item.progress}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={10}
                      value={item.progress}
                      onChange={(e) => handleProgressChange(item, Number(e.target.value))}
                      className="w-full accent-[#8B5CF6]"
                    />
                  </div>
                </div>
              </TiltCard>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
