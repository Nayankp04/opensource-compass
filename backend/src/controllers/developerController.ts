import { Request, Response } from 'express';
import { z } from 'zod';
import { profileRepository } from '../repositories/profileRepository';
import { userRepository } from '../repositories/userRepository';
import { developerIntelligenceService } from '../services/intelligence/developerIntelligenceService';

const analyzeBodySchema = z.object({
  githubUsername: z.string().trim().min(1).optional(),
  async: z.boolean().optional(),
  selfReportedSkills: z.array(z.string().trim()).optional(),
  preferredLanguages: z.array(z.string().trim()).optional(),
  experienceLevel: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  interests: z.array(z.string().trim()).optional(),
});

const preferencesBodySchema = z.object({
  selfReportedSkills: z.array(z.string().trim()).optional(),
  declaredSkills: z.array(z.string().trim()).optional(),
  preferredLanguages: z.array(z.string().trim()).optional(),
  programmingLanguages: z.array(z.string().trim()).optional(),
  experienceLevel: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  interests: z.array(z.string().trim()).optional(),
  learningGoals: z.array(z.string().trim()).optional(),
});

export const developerController = {
  async getProfile(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }

    const [user, profile, analysisStatus] = await Promise.all([
      userRepository.getByUid(req.user.uid),
      profileRepository.getByUid(req.user.uid),
      developerIntelligenceService.getAnalysisStatus(req.user.uid),
    ]);

    return res.json({
      success: true,
      data: {
        user,
        profile,
        analysisStatus,
      },
    });
  },

  async getAnalysisStatus(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const status = await developerIntelligenceService.getAnalysisStatus(req.user.uid);
    return res.json({ success: true, data: status });
  },

  async analyze(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const parsed = analyzeBodySchema.parse(req.body || {});
    const username = parsed.githubUsername || req.user.githubUsername;

    if (parsed.async) {
      const status = developerIntelligenceService.triggerAsyncAnalysis(req.user.uid, username);
      return res.status(202).json({ success: true, data: { analysisStatus: status } });
    }

    const profile = await developerIntelligenceService.analyzeDeveloperProfile({
      uid: req.user.uid,
      username,
      selfReportedSkills: parsed.selfReportedSkills,
      preferredLanguages: parsed.preferredLanguages,
      experienceLevel: parsed.experienceLevel,
      interests: parsed.interests,
    });

    const analysisStatus = await developerIntelligenceService.getAnalysisStatus(req.user.uid);
    return res.json({ success: true, data: { profile, analysisStatus } });
  },

  async updatePreferences(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }

    const parsed = preferencesBodySchema.parse(req.body || {});
    const existing = await profileRepository.getByUid(req.user.uid);
    const selfReported: string[] =
      parsed.selfReportedSkills ?? parsed.declaredSkills ?? existing?.selfReportedSkills ?? [];
    const confirmed = existing?.confirmedSkills || [];
    const probable = existing?.probableSkills || [];
    const unknownSkills = selfReported.filter(
      (s: string) =>
        !confirmed.some((c: string) => c.toLowerCase() === s.toLowerCase()) &&
        !probable.some((p: string) => p.toLowerCase() === s.toLowerCase()),
    );

    const updated = await profileRepository.upsert(req.user.uid, {
      selfReportedSkills: selfReported,
      declaredSkills: selfReported,
      unknownSkills,
      programmingLanguages:
        parsed.programmingLanguages ??
        parsed.preferredLanguages ??
        existing?.programmingLanguages ??
        [],
      experienceLevel: parsed.experienceLevel ?? existing?.experienceLevel ?? 'intermediate',
      developerLevel: existing?.developerLevel ?? parsed.experienceLevel ?? 'intermediate',
      interests: parsed.interests ?? existing?.interests ?? [],
      learningGoals: parsed.learningGoals ?? existing?.learningGoals ?? [],
    });

    return res.json({ success: true, data: { profile: updated } });
  },
};
