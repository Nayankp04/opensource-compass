import { Request, Response } from 'express';
import { profileRepository } from '../repositories/profileRepository';
import { userRepository } from '../repositories/userRepository';
import { developerProfiler } from '../services/intelligence/developerProfiler';
import { ApiError } from '../utils/ApiError';

export const profileController = {
  async getProfile(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const [user, profile] = await Promise.all([
      userRepository.getByUid(req.user.uid),
      profileRepository.getByUid(req.user.uid),
    ]);
    res.json({ success: true, data: { user, profile } });
  },

  async updateProfile(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const { displayName, avatar, githubUsername, ...profilePatch } = req.body;

    if (displayName !== undefined || avatar !== undefined || githubUsername !== undefined) {
      const existingUser = await userRepository.getByUid(req.user.uid);
      const now = new Date().toISOString();
      await userRepository.upsert({
        uid: req.user.uid,
        email: existingUser?.email || req.user.email,
        displayName: displayName ?? existingUser?.displayName ?? req.user.displayName ?? 'Developer',
        avatar: avatar ?? existingUser?.avatar ?? '',
        githubUsername: githubUsername ?? existingUser?.githubUsername ?? '',
        createdAt: existingUser?.createdAt || now,
        updatedAt: now,
      });
    }

    const updated = await profileRepository.upsert(req.user.uid, {
      ...profilePatch,
      ...(githubUsername !== undefined ? { githubUsername } : {}),
    });

    res.json({ success: true, data: updated });
  },

  async analyzeProfile(req: Request, res: Response) {
    if (!req.user) throw ApiError.unauthorized();
    const { githubUsername, mergeWithDeclared } = req.body;

    const analysis = await developerProfiler.analyzeGitHubUsername(githubUsername);
    const existing = await profileRepository.getByUid(req.user.uid);

    const declaredSkills = existing?.declaredSkills || existing?.skills || [];
    const mergedSkills = mergeWithDeclared
      ? Array.from(new Set([...declaredSkills, ...(analysis.inferredProfile.inferredSkills || [])]))
      : analysis.inferredProfile.inferredSkills || [];

    const savedProfile = await profileRepository.upsert(req.user.uid, {
      ...analysis.inferredProfile,
      declaredSkills,
      skills: mergedSkills,
      programmingLanguages: Array.from(
        new Set([
          ...(analysis.inferredProfile.programmingLanguages || []),
          ...(existing?.programmingLanguages || []),
        ])
      ),
      frameworks: Array.from(
        new Set([
          ...(analysis.inferredProfile.frameworks || []),
          ...(existing?.frameworks || []),
        ])
      ),
    });

    const existingUser = await userRepository.getByUid(req.user.uid);
    const now = new Date().toISOString();
    await userRepository.upsert({
      uid: req.user.uid,
      email: existingUser?.email || req.user.email,
      displayName: existingUser?.displayName || analysis.githubUser.name || githubUsername,
      avatar: existingUser?.avatar || analysis.githubUser.avatarUrl,
      githubUsername,
      createdAt: existingUser?.createdAt || now,
      updatedAt: now,
    });

    res.json({
      success: true,
      data: {
        analysis,
        profile: savedProfile,
      },
    });
  },
};
