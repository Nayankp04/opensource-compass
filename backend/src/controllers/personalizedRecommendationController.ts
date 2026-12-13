import { Request, Response } from 'express';
import { z } from 'zod';
import { profileRepository } from '../repositories/profileRepository';
import { developerIntelligenceService } from '../services/intelligence/developerIntelligenceService';
import { issueDiscoveryService } from '../services/intelligence/issueDiscoveryService';
import { issueMatchingService } from '../services/intelligence/issueMatchingService';
import { repositoryRecommendationService } from '../services/intelligence/repositoryRecommendationService';

const matchBodySchema = z.object({
  owner: z.string().trim().min(1).optional(),
  repo: z.string().trim().min(1).optional(),
  issueNumber: z.number().int().positive().optional(),
  issue: z
    .object({
      id: z.number().optional(),
      repositoryFullName: z.string().optional(),
      repositoryLanguage: z.string().nullable().optional(),
      repositoryTopics: z.array(z.string()).optional(),
      number: z.number().int().positive().optional(),
      title: z.string().optional(),
      body: z.string().optional(),
      labels: z.array(z.string()).optional(),
      commentsCount: z.number().optional(),
    })
    .optional(),
  weights: z
    .object({
      skillCompatibility: z.number().min(0).max(1).optional(),
      complexitySuitability: z.number().min(0).max(1).optional(),
      interestMatch: z.number().min(0).max(1).optional(),
      activitySuitability: z.number().min(0).max(1).optional(),
      experienceCompatibility: z.number().min(0).max(1).optional(),
    })
    .optional(),
  includeGroqSuitability: z.boolean().optional(),
});

async function ensureDeveloperProfile(uid: string, githubUsername?: string) {
  let profile = await profileRepository.getByUid(uid);
  if (!profile && githubUsername) {
    profile = await developerIntelligenceService.analyzeDeveloperProfile({
      uid,
      username: githubUsername,
    });
  }
  return profile;
}

export const personalizedRecommendationController = {
  async getRepositories(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const profile = await ensureDeveloperProfile(req.user.uid, req.user.githubUsername);
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Developer profile has not been analyzed yet.',
      });
    }

    const query = typeof req.query.q === 'string' ? req.query.q : undefined;
    const language = typeof req.query.language === 'string' ? req.query.language : undefined;
    const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 8;

    const result = await repositoryRecommendationService.recommendForDeveloper({
      profile,
      query,
      language,
      limit: Number.isFinite(limit) ? limit : 8,
    });

    return res.json({
      success: true,
      data: {
        isDemoFallback: result.isDemoFallback,
        repositories: result.recommendations.map((r) => {
          const scorePct = Math.round(r.matchScore * 100);
          return {
            ...r.repository,
            matchScore: scorePct,
            matchingSkills: r.matchingSkills,
            recommendationDetails: {
              overallScore: scorePct,
              matchingSkills: r.matchingSkills,
              missingSkills: r.missingSkills,
              estimatedComplexity: r.estimatedDifficulty,
              readiness: r.readiness,
              supportingEvidence: r.matchingStrengths,
              explanation: r.explanation,
              disclaimer:
                r.cautions[0] ||
                'Heuristic and AI-assisted compatibility estimate based on public GitHub metadata.',
            },
            generatedBy: r.generatedBy,
            recommendedEntryPoint: r.recommendedEntryPoint,
          };
        }),
        personalizedRecommendations: result.recommendations,
        weightsUsed: result.weightsUsed,
      },
    });
  },

  async getIssues(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const profile = await ensureDeveloperProfile(req.user.uid, req.user.githubUsername);
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Developer profile has not been analyzed yet.',
      });
    }

    const repositoryFullName = typeof req.query.repo === 'string' ? req.query.repo : undefined;
    const language = typeof req.query.language === 'string' ? req.query.language : undefined;
    const query = typeof req.query.q === 'string' ? req.query.q : undefined;
    const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 10;

    const result = await issueDiscoveryService.discoverForDeveloper({
      profile,
      repositoryFullName,
      language,
      query,
      limit: Number.isFinite(limit) ? limit : 10,
    });

    return res.json({
      success: true,
      data: {
        isDemoFallback: result.isDemoFallback,
        issues: result.issues.map((item) => {
          const overallScore = Math.round(item.matchScore * 100);
          return {
            ...item.issue,
            matchScore: item.matchScore,
            estimatedDifficulty: item.estimatedDifficulty,
            matchingSkills: item.matchingSkills,
            missingSkills: item.missingSkills,
            readiness: item.readiness,
            explanation: item.explanation,
            labelCaution: item.labelCaution,
            match: {
              overallScore,
              components: item.breakdown,
              weights: result.weightsUsed,
              requiredSkills: item.requiredSkills,
              matchingSkills: item.matchingSkills,
              missingSkills: item.missingSkills,
              estimatedDifficulty: item.estimatedDifficulty,
              estimatedEffort: item.estimatedEffort,
              readiness: item.readiness,
              supportingEvidence: item.supportingEvidence,
              explanation: item.explanation,
              recommendation: item.recommendation,
              disclaimer:
                'Heuristic and AI-assisted compatibility estimate based on observed GitHub evidence; not a scientifically validated prediction.',
            },
          };
        }),
        discoveredIssues: result.issues,
        weightsUsed: result.weightsUsed,
      },
    });
  },

  async matchIssue(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const profile = await ensureDeveloperProfile(req.user.uid, req.user.githubUsername);
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Developer profile has not been analyzed yet.',
      });
    }

    const parsed = matchBodySchema.parse(req.body || {});
    let owner = parsed.owner;
    let repo = parsed.repo;
    const issueNumber = parsed.issueNumber ?? parsed.issue?.number ?? 1;

    if ((!owner || !repo) && parsed.issue?.repositoryFullName?.includes('/')) {
      const parts = parsed.issue.repositoryFullName.split('/');
      owner = parts[0];
      repo = parts[1];
    }

    if (!owner || !repo) {
      return res.status(400).json({
        success: false,
        message: 'Repository owner/repo or issue.repositoryFullName is required.',
      });
    }

    const result = await issueMatchingService.matchIssueForDeveloper({
      owner,
      repo,
      issueNumber,
      profile,
      weights: parsed.weights,
      includeGroqSuitability: parsed.includeGroqSuitability ?? true,
      inlineIssue: parsed.issue
        ? {
            id: parsed.issue.id,
            number: parsed.issue.number,
            title: parsed.issue.title,
            body: parsed.issue.body,
            labels: parsed.issue.labels,
            commentsCount: parsed.issue.commentsCount,
            repositoryFullName: `${owner}/${repo}`,
            repositoryLanguage: parsed.issue.repositoryLanguage ?? undefined,
            repositoryTopics: parsed.issue.repositoryTopics,
          }
        : undefined,
    });

    const normalizedOverall = Math.round(result.matchScore * 100);
    return res.json({
      success: true,
      data: {
        overallScore: normalizedOverall,
        matchScore: result.matchScore,
        skillCompatibilityScore: Math.round(result.breakdown.skillCompatibility * 100),
        complexitySuitabilityScore: Math.round(result.breakdown.complexitySuitability * 100),
        interestMatchScore: Math.round(result.breakdown.interestMatch * 100),
        activitySuitabilityScore: Math.round(result.breakdown.activitySuitability * 100),
        experienceCompatibilityScore: Math.round(result.breakdown.experienceCompatibility * 100),
        matchingSkills: result.matchingSkills,
        missingSkills: result.missingSkills,
        estimatedDifficulty: result.estimatedDifficulty,
        readiness: result.readiness,
        groqSuitability: result.groqSuitability,
        labelCaution: result.labelCaution,
        historicalEvidence: result.historicalEvidence,
        explanation:
          result.groqSuitability?.reasoning ||
          result.readiness.preparationSuggestions[0] ||
          result.readiness.status,
        disclaimer:
          'Heuristic and AI-assisted compatibility estimate based on observed GitHub evidence; not a scientifically validated prediction.',
        weightsUsed: result.weightsUsed,
      },
    });
  },

  async getExplanation(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'GitHub authentication required.' });
    }
    const profile = await ensureDeveloperProfile(req.user.uid, req.user.githubUsername);
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Developer profile has not been analyzed yet.',
      });
    }

    const owner = typeof req.query.owner === 'string' ? req.query.owner : undefined;
    const repo = typeof req.query.repo === 'string' ? req.query.repo : undefined;
    const issueNumber =
      typeof req.query.issueNumber === 'string' ? Number(req.query.issueNumber) : undefined;

    if (!owner || !repo) {
      return res.status(400).json({
        success: false,
        message: 'Query params owner and repo are required.',
      });
    }

    if (issueNumber && Number.isFinite(issueNumber)) {
      const matched = await issueMatchingService.matchIssueForDeveloper({
        owner,
        repo,
        issueNumber,
        profile,
        includeGroqSuitability: true,
      });
      return res.json({ success: true, data: matched });
    }

    const repoRecs = await repositoryRecommendationService.recommendForDeveloper({
      profile,
      query: `${owner}/${repo}`,
      limit: 5,
      enrichTopNWithGroq: 1,
    });
    const exact =
      repoRecs.recommendations.find(
        (r) => r.repository.fullName.toLowerCase() === `${owner}/${repo}`.toLowerCase(),
      ) || repoRecs.recommendations[0];

    return res.json({
      success: true,
      data: exact || { message: 'No matching repository explanation found.' },
    });
  },
};
