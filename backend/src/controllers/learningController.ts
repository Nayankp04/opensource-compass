import { Request, Response } from 'express';
import { contributionRepository } from '../repositories/contributionRepository';
import { profileRepository } from '../repositories/profileRepository';
import { issueService } from '../services/github/issueService';
import { repositoryService } from '../services/github/repositoryService';
import { learningPathService } from '../services/learning/learningPathService';
import { ApiError } from '../utils/ApiError';

export const learningController = {
  async getRecommendations(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    let items = await contributionRepository.listLearningPaths(req.user.uid);
    if (items.length === 0) {
      const profile = await profileRepository.getByUid(req.user.uid);
      const generated = learningPathService.generateRecommendations(profile, []);
      items = await contributionRepository.replaceLearningPaths(req.user.uid, generated);
    }
    const roadmap = await contributionRepository.getSavedRoadmap(req.user.uid);
    res.json({ success: true, data: items, roadmap });
  },

  async generate(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const profile = await profileRepository.getByUid(req.user.uid);
    const primaryLang = profile?.programmingLanguages?.[0];
    const issueRes = await issueService
      .searchIssues({
        language: primaryLang || undefined,
        perPage: 8,
      })
      .catch(() => ({ issues: [] }));
    const generated = learningPathService.generateRecommendations(profile, issueRes.issues);
    const saved = await contributionRepository.replaceLearningPaths(req.user.uid, generated);
    res.json({ success: true, data: saved });
  },

  async updateProgress(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const progress = Number(req.body.progress ?? 0);
    const updated = await contributionRepository.updateLearningProgress(
      req.user.uid,
      String(req.params.id),
      progress
    );
    if (!updated) throw ApiError.notFound('Learning path item not found');
    res.json({ success: true, data: updated });
  },

  async getRoadmap(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const existing = await contributionRepository.getSavedRoadmap(req.user.uid);
    if (existing) {
      return res.json({ success: true, data: existing });
    }
    const profile = await profileRepository.getByUid(req.user.uid);
    const defaultGoal =
      profile?.learningGoals?.[0] || profile?.primaryLanguages?.[0] || 'Full Stack Development';
    const { query, language } = learningPathService.getSearchQueryForGoal(defaultGoal);
    const [repoSearch, issueSearch] = await Promise.all([
      repositoryService.searchRepositories({ query, language, perPage: 8 }).catch(() => ({ repositories: [] })),
      issueService.searchIssues({ language, perPage: 8 }).catch(() => ({ issues: [] })),
    ]);
    const roadmap = learningPathService.buildStructuredRoadmap({
      uid: req.user.uid,
      goal: defaultGoal,
      profile,
      liveRepos: repoSearch.repositories,
      liveIssues: issueSearch.issues,
    });
    const saved = await contributionRepository.saveRoadmap(roadmap);
    return res.json({ success: true, data: saved });
  },

  async generateRoadmap(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const goal = String(req.body?.goal || '').trim();
    if (!goal) {
      throw ApiError.badRequest('Please specify what you want to learn (e.g., Python, React, Machine Learning).');
    }
    const [profile, previous] = await Promise.all([
      profileRepository.getByUid(req.user.uid),
      contributionRepository.getSavedRoadmap(req.user.uid),
    ]);
    const previousCompletedStages =
      previous && previous.goal.toLowerCase() === goal.toLowerCase()
        ? previous.stages.filter((s) => s.completed).map((s) => s.stageNumber)
        : [];

    const { query, language } = learningPathService.getSearchQueryForGoal(goal);
    const [repoSearch, issueSearch] = await Promise.all([
      repositoryService.searchRepositories({ query, language, perPage: 8 }).catch(() => ({ repositories: [] })),
      issueService.searchIssues({ query: goal, language, perPage: 8 }).catch(() => ({ issues: [] })),
    ]);

    const roadmap = learningPathService.buildStructuredRoadmap({
      uid: req.user.uid,
      goal,
      profile,
      liveRepos: repoSearch.repositories,
      liveIssues: issueSearch.issues,
      previousCompletedStages,
    });
    const saved = await contributionRepository.saveRoadmap(roadmap);
    res.status(201).json({ success: true, data: saved });
  },

  async toggleRoadmapStage(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const stageNumber = Number(req.params.stageNumber);
    const completed = Boolean(req.body?.completed);
    const existing = await contributionRepository.getSavedRoadmap(req.user.uid);
    if (!existing) {
      throw ApiError.notFound('No active learning roadmap found. Generate a roadmap first.');
    }
    const updatedStages = existing.stages.map((st) =>
      st.stageNumber === stageNumber ? { ...st, completed } : st
    );
    const saved = await contributionRepository.saveRoadmap({
      ...existing,
      stages: updatedStages,
    });
    res.json({ success: true, data: saved });
  },
};
