import { z } from 'zod';

export const matchWeightsSchema = z.object({
  skillCompatibility: z.number().min(0).max(1).default(0.35),
  complexitySuitability: z.number().min(0).max(1).default(0.25),
  interestMatch: z.number().min(0).max(1).default(0.2),
  activitySuitability: z.number().min(0).max(1).default(0.1),
  experienceCompatibility: z.number().min(0).max(1).default(0.1),
});

export const matchRequestSchema = z.object({
  issue: z.object({
    id: z.number().optional().default(0),
    number: z.number().optional().default(1),
    title: z.string().min(1),
    body: z.string().optional().default(''),
    labels: z.array(z.string()).optional().default([]),
    commentsCount: z.number().optional().default(0),
    updatedAt: z.string().optional().default(() => new Date().toISOString()),
    repositoryFullName: z.string().min(1),
    repositoryLanguage: z.string().nullable().optional(),
    repositoryTopics: z.array(z.string()).optional().default([]),
  }),
  weights: matchWeightsSchema.optional(),
});

const developerFeedbackSchema = z
  .object({
    rating: z.number().min(1).max(5).optional(),
    helpfulness: z.string().max(1000).optional(),
    blockers: z.string().max(1000).optional(),
  })
  .optional();

export const contributionCreateSchema = z.object({
  repositoryName: z.string().min(1).max(200),
  issueNumber: z.number().int().nonnegative().default(0),
  issueTitle: z.string().min(1).max(300),
  issueUrl: z.string().url(),
  pullRequestUrl: z.string().url().optional().or(z.literal('')),
  status: z
    .enum(['Saved', 'Planned', 'In Progress', 'PR Submitted', 'Merged', 'Closed', 'Abandoned'])
    .default('Saved'),
  notes: z.string().max(5000).optional().default(''),
  verificationSource: z.enum(['manual', 'github-verified']).optional().default('manual'),
  testResultStatus: z.enum(['not-run', 'passed', 'failed']).optional().default('not-run'),
  testPassRate: z.number().min(0).max(100).optional(),
  developerFeedback: developerFeedbackSchema,
});

export const contributionUpdateSchema = z.object({
  pullRequestUrl: z.string().url().optional().or(z.literal('')),
  status: z
    .enum(['Saved', 'Planned', 'In Progress', 'PR Submitted', 'Merged', 'Closed', 'Abandoned'])
    .optional(),
  notes: z.string().max(5000).optional(),
  verificationSource: z.enum(['manual', 'github-verified']).optional(),
  testResultStatus: z.enum(['not-run', 'passed', 'failed']).optional(),
  testPassRate: z.number().min(0).max(100).optional(),
  developerFeedback: developerFeedbackSchema,
});

export const saveRepoSchema = z.object({
  repositoryId: z.number().int().nonnegative(),
  fullName: z.string().min(1).max(200),
  description: z.string().max(1000).optional().default(''),
  language: z.string().nullable().optional(),
  stars: z.number().int().nonnegative().optional().default(0),
  repositoryUrl: z.string().url(),
  notes: z.string().max(4000).optional().default(''),
  itemStatus: z
    .enum(['Bookmarked', 'Reading', 'In Progress', 'Completed'])
    .optional()
    .default('Bookmarked'),
});

export const saveIssueSchema = z.object({
  issueId: z.number().int().nonnegative(),
  issueNumber: z.number().int().nonnegative().default(0),
  repositoryName: z.string().min(1).max(200),
  issueTitle: z.string().min(1).max(300),
  issueUrl: z.string().url(),
  requiredSkills: z.array(z.string()).optional().default([]),
  matchScore: z.number().min(0).max(100).optional().default(0),
  status: z
    .enum(['Saved', 'Planned', 'In Progress', 'PR Submitted', 'Merged', 'Closed', 'Abandoned'])
    .optional()
    .default('Saved'),
  notes: z.string().max(4000).optional().default(''),
  itemStatus: z
    .enum(['Bookmarked', 'Reading', 'In Progress', 'Completed'])
    .optional()
    .default('Bookmarked'),
});

export const savedItemPatchSchema = z.object({
  notes: z.string().max(4000).optional(),
  itemStatus: z.enum(['Bookmarked', 'Reading', 'In Progress', 'Completed']).optional(),
});

export const saveResourceSchema = z.object({
  kind: z.enum(['learning-resource', 'implementation-plan']),
  title: z.string().min(1).max(240),
  repositoryFullName: z.string().max(200).optional(),
  issueNumber: z.number().int().nonnegative().optional(),
  url: z.string().url().optional().or(z.literal('')),
  content: z.string().min(1).max(25000),
  notes: z.string().max(4000).optional().default(''),
  itemStatus: z
    .enum(['Bookmarked', 'Reading', 'In Progress', 'Completed'])
    .optional()
    .default('Bookmarked'),
});
