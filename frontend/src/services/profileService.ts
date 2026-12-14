import { api } from './api';
import {
  DeveloperAnalysisJobStatus,
  DeveloperProfile,
  ExperienceLevel,
  UserRecord,
} from '../types/user';

export const profileService = {
  async getProfile() {
    const res = await api.get<{
      success: boolean;
      data: {
        user: UserRecord | null;
        profile: DeveloperProfile | null;
        analysisStatus?: DeveloperAnalysisJobStatus;
      };
    }>('/developer/profile');
    return res.data.data;
  },

  async getAnalysisStatus() {
    const res = await api.get<{ success: boolean; data: DeveloperAnalysisJobStatus }>(
      '/developer/analysis-status',
    );
    return res.data.data;
  },

  async triggerDeveloperAnalysis(payload: {
    githubUsername?: string;
    async?: boolean;
    selfReportedSkills?: string[];
    preferredLanguages?: string[];
    experienceLevel?: ExperienceLevel;
    interests?: string[];
  } = {}) {
    const res = await api.post<{
      success: boolean;
      data: {
        profile?: DeveloperProfile;
        analysisStatus: DeveloperAnalysisJobStatus;
      };
    }>('/developer/analyze', payload);
    return res.data.data;
  },

  async updateProfile(patch: Partial<DeveloperProfile> & { displayName?: string; avatar?: string }) {
    const res = await api.patch<{
      success: boolean;
      data: { profile: DeveloperProfile };
    }>('/developer/preferences', {
      selfReportedSkills: patch.selfReportedSkills ?? patch.declaredSkills,
      preferredLanguages: patch.programmingLanguages,
      experienceLevel: patch.experienceLevel,
      interests: patch.interests,
      learningGoals: patch.learningGoals,
    });
    return res.data.data.profile;
  },

  async analyzeGitHubProfile(githubUsername: string, _mergeWithDeclared = true) {
    const res = await api.post<{
      success: boolean;
      data: { profile: DeveloperProfile; analysisStatus: DeveloperAnalysisJobStatus };
    }>('/developer/analyze', { githubUsername });
    const profile = res.data.data.profile;
    const rawLangs = profile.observedEvidence?.languageBytes ?? {};
    const totalBytes = Object.values(rawLangs).reduce((a, b) => a + b, 0) || 1;
    const languageDistribution = Object.entries(rawLangs)
      .sort((a, b) => b[1] - a[1])
      .map(([language, bytes]) => ({
        language,
        bytes,
        percentage: Math.round((bytes / totalBytes) * 100),
      }));

    return {
      ...res.data.data,
      analysis: {
        githubUser: {
          login: profile.githubUsername || githubUsername,
          name: profile.githubUsername || githubUsername,
          avatarUrl: '',
          bio: profile.aiSummary || null,
          htmlUrl: `https://github.com/${profile.githubUsername || githubUsername}`,
          publicRepos: profile.observedEvidence?.repoCount ?? 0,
          followers: 0,
          following: 0,
          location: null,
          company: null,
          createdAt: profile.profileLastAnalyzedAt || new Date().toISOString(),
        },
        languageDistribution,
        skillCategories: [
          { category: 'Confirmed Skills', skills: profile.confirmedSkills || profile.inferredSkills || [] },
          { category: 'Probable Skills', skills: profile.probableSkills || [] },
          { category: 'Frameworks & Tools', skills: profile.frameworks || [] },
        ],
        suggestedSkillsToImprove: profile.skillGaps || [],
        evidenceNote:
          profile.observedEvidence?.note ||
          profile.evidence.join(' · ') ||
          'GitHub repository signals analyzed.',
      },
    };
  },
};
