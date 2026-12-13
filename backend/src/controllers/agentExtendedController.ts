import { Request, Response } from 'express';
import { z } from 'zod';
import { agentConversationRepository } from '../repositories/agentConversationRepository';
import { profileRepository } from '../repositories/profileRepository';
import { aiOrchestrator } from '../services/ai/AIOrchestrator';

const analyzeIssueSchema = z.object({
  owner: z.string().trim().min(1),
  repo: z.string().trim().min(1),
  issueNumber: z.coerce.number().int().positive(),
  title: z.string().optional(),
  body: z.string().optional(),
  labels: z.array(z.string()).optional(),
});

const analyzeRepoSchema = z.object({
  owner: z.string().trim().min(1),
  repo: z.string().trim().min(1),
});

const explainCodeSchema = z.object({
  repositoryFullName: z.string().optional(),
  filePath: z.string().default('snippet.ts'),
  code: z.string().optional().default(''),
  question: z.string().default('Explain what this code does and how to modify it safely.'),
});

const chatSchema = z.object({
  question: z.string().trim().min(1, 'Question cannot be empty.'),
  repositoryFullName: z.string().optional(),
  issueNumber: z.coerce.number().int().positive().optional(),
  issueTitle: z.string().optional(),
  issueBody: z.string().optional(),
  filePath: z.string().optional(),
  code: z.string().optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      })
    )
    .optional(),
});

const suggestSolutionSchema = z.object({
  repositoryFullName: z.string().min(1),
  issueNumber: z.coerce.number().int().positive().optional(),
  issueTitle: z.string().min(1),
  issueBody: z.string().default(''),
  filePath: z.string().optional(),
  existingCode: z.string().optional(),
  instructions: z.string().optional(),
});

const debugSchema = z.object({
  repositoryFullName: z.string().optional(),
  code: z.string().optional(),
  errorMessage: z.string().min(1),
  context: z.string().optional(),
});

const generateTestsSchema = z.object({
  repositoryFullName: z.string().optional(),
  filePath: z.string().default('module.ts'),
  code: z.string().min(1),
  framework: z.string().default('vitest'),
});

const generatePrSchema = z.object({
  repositoryFullName: z.string().min(1),
  issueNumber: z.coerce.number().int().positive().optional(),
  issueTitle: z.string().min(1),
  changesSummary: z.string().min(1),
  testingNotes: z.string().optional(),
});

export const agentExtendedController = {
  async status(_req: Request, res: Response) {
    return res.json({ success: true, data: aiOrchestrator.getProviderStatus() });
  },

  async listConversations(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const items = await agentConversationRepository.listByUser(req.user.uid);
    return res.json({ success: true, data: items });
  },

  async analyzeIssue(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const parsed = analyzeIssueSchema.parse(req.body);
    const profile = await profileRepository.getByUid(req.user.uid);
    const result = await aiOrchestrator.analyzeIssue({
      ...parsed,
      profile,
    });

    const conv = await agentConversationRepository.recordTurn({
      uid: req.user.uid,
      repositoryFullName: `${parsed.owner}/${parsed.repo}`,
      issueNumber: parsed.issueNumber,
      action: 'explain-issue',
      promptSummary: `Explain issue #${parsed.issueNumber} in ${parsed.owner}/${parsed.repo}`,
      responseSummary: result.guide.issueOverview || result.guide.problemExplanation,
      modelUsed: result.guide.providerUsed,
    });

    return res.json({
      success: true,
      data: { ...result, conversationId: conv.documentId },
    });
  },

  async analyzeRepository(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const parsed = analyzeRepoSchema.parse(req.body);
    const profile = await profileRepository.getByUid(req.user.uid);
    const result = await aiOrchestrator.analyzeRepository({
      owner: parsed.owner,
      repo: parsed.repo,
      profile,
    });

    const conv = await agentConversationRepository.recordTurn({
      uid: req.user.uid,
      repositoryFullName: `${parsed.owner}/${parsed.repo}`,
      action: 'analyze-repository',
      promptSummary: `Analyze repository ${parsed.owner}/${parsed.repo}`,
      responseSummary: result.architectureSummary,
      modelUsed: result.model,
    });

    return res.json({
      success: true,
      data: { ...result, conversationId: conv.documentId },
    });
  },

  async explainCode(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const parsed = explainCodeSchema.parse(req.body);
    const profile = await profileRepository.getByUid(req.user.uid);
    const result = await aiOrchestrator.explainCode({
      ...parsed,
      profile,
    });

    const conv = await agentConversationRepository.recordTurn({
      uid: req.user.uid,
      repositoryFullName: parsed.repositoryFullName,
      action: 'explain-code',
      promptSummary: `${parsed.question} (${parsed.filePath})`,
      responseSummary: result.explanation,
      modelUsed: result.providerUsed,
    });

    return res.json({
      success: true,
      data: { ...result, conversationId: conv.documentId },
    });
  },

  async chat(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const parsed = chatSchema.parse(req.body);
    const profile = await profileRepository.getByUid(req.user.uid);
    const result = await aiOrchestrator.chat({
      ...parsed,
      profile,
    });

    const conv = await agentConversationRepository.recordTurn({
      uid: req.user.uid,
      repositoryFullName: parsed.repositoryFullName,
      issueNumber: parsed.issueNumber,
      action: 'chat',
      promptSummary: parsed.question.slice(0, 200),
      responseSummary: result.answer,
      modelUsed: result.providerUsed,
    });

    return res.json({
      success: true,
      data: { ...result, conversationId: conv.documentId },
    });
  },

  async suggestSolution(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const parsed = suggestSolutionSchema.parse(req.body);
    const profile = await profileRepository.getByUid(req.user.uid);
    const result = await aiOrchestrator.suggestSolution({
      ...parsed,
      profile,
    });

    const conv = await agentConversationRepository.recordTurn({
      uid: req.user.uid,
      repositoryFullName: parsed.repositoryFullName,
      issueNumber: parsed.issueNumber,
      action: 'implementation-plan',
      promptSummary: `Implementation plan for "${parsed.issueTitle}"`,
      responseSummary: result.explanation,
      modelUsed: result.providerUsed,
    });

    return res.json({
      success: true,
      data: { ...result, conversationId: conv.documentId },
    });
  },

  async debugCode(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const parsed = debugSchema.parse(req.body);
    const profile = await profileRepository.getByUid(req.user.uid);
    const result = await aiOrchestrator.debugCode({
      ...parsed,
      profile,
    });

    const conv = await agentConversationRepository.recordTurn({
      uid: req.user.uid,
      repositoryFullName: parsed.repositoryFullName,
      action: 'debug',
      promptSummary: parsed.errorMessage.slice(0, 200),
      responseSummary: result.rootCause,
      modelUsed: result.providerUsed,
    });

    return res.json({
      success: true,
      data: { ...result, conversationId: conv.documentId },
    });
  },

  async generateTests(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const parsed = generateTestsSchema.parse(req.body);
    const profile = await profileRepository.getByUid(req.user.uid);
    const result = await aiOrchestrator.generateTests({
      ...parsed,
      profile,
    });

    const conv = await agentConversationRepository.recordTurn({
      uid: req.user.uid,
      repositoryFullName: parsed.repositoryFullName,
      action: 'generate-tests',
      promptSummary: `Generate ${parsed.framework} tests for ${parsed.filePath}`,
      responseSummary: result.testCode,
      modelUsed: result.providerUsed,
    });

    return res.json({
      success: true,
      data: { ...result, conversationId: conv.documentId },
    });
  },

  async generatePrDescription(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const parsed = generatePrSchema.parse(req.body);
    const profile = await profileRepository.getByUid(req.user.uid);
    const result = await aiOrchestrator.generatePrDescription({
      ...parsed,
      profile,
    });

    const conv = await agentConversationRepository.recordTurn({
      uid: req.user.uid,
      repositoryFullName: parsed.repositoryFullName,
      issueNumber: parsed.issueNumber,
      action: 'generate-pr-description',
      promptSummary: `Draft PR description for ${parsed.repositoryFullName}`,
      responseSummary: result.body,
      modelUsed: result.providerUsed,
    });

    return res.json({
      success: true,
      data: { ...result, conversationId: conv.documentId },
    });
  },
};
