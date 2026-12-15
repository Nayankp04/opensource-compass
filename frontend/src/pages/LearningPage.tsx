import { useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Circle,
  ExternalLink,
  FolderOpen,
  PlayCircle,
  RefreshCw,
  Rocket,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';
import { Loader } from '../components/common/Loader';
import { contributionService } from '../services/contributionService';
import { useUserContext } from '../context/UserContext';
import { extractErrorMessage } from '../services/api';
import {
  LearningPathItem,
  LearningRoadmapStage,
  StructuredLearningRoadmap,
} from '../types/contribution';

const GOAL_PRESETS = [
  'Python',
  'React',
  'Node.js',
  'Machine Learning',
  'Generative AI',
  'Backend Development',
  'Full Stack Development',
  'DevOps',
];

export function LearningPage() {
  const { profile, refreshContributions } = useUserContext();
  const [goalInput, setGoalInput] = useState(
    profile?.learningGoals?.[0] || profile?.interests?.[0] || 'Full Stack Development'
  );
  const [roadmap, setRoadmap] = useState<StructuredLearningRoadmap | null>(null);
  const [items, setItems] = useState<LearningPathItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [generatingRoadmap, setGeneratingRoadmap] = useState(false);
  const [generatingGaps, setGeneratingGaps] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [structured, recs] = await Promise.all([
        contributionService.getLearningRoadmap().catch(() => null),
        contributionService.getLearningRecommendations().catch(() => []),
      ]);
      if (structured) {
        setRoadmap(structured);
        setGoalInput(structured.goal);
      }
      setItems(recs);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleBuildRoadmap = async (targetGoal?: string) => {
    const goal = (targetGoal ?? goalInput).trim();
    if (!goal) {
      toast.error('Enter what you want to learn first.');
      return;
    }
    setGoalInput(goal);
    setGeneratingRoadmap(true);
    try {
      const generated = await contributionService.generateLearningRoadmap(goal);
      setRoadmap(generated);
      toast.success(`Generated 4-level ${generated.goal} roadmap!`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not generate roadmap'));
    } finally {
      setGeneratingRoadmap(false);
    }
  };

  const handleToggleStage = async (stage: LearningRoadmapStage) => {
    if (!roadmap) return;
    const nextCompleted = !stage.completed;
    setRoadmap({
      ...roadmap,
      stages: roadmap.stages.map((s) =>
        s.stageNumber === stage.stageNumber ? { ...s, completed: nextCompleted } : s
      ),
    });
    try {
      const updated = await contributionService.toggleRoadmapStage(stage.stageNumber, nextCompleted);
      setRoadmap(updated);
      toast.success(
        nextCompleted ? `Completed ${stage.levelLabel}!` : `Marked ${stage.levelLabel} active`
      );
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleSaveStageResource = async (stage: LearningRoadmapStage) => {
    try {
      await contributionService.saveResource({
        kind: 'learning-resource',
        title: `${roadmap?.goal || goalInput} — ${stage.levelLabel}`,
        url: stage.documentationLinks[0]?.url || stage.recommendedRepositories[0]?.url,
        repositoryFullName: stage.recommendedRepositories[0]?.fullName,
        content: [
          `Concepts: ${stage.concepts.join(', ')}`,
          `Mini-project: ${stage.miniProject}`,
          `Repos: ${stage.recommendedRepositories.map((r) => r.fullName).join(', ')}`,
        ].join('\n'),
        notes: stage.summary,
      });
      await refreshContributions();
      toast.success('Saved learning stage to Saved Repositories!');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleRegenerateGaps = async () => {
    setGeneratingGaps(true);
    try {
      const data = await contributionService.generateLearningPath();
      setItems(data);
      toast.success('Updated skill gaps from recommended issues!');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setGeneratingGaps(false);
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

  const completedStages = roadmap?.stages.filter((s) => s.completed).length ?? 0;

  return (
    <DashboardLayout
      title="Learning Roadmap"
      subtitle="Acquire practical skills through real open-source repositories, documentation, tutorials, and progressive practice issues."
    >
      <div className="space-y-5">
        <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-medium text-[#F5F5F5] flex items-center gap-2">
              <Rocket className="w-4 h-4 text-[#999999]" />
              What do you want to learn?
            </h2>
            <p className="text-xs text-[#999999]">
              Choose a topic or enter a custom learning goal. Your roadmap adapts to your analyzed GitHub skills.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {GOAL_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => void handleBuildRoadmap(preset)}
                className={`px-3 py-1 rounded-md text-xs font-medium border transition cursor-pointer ${
                  goalInput.toLowerCase() === preset.toLowerCase()
                    ? 'bg-[#F5F5F5] text-[#050505] border-[#F5F5F5]'
                    : 'bg-[#151515] border-[#292929] text-[#999999] hover:text-[#F5F5F5]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleBuildRoadmap();
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              placeholder="Enter custom learning goal (e.g. FastAPI, Rust CLI, GraphQL, PyTorch)..."
              className="flex-1 px-3.5 py-2 rounded-lg bg-[#0B0B0B] border border-[#292929] text-xs text-[#F5F5F5] placeholder-[#737373] outline-none focus:border-[#737373]"
            />
            <Button
              type="submit"
              size="sm"
              loading={generatingRoadmap}
              icon={<Sparkles className="w-3.5 h-3.5" />}
            >
              Build 4-Level Roadmap
            </Button>
          </form>

          {roadmap && (
            <div className="pt-3 flex flex-wrap items-center justify-between gap-3 text-xs border-t border-[#292929]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-[#F5F5F5]">Goal: {roadmap.goal}</span>
                <span className="text-[#999999]">
                  · Progress: {completedStages}/{roadmap.stages.length} stages completed
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {roadmap.existingMatchedSkills.map((s) => (
                  <span key={s} className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[11px]">
                    ✓ Known: {s}
                  </span>
                ))}
                {roadmap.missingSkills.map((s) => (
                  <span key={s} className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px]">
                    + Focus: {s}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {loading ? (
          <Loader label="Loading your learning roadmap..." />
        ) : (
          roadmap && (
            <div className="space-y-4">
              {roadmap.stages.map((stage) => (
                <div key={stage.stageNumber} className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#292929]">
                    <div className="space-y-1">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[#999999]">
                        {stage.levelLabel}
                      </span>
                      <h3 className="text-base font-medium text-[#F5F5F5]">{stage.title}</h3>
                      <p className="text-xs text-[#999999]">{stage.summary}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleSaveStageResource(stage)}
                        icon={<Bookmark className="w-3.5 h-3.5" />}
                      >
                        Save Stage
                      </Button>
                      <Button
                        size="sm"
                        variant={stage.completed ? 'secondary' : 'primary'}
                        onClick={() => void handleToggleStage(stage)}
                        icon={
                          stage.completed ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Circle className="w-3.5 h-3.5" />
                          )
                        }
                      >
                        {stage.completed ? 'Completed' : 'Mark Completed'}
                      </Button>
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#999999] mb-2">
                      Concepts to Learn
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {stage.concepts.map((c) => (
                        <span
                          key={c}
                          className="px-2.5 py-0.5 rounded-md text-xs bg-[#151515] border border-[#292929] text-[#F5F5F5]"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="p-4 rounded-lg bg-[#151515] border border-[#292929] space-y-3">
                      <p className="text-xs font-medium text-[#F5F5F5] flex items-center gap-1.5">
                        <FolderOpen className="w-3.5 h-3.5 text-[#999999]" />
                        Real GitHub Repositories
                      </p>
                      {stage.recommendedRepositories.length === 0 ? (
                        <p className="text-xs text-[#737373]">
                          Use Explore Repositories for additional projects matching this topic.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {stage.recommendedRepositories.map((repo) => (
                            <div key={repo.fullName} className="space-y-1 border-b border-[#292929] pb-2.5 last:border-0 last:pb-0">
                              <div className="flex items-center justify-between gap-2">
                                <a
                                  href={repo.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-xs font-medium text-[#F5F5F5] hover:underline flex items-center gap-1"
                                >
                                  {repo.fullName}
                                  <ExternalLink className="w-3 h-3 text-[#999999]" />
                                </a>
                                {repo.language && (
                                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#0B0B0B] border border-[#292929] text-[#CCCCCC]">
                                    {repo.language}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#999999]">
                                {repo.relationToGoal}
                              </p>
                              <p className="text-[11px] font-mono text-[#737373]">
                                Folders: {repo.usefulPaths.join(', ')}
                              </p>
                              <p className="text-[11px] text-[#737373]">
                                Prerequisites: {repo.prerequisites.join(', ')}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="p-4 rounded-lg bg-[#151515] border border-[#292929] space-y-3">
                      <div>
                        <p className="text-xs font-medium text-[#F5F5F5] mb-2">
                          Documentation &amp; Video Learning
                        </p>
                        <div className="space-y-1.5">
                          {stage.documentationLinks.map((doc) => (
                            <a
                              key={doc.url}
                              href={doc.url}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center justify-between text-xs text-[#CCCCCC] hover:text-[#F5F5F5]"
                            >
                              <span>Docs: {doc.label}</span>
                              <ExternalLink className="w-3 h-3 text-[#999999]" />
                            </a>
                          ))}
                          {stage.youtubeResources.map((yt) => (
                            <a
                              key={yt.url}
                              href={yt.url}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center justify-between text-xs text-[#CCCCCC] hover:text-[#F5F5F5]"
                            >
                              <span className="flex items-center gap-1.5 truncate">
                                <PlayCircle className="w-3.5 h-3.5 shrink-0 text-[#999999]" />
                                {yt.title} ({yt.channelOrSource})
                              </span>
                              <ExternalLink className="w-3 h-3 shrink-0 text-[#999999]" />
                            </a>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#292929]">
                        <p className="text-xs font-medium text-[#F5F5F5] mb-1.5">
                          Practical Exercises &amp; Mini-Project
                        </p>
                        <ul className="list-disc list-inside text-xs space-y-0.5 text-[#999999]">
                          {stage.practicalExercises.map((ex, i) => (
                            <li key={i}>{ex}</li>
                          ))}
                        </ul>
                        <p className="mt-2 text-xs text-emerald-400">
                          <strong>Mini-project:</strong> {stage.miniProject}
                        </p>
                      </div>
                    </div>
                  </div>

                  {stage.practiceIssues.length > 0 && (
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wider text-[#999999] mb-2">
                        Suitable GitHub Issues for Practice
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {stage.practiceIssues.map((iss) => (
                          <div
                            key={iss.issueUrl}
                            className="p-3 rounded-lg bg-[#151515] border border-[#292929] flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <a
                                href={iss.issueUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="font-medium text-[#F5F5F5] hover:underline truncate block"
                              >
                                {iss.repositoryName} #{iss.issueNumber}: {iss.title}
                              </a>
                            </div>
                            <Link
                              to={`/ai-assistant?repo=${encodeURIComponent(iss.repositoryName)}&issue=${iss.issueNumber}`}
                              className="shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-md bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] hover:bg-[#1C1C1C]"
                            >
                              AI Guide
                            </Link>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        )}

        <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#292929]">
            <div>
              <h3 className="text-sm font-medium text-[#F5F5F5] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#999999]" />
                Skill Gaps Detected From Recommended Issues
              </h3>
              <p className="text-xs text-[#999999]">
                Track progress on missing skills uncovered across your matched issues.
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={handleRegenerateGaps}
              loading={generatingGaps}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Refresh Skill Gaps
            </Button>
          </div>

          {items.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {items.map((item) => (
                <div key={item.documentId} className="p-4 rounded-lg bg-[#151515] border border-[#292929] space-y-3 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-medium text-xs text-[#F5F5F5]">{item.skillName}</h4>
                      <span className="px-2 py-0.5 rounded text-[10px] uppercase bg-[#0B0B0B] border border-[#292929] text-[#CCCCCC]">
                        {item.level} · {item.priority}
                      </span>
                    </div>
                    <p className="text-xs text-[#999999]">{item.reasonToLearn}</p>
                  </div>
                  <div className="space-y-1 pt-2 border-t border-[#292929]">
                    <div className="flex justify-between text-xs text-[#CCCCCC]">
                      <span>Progress</span>
                      <span className="font-mono">{item.progress}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={10}
                      value={item.progress}
                      onChange={(e) => handleProgressChange(item, Number(e.target.value))}
                      className="w-full accent-[#F5F5F5]"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
