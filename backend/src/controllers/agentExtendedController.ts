import { Request, Response } from 'express';
import { z } from 'zod';
import { agentConversationRepository } from '../repositories/agentConversationRepository';
import { profileRepository } from '../repositories/profileRepository';
import { aiOrchestrator } from '../services/ai/AIOrchestrator';
import { issueService } from '../services/github/issueService';
import {
  parseGitHubRepoInput,
  repoIntelligenceAnalyzer,
} from '../services/github/repoIntelligenceAnalyzer';
import { recommendationEngine } from '../services/intelligence/recommendationEngine';
import { makeRepositoryId, repositoryIndexer } from '../services/rag/repositoryIndexer';
import { vectorStoreProvider } from '../services/rag/vectorStoreProvider';
import { ApiError } from '../utils/ApiError';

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

const solveIssueModeSchema = z.object({
  issueUrl: z.string().optional().default(''),
  owner: z.string().trim().optional(),
  repo: z.string().trim().optional(),
  issueNumber: z.coerce.number().int().positive().optional(),
  description: z.string().optional().default(''),
});

const understandRepoModeSchema = z.object({
  url: z.string().trim().min(1, 'Please paste a valid GitHub repository URL.'),
});

function parseIssueUrlStrict(url: string): { owner: string; repo: string; issueNumber: number } | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.toLowerCase().includes('github.com/')) {
    const normalized = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;
    let parsed: URL;
    try {
      parsed = new URL(normalized);
    } catch {
      throw ApiError.badRequest('Invalid GitHub issue URL. Expected https://github.com/owner/repo/issues/123');
    }
    if (!/^(www\.)?github\.com$/i.test(parsed.hostname)) {
      throw ApiError.badRequest('Only public GitHub issue URLs (github.com/owner/repo/issues/123) are supported.');
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    const num = Number(parts[3]);
    if (parts.length < 4 || parts[2] !== 'issues' || !Number.isInteger(num) || num <= 0) {
      throw ApiError.badRequest('GitHub issue URL must match https://github.com/owner/repo/issues/<number>.');
    }
    return { owner: parts[0], repo: parts[1], issueNumber: num };
  }
  const shortMatch = trimmed.match(/^([a-zA-Z0-9._-]+)\/([a-zA-Z0-9._-]+)#(\d+)$/);
  if (shortMatch) {
    return { owner: shortMatch[1], repo: shortMatch[2], issueNumber: Number(shortMatch[3]) };
  }
  return null;
}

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

  async solveIssueMode(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const parsed = solveIssueModeSchema.parse(req.body || {});
    const profile = await profileRepository.getByUid(req.user.uid);
    const parsedUrl = parsed.issueUrl ? parseIssueUrlStrict(parsed.issueUrl) : null;
    const owner = parsedUrl?.owner || parsed.owner;
    const repo = parsedUrl?.repo || parsed.repo;
    const issueNumber = parsedUrl?.issueNumber || parsed.issueNumber;

    if (owner && repo && issueNumber) {
      const fullName = `${owner}/${repo}`;
      const repoId = makeRepositoryId(owner, repo);
      if (vectorStoreProvider.getChunks(repoId).length === 0) {
        await repositoryIndexer
          .indexRepository({
            owner,
            repo,
            maxFiles: 14,
            focusKeywords: parsed.description.split(/[^a-zA-Z0-9]+/).filter((w) => w.length >= 4).slice(0, 5),
          })
          .catch(() => {});
      }

      const [analyzed, testingGuide] = await Promise.all([
        aiOrchestrator.analyzeIssue({
          owner,
          repo,
          issueNumber,
          body: parsed.description || undefined,
          profile,
        }),
        repoIntelligenceAnalyzer.extractTestingGuide(fullName).catch(() => null),
      ]);

      const targetFile = analyzed.guide.relevantSourceFiles[0]?.path;
      const solution = await aiOrchestrator
        .suggestSolution({
          repositoryFullName: fullName,
          issueTitle: analyzed.issue.title,
          issueBody: analyzed.issue.body,
          filePath: targetFile,
          profile,
        })
        .catch(() => null);

      const prDraft = await aiOrchestrator
        .generatePrDescription({
          repositoryFullName: fullName,
          issueNumber,
          issueTitle: analyzed.issue.title,
          changesSummary:
            analyzed.guide.implementationStrategy.slice(0, 3).join('; ') ||
            analyzed.guide.suggestedCodeChanges ||
            analyzed.guide.problemExplanation,
          testingNotes:
            testingGuide?.verifiedCommands.map((c) => c.command).join(', ') ||
            analyzed.guide.testingStrategy.join('; '),
          profile,
        })
        .catch(() => null);

      const conv = await agentConversationRepository.recordTurn({
        uid: req.user.uid,
        repositoryFullName: fullName,
        issueNumber,
        action: 'solve-issue',
        promptSummary: `Mode A Solve Issue #${issueNumber} in ${fullName}`,
        responseSummary: analyzed.guide.issueOverview,
        modelUsed: analyzed.guide.providerUsed,
      });

      return res.json({
        success: true,
        data: {
          mode: 'solve-issue',
          hasRepositoryContext: true,
          conversationId: conv.documentId,
          repositoryFullName: fullName,
          issue: analyzed.issue,
          readiness: analyzed.readiness,
          retrievalMode: analyzed.retrievalMode,
          sections: {
            issueUnderstanding: {
              whatIsTheIssue: analyzed.guide.issueOverview,
              whyItOccurs: analyzed.guide.whyThisIssueExists || analyzed.guide.problemExplanation,
              expectedBehavior:
                analyzed.guide.suggestedCodeChanges ||
                'Resolve the root cause cleanly while passing existing and new regression tests.',
            },
            requiredKnowledge: analyzed.guide.requiredTechnicalSkills,
            filesToInvestigate: analyzed.guide.relevantSourceFiles.map((f) => ({
              path: f.path,
              purpose: f.reason,
              sourceUrl: f.sourceUrl,
            })),
            implementationPlan: analyzed.guide.implementationStrategy,
            codeGuidance: {
              approach: solution?.explanation || analyzed.guide.suggestedCodeChanges,
              suggestedSnippet: solution?.suggestedCode || '',
              belongsIn: solution?.targetFile || targetFile || 'See Files to Investigate above',
              disclaimer:
                'Guidance only — OpenSource Compass never auto-commits or claims unexecuted repository edits.',
            },
            testingInstructions: {
              verifiedCommands: testingGuide?.verifiedCommands || [],
              guidance: analyzed.guide.testingStrategy.join(' '),
              edgeCases: analyzed.guide.potentialChallenges,
            },
            pullRequestPreparation: {
              title: prDraft?.title || `fix: resolve #${issueNumber} (${analyzed.issue.title.slice(0, 60)})`,
              description: prDraft?.body || '',
              checklist:
                prDraft?.checklist ||
                analyzed.guide.nextSteps ||
                ['Run verified tests locally', 'Verify git diff is scoped cleanly'],
            },
          },
        },
      });
    }

    const rawDesc = (parsed.description || parsed.issueUrl).trim();
    if (!rawDesc) {
      throw ApiError.badRequest(
        'Paste a GitHub issue URL (https://github.com/owner/repo/issues/123) or an issue description.'
      );
    }

    const fallbackChat = await aiOrchestrator.chat({
      question: [
        'Explain this issue in beginner-friendly structured sections:',
        'A. Issue Understanding (what, why, expected behavior)',
        'B. Required Knowledge',
        'C. Files/Modules typically involved (note explicitly that no live repository tree was provided)',
        'D. Step-by-Step Implementation Plan',
        'E. Code Guidance & Safe Concepts',
        'F. Testing Instructions & Edge Cases',
        'G. Pull Request Preparation checklist',
        `Issue Description:\n${rawDesc}`,
      ].join('\n'),
      profile,
    });

    return res.json({
      success: true,
      data: {
        mode: 'solve-issue',
        hasRepositoryContext: false,
        freeformExplanation: fallbackChat.answer,
        providerUsed: fallbackChat.providerUsed,
      },
    });
  },

  async understandRepositoryMode(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const parsed = understandRepoModeSchema.parse(req.body || {});
    const { owner, repo } = parseGitHubRepoInput(parsed.url);
    const fullName = `${owner}/${repo}`;
    const repoId = makeRepositoryId(owner, repo);
    const profile = await profileRepository.getByUid(req.user.uid);

    if (vectorStoreProvider.getChunks(repoId).length === 0) {
      await repositoryIndexer.indexRepository({ owner, repo, maxFiles: 16 }).catch(() => {});
    }

    const [analysis, quality, openIssues] = await Promise.all([
      aiOrchestrator.analyzeRepository({ owner, repo, profile }),
      repoIntelligenceAnalyzer.analyzeRepositoryQuality(parsed.url),
      issueService.getRepositoryIssues(owner, repo, { state: 'open', perPage: 8 }).catch(() => []),
    ]);

    const scoredIssues = openIssues
      .map((iss) => ({
        ...iss,
        repositoryLanguage: quality.repository.language,
        repositoryTopics: quality.repository.topics,
        match: recommendationEngine.scoreIssue(
          { ...iss, repositoryLanguage: quality.repository.language, repositoryTopics: quality.repository.topics },
          profile
        ),
      }))
      .sort((a, b) => (b.match?.overallScore || 0) - (a.match?.overallScore || 0));

    const suggestions = [
      ...scoredIssues.slice(0, 3).map((iss) => ({
        title: `Solve open issue #${iss.number}: ${iss.title}`,
        difficulty: iss.match?.estimatedDifficulty || 'intermediate',
        requiredKnowledge: iss.match?.requiredSkills || [],
        origin: 'Verified Open Issue' as const,
        reason: iss.match?.explanation || 'Live open issue fetched from GitHub.',
        issueUrl: iss.htmlUrl,
        issueNumber: iss.number,
      })),
      ...quality.estimatedAssessments.contributionOpportunities.map((opp) => ({
        title: opp.title,
        difficulty: opp.difficulty,
        requiredKnowledge: quality.observedFacts.topDependencies.slice(0, 4),
        origin: 'AI / Heuristic Suggestion (Observed Gap)' as const,
        reason: opp.reason,
      })),
    ];

    const conv = await agentConversationRepository.recordTurn({
      uid: req.user.uid,
      repositoryFullName: fullName,
      action: 'understand-repository',
      promptSummary: `Mode B Understand Repository ${fullName}`,
      responseSummary: analysis.architectureSummary,
      modelUsed: analysis.model,
    });

    return res.json({
      success: true,
      data: {
        mode: 'understand-repository',
        conversationId: conv.documentId,
        repository: quality.repository,
        verifiedFacts: {
          overview: quality.repository.description || analysis.architectureSummary,
          mainLanguage: quality.repository.language,
          topics: quality.repository.topics,
          topLevelFolders: quality.observedFacts.topLevelFolders,
          importantFiles: analysis.keyModules,
          dependencies: quality.observedFacts.topDependencies,
          manifestDetected: quality.observedFacts.manifestDetected,
          scripts: quality.observedFacts.detectedScripts,
          openIssuesCount: scoredIssues.length,
          openIssues: scoredIssues.slice(0, 6),
        },
        aiArchitectureAnalysis: {
          architectureSummary: analysis.architectureSummary,
          setupPrerequisites: analysis.setupPrerequisites,
          testingWorkflow: analysis.testingWorkflow,
          contributionReadinessNotes: analysis.contributionReadinessNotes,
          providerUsed: analysis.providerUsed,
          model: analysis.model,
        },
        contributionSuggestions: suggestions,
      },
    });
  },
};
