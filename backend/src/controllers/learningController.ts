import { Request, Response } from 'express';
import { contributionRepository } from '../repositories/contributionRepository';
import { profileRepository } from '../repositories/profileRepository';
import { issueService } from '../services/github/issueService';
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
    res.json({ success: true, data: items });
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
};
