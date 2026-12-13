import { z } from 'zod';

export const updateProfileSchema = z.object({
  displayName: z.string().min(1).max(100).optional(),
  avatar: z.string().url().optional().or(z.literal('')),
  githubUsername: z.string().max(39).regex(/^[a-zA-Z0-9-]*$/, 'Invalid GitHub username').optional(),
  programmingLanguages: z.array(z.string().min(1).max(50)).max(30).optional(),
  frameworks: z.array(z.string().min(1).max(50)).max(30).optional(),
  databases: z.array(z.string().min(1).max(50)).max(20).optional(),
  skills: z.array(z.string().min(1).max(60)).max(50).optional(),
  interests: z.array(z.string().min(1).max(60)).max(30).optional(),
  preferredCategories: z.array(z.string().min(1).max(60)).max(20).optional(),
  preferredDifficulty: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  experienceLevel: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  declaredSkills: z.array(z.string().min(1).max(60)).max(50).optional(),
  inferredSkills: z.array(z.string().min(1).max(60)).max(50).optional(),
  onboardingCompleted: z.boolean().optional(),
});

export const analyzeProfileSchema = z.object({
  githubUsername: z.string().min(1).max(39).regex(/^[a-zA-Z0-9-]+$/, 'Invalid GitHub username'),
  mergeWithDeclared: z.boolean().optional().default(true),
});

export const registerAuthSchema = z.object({
  uid: z.string().min(1).max(128).optional(),
  email: z.string().email(),
  displayName: z.string().min(1).max(100),
  avatar: z.string().optional().default(''),
  githubUsername: z.string().max(39).optional().default(''),
});

export const loginAuthSchema = z.object({
  email: z.string().email().optional(),
  idToken: z.string().optional(),
  demoMode: z.boolean().optional(),
});
