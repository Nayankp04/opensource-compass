import { z } from 'zod';

export const analyzeIssueSchema = z.object({
  owner: z.string().min(1).max(100),
  repo: z.string().min(1).max(100),
  issueNumber: z.coerce.number().int().positive(),
  title: z.string().optional(),
  body: z.string().optional(),
  labels: z.array(z.string()).optional(),
});

export const explainCodeSchema = z.object({
  repositoryFullName: z.string().optional().default(''),
  filePath: z.string().optional().default('snippet.ts'),
  code: z.string().min(1).max(25000),
  question: z.string().max(1500).optional().default('Explain how this code works and key responsibilities.'),
});

export const suggestSolutionSchema = z.object({
  repositoryFullName: z.string().min(1),
  issueNumber: z.coerce.number().int().positive().optional(),
  issueTitle: z.string().min(1),
  issueBody: z.string().optional().default(''),
  filePath: z.string().optional(),
  existingCode: z.string().max(25000).optional(),
  instructions: z.string().max(2000).optional(),
});

export const debugCodeSchema = z.object({
  repositoryFullName: z.string().optional().default(''),
  code: z.string().max(25000).optional().default(''),
  errorMessage: z.string().min(1).max(8000),
  context: z.string().max(3000).optional().default(''),
});

export const generateTestsSchema = z.object({
  repositoryFullName: z.string().optional().default(''),
  filePath: z.string().optional().default('target.ts'),
  code: z.string().min(1).max(25000),
  framework: z.string().max(60).optional().default('vitest / jest'),
});

export const generatePrSchema = z.object({
  repositoryFullName: z.string().min(1),
  issueNumber: z.coerce.number().int().positive().optional(),
  issueTitle: z.string().min(1),
  changesSummary: z.string().min(1).max(8000),
  testingNotes: z.string().max(3000).optional().default(''),
});

export const indexRepositorySchema = z.object({
  owner: z.string().min(1).max(100),
  repo: z.string().min(1).max(100),
  branch: z.string().max(120).optional(),
  selectedPaths: z.array(z.string()).max(60).optional(),
  focusKeywords: z.array(z.string()).max(15).optional(),
  maxFiles: z.coerce.number().int().min(1).max(60).optional().default(24),
  maxContextTokens: z.coerce.number().int().min(2000).max(100000).optional().default(40000),
});

export const searchRagSchema = z.object({
  repositoryId: z.string().min(1),
  query: z.string().min(1).max(1000),
  topK: z.coerce.number().int().min(1).max(15).optional().default(5),
  maxContextTokens: z.coerce.number().int().min(500).max(16000).optional().default(4500),
});
