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
      title="My Profile & Skill Intelligence"
      subtitle="Manage your languages, experience level, interests, and observed vs declared GitHub skills."
    >
      <div className="space-y-5">
        <form
          onSubmit={handleAnalyze}
          className="rounded-lg border border-[#292929] bg-[#111111] p-4 flex flex-col sm:flex-row gap-3 items-end"
        >
          <div className="flex-1 w-full">
            <Input
              label="GitHub Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. gaearon, octocat, or your username"
              leftIcon={<Github className="w-3.5 h-3.5" />}
            />
          </div>
          <Button type="submit" size="sm" loading={analyzing} icon={<Sparkles className="w-3.5 h-3.5" />}>
            Analyze GitHub Profile
          </Button>
        </form>

        <div className="rounded-lg border border-[#292929] bg-[#111111] p-4 flex items-start gap-3 text-xs text-[#CCCCCC]">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#999999]" />
          <div>
            <strong className="text-[#F5F5F5]">Evidence Transparency:</strong>{' '}
            {analysis?.evidenceNote ||
              profile?.observedEvidence?.note ||
              'Repository counts, star counts, and commit history observed from GitHub do not directly prove coding proficiency. OpenSource Compass separates observed GitHub signals from your self-declared skills.'}
          </div>
        </div>

        <DeveloperIntelligenceSummary />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6">
            <ActivityChart
              data={chartData}
              title={analysis ? 'Observed Language Share (%)' : 'Observed Language Volume'}
            />
          </div>

          <div className="lg:col-span-6 rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4">
            <h3 className="text-xs font-medium uppercase tracking-wider text-[#999999] pb-2 border-b border-[#292929]">
              Observed GitHub Evidence
            </h3>

            {analysis ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <img
                    src={analysis.githubUser.avatarUrl}
                    alt={analysis.githubUser.login}
                    className="w-10 h-10 rounded-lg border border-[#292929]"
                  />
                  <div>
                    <p className="font-medium text-sm text-[#F5F5F5]">
                      {analysis.githubUser.name || analysis.githubUser.login}
                    </p>
                    <p className="text-xs text-[#999999]">
                      {analysis.githubUser.publicRepos} public repos ·{' '}
                      {analysis.githubUser.followers} followers ·{' '}
                      {analysis.githubUser.following} following
                    </p>
                  </div>
                </div>

                {analysis.skillCategories.map((cat) => (
                  <div key={cat.category}>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#999999] mb-1.5">
                      {cat.category}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {cat.skills.length > 0 ? (
                        cat.skills.map((s) => (
                          <span
                            key={s}
                            className="px-2 py-0.5 rounded-md text-xs bg-[#151515] border border-[#292929] text-[#F5F5F5]"
                          >
                            {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-[#737373]">None detected</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#999999]">
                Click <strong>Analyze GitHub Profile</strong> above to inspect live public repositories, language distributions, and topics for any GitHub account.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#999999] mb-1.5">
                Experience Level
              </label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] outline-none"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#999999] mb-1.5">
                Preferred Issue Complexity
              </label>
              <select
                value={preferredDifficulty}
                onChange={(e) => setPreferredDifficulty(e.target.value as DifficultyLevel)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] outline-none"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#999999] mb-2">
              Programming Languages
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PROGRAMMING_LANGUAGES.map((lang) => {
                const active = languages.includes(lang);
                return (
                  <button
                    type="button"
                    key={lang}
                    onClick={() => toggleItem(languages, setLanguages, lang)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition cursor-pointer ${
                      active
                        ? 'bg-[#F5F5F5] text-[#050505] border-[#F5F5F5]'
                        : 'bg-[#151515] border-[#292929] text-[#999999] hover:text-[#F5F5F5]'
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#999999] mb-2">Interests</p>
            <div className="flex flex-wrap gap-1.5">
              {INTEREST_TOPICS.map((topic) => {
                const active = interests.includes(topic);
                return (
                  <button
                    type="button"
                    key={topic}
                    onClick={() => toggleItem(interests, setInterests, topic)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition cursor-pointer ${
                      active
                        ? 'bg-[#F5F5F5] text-[#050505] border-[#F5F5F5]'
                        : 'bg-[#151515] border-[#292929] text-[#999999] hover:text-[#F5F5F5]'
                    }`}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#292929] space-y-2.5">
            <div>
              <p className="text-xs font-medium text-[#F5F5F5]">Learning Goals</p>
              <p className="text-[11px] text-[#999999]">
                Customize what you want to learn next without modifying GitHub-observed evidence.
              </p>
            </div>
            <div className="flex gap-2">
              <input
                value={newGoal}
                onChange={(e) => setNewGoal(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addLearningGoal())}
                placeholder="Add learning goal (e.g. FastAPI, Kubernetes, React Testing)"
                className="flex-1 px-3 py-2 text-xs rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] placeholder-[#737373] outline-none"
              />
              <Button type="button" size="sm" onClick={addLearningGoal} icon={<Plus className="w-3.5 h-3.5" />}>
                Add Goal
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {learningGoals.map((goal) => (
                <span
                  key={goal}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-[#151515] border border-[#292929] text-[#F5F5F5]"
                >
                  {goal}
                  <button
                    type="button"
                    onClick={() => setLearningGoals(learningGoals.filter((g) => g !== goal))}
                    className="text-[#999999] hover:text-rose-400 cursor-pointer"
                    aria-label={`Remove goal ${goal}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {learningGoals.length === 0 && (
                <span className="text-xs text-[#737373]">
                  No custom learning goals saved yet.
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4">
            <div>
              <h3 className="text-xs font-medium text-[#F5F5F5]">User-Declared Skills</h3>
              <p className="text-[11px] text-[#999999] mt-0.5">
                Skills you explicitly confirm for issue matching.
              </p>
            </div>

            <div className="flex gap-2">
              <input
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
                placeholder="Add skill (e.g. GraphQL, Pytest)"
                className="flex-1 px-3 py-2 text-xs rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] placeholder-[#737373] outline-none"
              />
              <Button type="button" size="sm" onClick={addSkill} icon={<Plus className="w-3.5 h-3.5" />}>
                Add
              </Button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {declaredSkills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-[#151515] border border-[#292929] text-[#F5F5F5]"
                >
                  {skill}
                  <button
                    onClick={() => setDeclaredSkills(declaredSkills.filter((s) => s !== skill))}
                    className="text-[#999999] hover:text-rose-400 cursor-pointer"
                    aria-label={`Remove ${skill}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4">
            <div>
              <h3 className="text-xs font-medium text-[#F5F5F5]">Heuristic / AI-Inferred Skills</h3>
              <p className="text-[11px] text-[#999999] mt-0.5">
                Inferred from repository metadata — remove anything inaccurate.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {inferredSkills.length > 0 ? (
                inferredSkills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-[#151515] border border-[#292929] text-[#CCCCCC]"
                  >
                    {skill}
                    <button
                      onClick={() => setInferredSkills(inferredSkills.filter((s) => s !== skill))}
                      className="text-[#999999] hover:text-rose-400 cursor-pointer"
                      aria-label={`Remove inferred ${skill}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))
              ) : (
                <span className="text-xs text-[#737373]">No inferred skills yet.</span>
              )}
            </div>

            {analysis?.suggestedSkillsToImprove && analysis.suggestedSkillsToImprove.length > 0 && (
              <div className="pt-3 border-t border-[#292929]">
                <p className="text-[11px] font-medium text-[#999999] mb-2">Suggested Skills to Strengthen</p>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.suggestedSkillsToImprove.map((s) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px]"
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
          <Button size="sm" onClick={handleSaveProfile} loading={saving} icon={<Save className="w-3.5 h-3.5" />}>
            Save Profile &amp; Skills
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
