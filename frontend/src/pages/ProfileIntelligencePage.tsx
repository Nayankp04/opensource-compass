import React, { useState } from 'react';
import { Github, Info, Plus, Save, Sparkles, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { ActivityChart } from '../components/dashboard/ActivityChart';
import { DeveloperIntelligenceSummary } from '../components/dashboard/DeveloperIntelligenceSummary';
import { useProfile } from '../hooks/useProfile';
import { profileService } from '../services/profileService';
import { extractErrorMessage } from '../services/api';
import { ProfileAnalysisResult } from '../types/github';
import { DifficultyLevel, ExperienceLevel } from '../types/user';
import { INTEREST_TOPICS, PROGRAMMING_LANGUAGES } from '../utils/constants';

export function ProfileIntelligencePage() {
  const { profile, refreshProfile } = useProfile();

  const [username, setUsername] = useState(profile?.githubUsername || 'octocat');
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [analysis, setAnalysis] = useState<ProfileAnalysisResult | null>(null);

  const [languages, setLanguages] = useState<string[]>(profile?.programmingLanguages || []);
  const [interests, setInterests] = useState<string[]>(profile?.interests || []);
  const [learningGoals, setLearningGoals] = useState<string[]>(profile?.learningGoals || []);
  const [newGoal, setNewGoal] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    profile?.experienceLevel || 'intermediate'
  );
  const [preferredDifficulty, setPreferredDifficulty] = useState<DifficultyLevel>(
    profile?.preferredDifficulty || 'intermediate'
  );
  const [declaredSkills, setDeclaredSkills] = useState<string[]>(
    profile?.declaredSkills || profile?.skills || []
  );
  const [inferredSkills, setInferredSkills] = useState<string[]>(profile?.inferredSkills || []);
  const [newSkill, setNewSkill] = useState('');

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      toast.error('Please enter a GitHub username.');
      return;
    }
    setAnalyzing(true);
    try {
      const res = await profileService.analyzeGitHubProfile(username.trim(), true);
      setAnalysis(res.analysis);
      setInferredSkills(res.profile.inferredSkills || []);
      setDeclaredSkills(res.profile.declaredSkills || []);
      setLanguages(res.profile.programmingLanguages || []);
      setExperienceLevel(res.profile.experienceLevel || 'intermediate');
      await refreshProfile();
      toast.success(`Analyzed @${username.trim()} successfully`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to analyze GitHub profile'));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      const merged = Array.from(new Set([...declaredSkills, ...inferredSkills, ...languages]));
      await profileService.updateProfile({
        githubUsername: username.trim(),
        programmingLanguages: languages,
        interests,
        learningGoals,
        experienceLevel,
        preferredDifficulty,
        declaredSkills,
        inferredSkills,
        skills: merged,
      });
      await refreshProfile();
      toast.success('Saved developer profile & learning goals!');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save profile'));
    } finally {
      setSaving(false);
    }
  };

  const toggleItem = (list: string[], setList: (v: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const addSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed) return;
    if (!declaredSkills.includes(trimmed)) {
      setDeclaredSkills([...declaredSkills, trimmed]);
    }
    setNewSkill('');
  };

  const addLearningGoal = () => {
    const trimmed = newGoal.trim();
    if (!trimmed) return;
    if (!learningGoals.includes(trimmed)) {
      setLearningGoals([...learningGoals, trimmed]);
    }
    setNewGoal('');
  };

  const chartData = analysis
    ? analysis.languageDistribution.slice(0, 8).map((l) => ({
        name: l.language,
        value: Math.round(l.percentage),
      }))
    : Object.entries(profile?.observedEvidence?.languageBytes || {})
        .slice(0, 8)
        .map(([name, bytes]) => ({ name, value: Math.max(1, Math.round(bytes / 1024)) }));

  return (
    <DashboardLayout
      title="My Profile & GitHub Intelligence"
      subtitle="Manage your languages, experience level, interests, and observed vs declared GitHub skills."
    >
      <div className="space-y-6">
        <form
          onSubmit={handleAnalyze}
          className="glass-card gradient-border-subtle rounded-3xl p-5 flex flex-col sm:flex-row gap-3 items-end"
        >
          <div className="flex-1 w-full">
            <Input
              label="GitHub Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. gaearon, octocat, or your username"
              leftIcon={<Github className="w-4 h-4" />}
            />
          </div>
          <Button type="submit" loading={analyzing} icon={<Sparkles className="w-4 h-4" />}>
            Analyze GitHub Profile
          </Button>
        </form>

        <div className="glass-card rounded-2xl p-4 border-blue-400/30 flex items-start gap-3 text-xs text-blue-900 dark:text-blue-200">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#3B82F6]" />
          <div>
            <strong>Evidence Transparency:</strong>{' '}
            {analysis?.evidenceNote ||
              profile?.observedEvidence?.note ||
              'Repository counts, star counts, and commit history observed from GitHub do not directly prove coding proficiency. OpenSource Compass separates observed GitHub signals from your self-declared skills.'}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6">
            <DeveloperIntelligenceSummary />
      <ActivityChart
              data={chartData}
              title={analysis ? 'Observed Language Share (%)' : 'Observed Language Volume'}
            />
          </div>

          <div className="lg:col-span-6 glass-card gradient-border-subtle rounded-3xl p-5 space-y-4">
            <h3 className="text-sm font-bold">Observed GitHub Evidence</h3>

            {analysis ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <img
                    src={analysis.githubUser.avatarUrl}
                    alt={analysis.githubUser.login}
                    className="w-12 h-12 rounded-2xl"
                  />
                  <div>
                    <p className="font-bold">
                      {analysis.githubUser.name || analysis.githubUser.login}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      {analysis.githubUser.publicRepos} public repos ·{' '}
                      {analysis.githubUser.followers} followers ·{' '}
                      {analysis.githubUser.following} following
                    </p>
                  </div>
                </div>

                {analysis.skillCategories.map((cat) => (
                  <div key={cat.category}>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
                      {cat.category}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {cat.skills.length > 0 ? (
                        cat.skills.map((s) => (
                          <span
                            key={s}
                            className="px-2.5 py-0.5 rounded-full text-xs reading-surface"
                          >
                            {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-[#09090B] dark:text-slate-400">None detected</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#64748B] dark:text-slate-400">
                Click <strong>Analyze GitHub Profile</strong> above to inspect live public
                repositories, language distributions, and topics for any GitHub account.
              </p>
            )}
          </div>
        </div>

        {/* Languages, Experience & Interests */}
        <div className="glass-card gradient-border-subtle rounded-3xl p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#64748B] mb-1.5">
                Experience Level
              </label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
                className="w-full px-3 py-2 text-sm rounded-xl reading-surface outline-none"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#64748B] mb-1.5">
                Preferred Issue Complexity
              </label>
              <select
                value={preferredDifficulty}
                onChange={(e) => setPreferredDifficulty(e.target.value as DifficultyLevel)}
                className="w-full px-3 py-2 text-sm rounded-xl reading-surface outline-none"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase text-[#64748B] mb-2">
              Programming Languages
            </p>
            <div className="flex flex-wrap gap-2">
              {PROGRAMMING_LANGUAGES.map((lang) => {
                const active = languages.includes(lang);
                return (
                  <button
                    type="button"
                    key={lang}
                    onClick={() => toggleItem(languages, setLanguages, lang)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white'
                        : 'reading-surface text-[#64748B] hover:border-[#8B5CF6]'
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase text-[#64748B] mb-2">Interests</p>
            <div className="flex flex-wrap gap-2">
              {INTEREST_TOPICS.map((topic) => {
                const active = interests.includes(topic);
                return (
                  <button
                    type="button"
                    key={topic}
                    onClick={() => toggleItem(interests, setInterests, topic)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#22D3EE]/20 text-cyan-800 dark:text-[#22D3EE] border border-[#22D3EE]/50'
                        : 'reading-surface text-[#64748B] hover:border-[#FFB347]'
                    }`}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <div>
              <p className="text-xs font-bold uppercase text-[#64748B]">Learning Goals</p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                Customize what you want to learn next without modifying GitHub-observed evidence.
              </p>
            </div>
            <div className="flex gap-2">
              <input
                value={newGoal}
                onChange={(e) => setNewGoal(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addLearningGoal())}
                placeholder="Add learning goal (e.g. FastAPI, Kubernetes, React Testing)"
                className="flex-1 px-3 py-2 text-sm rounded-xl reading-surface outline-none"
              />
              <Button type="button" size="sm" onClick={addLearningGoal} icon={<Plus className="w-4 h-4" />}>
                Add Goal
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {learningGoals.map((goal) => (
                <span
                  key={goal}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#F07D24]/15 text-[#FFB347]"
                >
                  {goal}
                  <button
                    type="button"
                    onClick={() => setLearningGoals(learningGoals.filter((g) => g !== goal))}
                    className="hover:text-rose-500"
                    aria-label={`Remove goal ${goal}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {learningGoals.length === 0 && (
                <span className="text-xs text-[#64748B] dark:text-slate-400">
                  No custom learning goals saved yet.
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Editable Declared vs Inferred Skills */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card gradient-border-subtle rounded-3xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold">User-Declared Skills</h3>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Skills you explicitly confirm for issue matching.
              </p>
            </div>

            <div className="flex gap-2">
              <input
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
                placeholder="Add skill (e.g. GraphQL, Pytest)"
                className="flex-1 px-3 py-2 text-sm rounded-xl reading-surface outline-none"
              />
              <Button type="button" size="sm" onClick={addSkill} icon={<Plus className="w-4 h-4" />}>
                Add
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              {declaredSkills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#8B5CF6]/15 text-[#6D28D9] dark:text-purple-300"
                >
                  {skill}
                  <button
                    onClick={() => setDeclaredSkills(declaredSkills.filter((s) => s !== skill))}
                    className="hover:text-rose-500"
                    aria-label={`Remove ${skill}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="glass-card gradient-border-subtle rounded-3xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold">Heuristic / AI-Inferred Skills</h3>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Inferred from repository metadata — remove anything inaccurate.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {inferredSkills.length > 0 ? (
                inferredSkills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-cyan-500/15 text-cyan-800 dark:text-[#22D3EE]"
                  >
                    {skill}
                    <button
                      onClick={() => setInferredSkills(inferredSkills.filter((s) => s !== skill))}
                      className="hover:text-rose-500"
                      aria-label={`Remove inferred ${skill}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))
              ) : (
                <span className="text-xs text-[#09090B] dark:text-slate-400">No inferred skills yet.</span>
              )}
            </div>

            {analysis?.suggestedSkillsToImprove && analysis.suggestedSkillsToImprove.length > 0 && (
              <div className="pt-2 border-t border-purple-200/50 dark:border-white/10">
                <p className="text-xs font-bold text-[#64748B] mb-2">Suggested Skills to Strengthen</p>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.suggestedSkillsToImprove.map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-1 rounded-full text-xs bg-amber-500/12 text-amber-700 dark:text-amber-300"
                    >
                      + {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end">
          <Button onClick={handleSaveProfile} loading={saving} icon={<Save className="w-4 h-4" />}>
            Save Profile &amp; Skills
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
