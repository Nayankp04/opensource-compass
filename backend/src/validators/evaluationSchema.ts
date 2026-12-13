import { z } from 'zod';
import { matchWeightsSchema } from './issueSchema';

export const updateWeightsSchema = matchWeightsSchema;

export const createEvaluationDatasetSchema = z.object({
  name: z.string().min(2).max(160),
  description: z.string().max(1000).optional().default(''),
  language: z.string().max(60).optional().default('Multi-language'),
  category: z.string().max(80).optional().default('Cross-Project'),
  developerProfile: z.object({
    programmingLanguages: z.array(z.string()).optional().default([]),
    frameworks: z.array(z.string()).optional().default([]),
    databases: z.array(z.string()).optional().default([]),
    skills: z.array(z.string()).optional().default([]),
    interests: z.array(z.string()).optional().default([]),
    preferredCategories: z.array(z.string()).optional().default([]),
    preferredDifficulty: z.enum(['beginner', 'intermediate', 'advanced']).optional().default('intermediate'),
    experienceLevel: z.enum(['beginner', 'intermediate', 'advanced']).optional().default('intermediate'),
  }),
  items: z
    .array(
      z.object({
        relevanceGrade: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
        issue: z.object({
          id: z.number().int(),
          number: z.number().int().nonnegative().default(1),
          title: z.string().min(1),
          body: z.string().optional().default(''),
          state: z.enum(['open', 'closed']).optional().default('open'),
          htmlUrl: z.string().url().optional().default('https://github.com/bench/repo/issues/1'),
          repositoryFullName: z.string().min(1),
          repositoryUrl: z.string().optional().default('https://github.com/bench/repo'),
          labels: z.array(z.string()).optional().default([]),
          commentsCount: z.number().int().nonnegative().optional().default(0),
          createdAt: z.string().optional().default(() => new Date().toISOString()),
          updatedAt: z.string().optional().default(() => new Date().toISOString()),
          author: z
            .object({
              login: z.string().default('bench'),
              avatarUrl: z.string().default(''),
            })
            .optional()
            .default({ login: 'bench', avatarUrl: '' }),
          repositoryLanguage: z.string().nullable().optional(),
          repositoryTopics: z.array(z.string()).optional().default([]),
        }),
      })
    )
    .min(2),
});

export const runRecommendationBenchmarkSchema = z.object({
  datasetId: z.string().min(1).optional().default('cross-project-polyglot-v1'),
  k: z.coerce.number().int().min(1).max(20).optional().default(3),
  weights: matchWeightsSchema.optional(),
});

export const runCrossProjectSchema = z.object({
  useLiveGitHub: z.boolean().optional().default(false),
});

export const runRagBenchmarkSchema = z.object({
  repositoryId: z.string().optional(),
  k: z.coerce.number().int().min(1).max(10).optional().default(3),
  queries: z
    .array(
      z.object({
        queryId: z.string().min(1),
        query: z.string().min(1),
        expectedFilePaths: z.array(z.string().min(1)).min(1),
      })
    )
    .optional(),
});

export const evaluateCodeSchema = z.object({
  label: z.string().min(1).max(160),
  language: z.string().min(1).max(40).default('JavaScript'),
  framework: z.string().min(1).max(60).default('Vitest-compatible'),
  sourceCode: z.string().max(30000).optional().default(''),
  testCode: z.string().max(30000).optional(),
  externalTestResults: z
    .array(
      z.object({
        name: z.string().min(1),
        passed: z.boolean(),
        error: z.string().optional(),
      })
    )
    .optional(),
});

export const humanAssessmentSchema = z.object({
  runId: z.string().min(1),
  strategy: z.string().min(1).max(80),
  evaluatorRole: z.string().min(1).max(80).default('Research Evaluator'),
  relevanceRating: z.coerce.number().min(1).max(5),
  clarityRating: z.coerce.number().min(1).max(5),
  readinessAccuracyRating: z.coerce.number().min(1).max(5),
  notes: z.string().max(1500).optional().default(''),
});
