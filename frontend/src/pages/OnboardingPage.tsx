import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Github, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { useProfile } from '../hooks/useProfile';
import { profileService } from '../services/profileService';
import { extractErrorMessage } from '../services/api';
import { DifficultyLevel, ExperienceLevel } from '../types/user';
import {
  DATABASES_LIST,
  FRAMEWORKS_LIST,
  INTEREST_TOPICS,
  PROGRAMMING_LANGUAGES,
} from '../utils/constants';

export function OnboardingPage() {
  const navigate = useNavigate();
  const { profile, refreshProfile } = useProfile();

  const [githubUsername, setGithubUsername] = useState(profile?.githubUsername || '');
  const [languages, setLanguages] = useState<string[]>(profile?.programmingLanguages || ['TypeScript']);
  const [frameworks, setFrameworks] = useState<string[]>(profile?.frameworks || ['React']);
  const [databases, setDatabases] = useState<string[]>(profile?.databases || ['PostgreSQL']);
  const [interests, setInterests] = useState<string[]>(profile?.interests || ['Developer Tools']);
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    profile?.experienceLevel || 'beginner'
  );
  const [preferredDifficulty, setPreferredDifficulty] = useState<DifficultyLevel>(
    profile?.preferredDifficulty || 'beginner'
  );
  const [analyzingGh, setAnalyzingGh] = useState(false);
  const [saving, setSaving] = useState(false);

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
  };

  const handleAnalyzeGitHub = async () => {
    if (!githubUsername.trim()) {
      toast.error('Enter a GitHub username first.');
      return;
    }
    setAnalyzingGh(true);
    try {
      const res = await profileService.analyzeGitHubProfile(githubUsername.trim(), true);
      if (res.profile.programmingLanguages?.length) setLanguages(res.profile.programmingLanguages);
      if (res.profile.frameworks?.length) setFrameworks(res.profile.frameworks);
      if (res.profile.interests?.length) setInterests(res.profile.interests);
      if (res.profile.experienceLevel) setExperienceLevel(res.profile.experienceLevel);
      toast.success(`Analyzed @${githubUsername.trim()} from GitHub!`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not analyze GitHub profile'));
    } finally {
      setAnalyzingGh(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const declaredSkills = Array.from(new Set([...languages, ...frameworks, ...databases]));
      await profileService.updateProfile({
        githubUsername: githubUsername.trim(),
        programmingLanguages: languages,
        frameworks,
        databases,
        interests,
        preferredCategories: interests.slice(0, 4),
        experienceLevel,
        preferredDifficulty,
        declaredSkills,
        skills: declaredSkills,
        onboardingCompleted: true,
      });
      await refreshProfile();
      toast.success('Developer profile saved!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save onboarding profile'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] bg-dot-grid text-[#F5F5F5] py-10 px-4">
      <div className="max-w-3xl mx-auto rounded-xl border border-[#292929] bg-[#111111] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#292929] pb-5">
          <div>
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#999999]">
              Developer Onboarding
            </span>
            <h1 className="text-xl font-medium text-[#F5F5F5] mt-1">
              Configure Your Contribution Stack
            </h1>
            <p className="text-xs text-[#999999] mt-1">
              Connect GitHub or select your stack. Optional fields can be skipped anytime.
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')}>
            Skip for now
          </Button>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          <div className="p-4 rounded-lg bg-[#151515] border border-[#292929] space-y-3">
            <label className="text-xs font-medium text-[#999999]">
              GitHub Connection (Optional)
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <Input
                value={githubUsername}
                onChange={(e) => setGithubUsername(e.target.value)}
                placeholder="e.g. torvalds or your GitHub username"
                leftIcon={<Github className="w-4 h-4" />}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={handleAnalyzeGitHub}
                loading={analyzingGh}
                icon={<Sparkles className="w-4 h-4" />}
                className="shrink-0"
              >
                Analyze GitHub
              </Button>
            </div>
          </div>

          {[
            { label: 'Programming Languages', options: PROGRAMMING_LANGUAGES, state: languages, setter: setLanguages },
            { label: 'Frameworks & Libraries', options: FRAMEWORKS_LIST, state: frameworks, setter: setFrameworks },
            { label: 'Databases (Optional)', options: DATABASES_LIST, state: databases, setter: setDatabases },
            { label: 'Technical Interests', options: INTEREST_TOPICS, state: interests, setter: setInterests },
          ].map((group) => (
            <div key={group.label} className="space-y-2">
              <p className="text-xs font-medium text-[#999999]">
                {group.label}
              </p>
              <div className="flex flex-wrap gap-2">
                {group.options.map((opt) => {
                  const selected = group.state.includes(opt);
                  return (
                    <button
                      type="button"
                      key={opt}
                      onClick={() => toggleItem(group.state, group.setter, opt)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#F5F5F5] text-[#050505] border-[#F5F5F5]'
                          : 'bg-[#151515] text-[#999999] border-[#292929] hover:border-[#4A4A4A] hover:text-[#F5F5F5]'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#999999] mb-2">
                Experience Level
              </label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
                className="w-full rounded-lg bg-[#0B0B0B] border border-[#292929] px-3 py-2 text-xs text-[#F5F5F5] outline-none focus:border-[#737373]"
              >
                <option value="beginner">Beginner (First OSS PRs)</option>
                <option value="intermediate">Intermediate (Comfortable with Git & APIs)</option>
                <option value="advanced">Advanced (Architecture & Systems)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#999999] mb-2">
                Preferred Contribution Difficulty
              </label>
              <select
                value={preferredDifficulty}
                onChange={(e) => setPreferredDifficulty(e.target.value as DifficultyLevel)}
                className="w-full rounded-lg bg-[#0B0B0B] border border-[#292929] px-3 py-2 text-xs text-[#F5F5F5] outline-none focus:border-[#737373]"
              >
                <option value="beginner">Beginner-friendly &amp; Scoped</option>
                <option value="intermediate">Intermediate Features &amp; Fixes</option>
                <option value="advanced">Advanced / Complex Issues</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-[#292929]">
            <Button type="submit" size="lg" loading={saving}>
              Save Profile &amp; Go to Dashboard
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
