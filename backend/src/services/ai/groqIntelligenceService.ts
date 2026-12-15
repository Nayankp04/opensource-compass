import { z } from 'zod';
import { ensureGroqKeyLoaded, env } from '../../config/env';
import {
  AIContributionGuide,
  CodeChunk,
  ContributionEvidenceSummary,
  DifficultyLevel,
  GitHubIssueSummary,
  GitHubRepositorySummary,
  GroqUsageMetrics,
  ProjectExperienceItem,
} from '../../types/models';
import { ApiError } from '../../utils/ApiError';
import { logger } from '../../utils/logger';
import { aiRouter } from './aiRouter';
import { AITaskType } from './modelConfig';
import { getProviderQueueStats } from './providers/baseProvider';
import {
  AIProvider,
  DebugCodeInput,
  GeneratePrInput,
  GenerateTestsInput,
  IssueAnalysisInput,
  SuggestSolutionInput,
} from './AIProvider';

const MODEL_PRICING_PER_MILLION: Record<string, { input: number; output: number }> = {
  'openai/gpt-oss-20b': { input: 0.075, output: 0.3 },
  'openai/gpt-oss-120b': { input: 0.15, output: 0.6 },
  'llama-3.3-70b-versatile': { input: 0.59, output: 0.79 },
  'llama-3.1-8b-instant': { input: 0.05, output: 0.08 },
};

const DEFAULT_MODEL_PRICING = { input: 0.075, output: 0.3 };

const groqDeveloperAssessmentSchema = z.object({
  developerLevel: z.enum(['beginner', 'intermediate', 'advanced']),
  primaryLanguages: z.array(z.string()).default([]),
  secondaryLanguages: z.array(z.string()).default([]),
  technologies: z.array(z.string()).default([]),
  confirmedSkills: z.array(z.string()).default([]),
  probableSkills: z.array(z.string()).default([]),
  skillGaps: z.array(z.string()).default([]),
  recommendedDifficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  analysisConfidence: z.number().min(0).max(1),
  aiSummary: z.string().min(1),
});

const groqRepoExplanationSchema = z.object({
  explanation: z.string().min(1),
  matchingStrengths: z.array(z.string()).default([]),
  cautions: z.array(z.string()).default([]),
  recommendedEntryPoint: z.string().default('Review README and recent closed PRs'),
});

const groqIssueSuitabilitySchema = z.object({
  suitabilityLevel: z.enum(['high', 'moderate', 'stretch', 'not-recommended']),
  estimatedDifficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  trustGoodFirstIssueLabel: z.boolean().optional(),
  reasoning: z.string().min(1),
  preparationSteps: z.array(z.string()).default([]),
  requiredSkills: z.array(z.string()).default([]),
});

export interface GroqChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GroqDeveloperProfileInput {
  username: string;
  bio?: string | null;
  publicReposCount: number;
  followers: number;
  repositories: ProjectExperienceItem[];
  contributionEvidence: ContributionEvidenceSummary;
  selfReportedSkills: string[];
  preferredLanguages: string[];
  unavailableData: string[];
}

export interface GroqDeveloperAssessment {
  developerLevel: DifficultyLevel;
  primaryLanguages: string[];
  secondaryLanguages: string[];
  technologies: string[];
  confirmedSkills: string[];
  probableSkills: string[];
  skillGaps: string[];
  recommendedDifficulty: DifficultyLevel;
  analysisConfidence: number;
  aiSummary: string;
}

export interface GroqRepoExplanation {
  explanation: string;
  matchingStrengths: string[];
  cautions: string[];
  recommendedEntryPoint: string;
}

export interface GroqIssueSuitability {
  suitabilityLevel: 'high' | 'moderate' | 'stretch' | 'not-recommended';
  estimatedDifficulty: DifficultyLevel;
  trustGoodFirstIssueLabel?: boolean;
  reasoning: string;
  preparationSteps: string[];
  requiredSkills: string[];
}

export function sanitizeUntrustedGitHubData(
  label: string,
  content: string | undefined | null,
  maxChars = 4000,
): string {
  const cleanLabel = label.replace(/[^a-zA-Z0-9_.-]/g, '_');
  const raw = (content || '').toString();
  const neutralized = raw
    .replace(/<\/?untrusted_github_data[^>]*>/gi, '[redacted-tag]')
    .replace(/\u0000/g, '')
    .slice(0, maxChars);

  return `<untrusted_github_data label="${cleanLabel}">\n${neutralized}\n</untrusted_github_data>`;
}

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();

  // 1. Parse raw JSON first so inner markdown code fences inside string fields do not confuse extraction
  try {
    return JSON.parse(trimmed);
  } catch {
    // 2. Strip outer ```json ... ``` wrapper only when the message itself starts with a fence
    let candidate = trimmed;
    if (trimmed.startsWith('```')) {
      candidate = trimmed.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/, '').trim();
      try {
        return JSON.parse(candidate);
      } catch {
        // Fall through to outermost brace slice
      }
    }

    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1));
      } catch {
        throw new ApiError(502, 'GroqCloud returned malformed JSON output.', 'GROQ_INVALID_RESPONSE');
      }
    }
    throw new ApiError(502, 'GroqCloud response did not contain valid JSON.', 'GROQ_INVALID_RESPONSE');
  }
}

export class GroqIntelligenceService implements AIProvider {
  readonly name = 'groq';
  readonly isDemo = false;
  private lastProviderLabel = `groq (${env.GROQ_MODEL || 'openai/gpt-oss-20b'})`;
  private lastProviderId = 'groq';
  private lastModelName = env.GROQ_MODEL || 'openai/gpt-oss-20b';

  getQueueStats() {
    return getProviderQueueStats();
  }

  private usage: GroqUsageMetrics = {
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    estimatedCostUsd: 0,
    lastModelUsed: env.GROQ_MODEL || 'openai/gpt-oss-20b',
    lastUpdatedAt: new Date().toISOString(),
  };

  isConfigured(): boolean {
    return aiRouter.isAnyProviderConfigured() || Boolean(ensureGroqKeyLoaded());
  }

  resetRateLimitCooldown(): void {
    aiRouter.resetCooldown();
  }

  getUsageMetrics(): GroqUsageMetrics {
    return { ...this.usage };
  }

  getLastRoutedProvider(): { label: string; providerId: string; model: string } {
    return {
      label: this.lastProviderLabel,
      providerId: this.lastProviderId,
      model: this.lastModelName,
    };
  }

  private recordUsage(model: string, promptTokens: number, completionTokens: number, providerId: string): void {
    const isZeroCostFreeTier = providerId === 'openrouter' || providerId === 'gemini' || providerId === 'custom_free';
    const pricing = isZeroCostFreeTier
      ? { input: 0, output: 0 }
      : MODEL_PRICING_PER_MILLION[model] || DEFAULT_MODEL_PRICING;
    const cost =
      (promptTokens / 1_000_000) * pricing.input +
      (completionTokens / 1_000_000) * pricing.output;

    this.usage.successfulRequests += 1;
    this.usage.promptTokens += promptTokens;
    this.usage.completionTokens += completionTokens;
    this.usage.totalTokens += promptTokens + completionTokens;
    this.usage.estimatedCostUsd = Number((this.usage.estimatedCostUsd + cost).toFixed(6));
    this.usage.lastModelUsed = model;
    this.usage.lastUpdatedAt = new Date().toISOString();
  }

  async chat(
    messages: GroqChatMessage[],
    options: { model?: string; temperature?: number; maxTokens?: number; jsonMode?: boolean; taskType?: AITaskType } = {},
  ): Promise<string> {
    this.usage.totalRequests += 1;
    try {
      const routed = await aiRouter.routeChat(messages, options);
      this.lastProviderId = routed.providerId;
      this.lastModelName = routed.model;
      this.lastProviderLabel = `${routed.providerId} (${routed.model})`;
      this.recordUsage(routed.model, routed.promptTokens, routed.completionTokens, routed.providerId);
      return routed.content;
    } catch (err) {
      this.usage.failedRequests += 1;
      this.usage.lastUpdatedAt = new Date().toISOString();
      throw err;
    }
  }

  async generateText(prompt: string, systemPrompt?: string, taskType: AITaskType = 'general'): Promise<string> {
    const messages: GroqChatMessage[] = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });
    return this.chat(messages, { temperature: 0.25, maxTokens: 4096, taskType });
  }

  async generateStructured<T>(
    prompt: string,
    schema: z.ZodType<T>,
    systemPrompt: string,
    maxTokens = 6144,
    taskType: AITaskType = 'general',
  ): Promise<T> {
    const raw = await this.chat(
      [
        {
          role: 'system',
          content: `${systemPrompt}\nReturn strictly valid JSON only with no extra prose outside JSON.`,
        },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.15, maxTokens, jsonMode: true, taskType },
    );

    const parsedJson = extractJsonObject(raw);
    const validated = schema.safeParse(parsedJson);
    if (!validated.success) {
      logger.error('Structured JSON schema validation failed', {
        provider: this.lastProviderId,
        model: this.lastModelName,
        issues: validated.error.issues.slice(0, 4),
      });
      throw new ApiError(
        502,
        `AI provider (${this.lastProviderLabel}) returned JSON that did not match the expected structure.`,
        'GROQ_SCHEMA_MISMATCH',
      );
    }
    return validated.data;
  }

  async analyzeDeveloperProfileWithGroq(
    input: GroqDeveloperProfileInput,
  ): Promise<GroqDeveloperAssessment> {
    const repoBlock = input.repositories
      .slice(0, 18)
      .map(
        (repo) =>
          `- ${repo.repositoryName} | lang: ${repo.language || 'unknown'} | type: ${repo.projectType} | complexity: ${repo.complexity} | stars: ${repo.stars} | recentCommits: ${repo.recentCommitCount}\n  summary: ${sanitizeUntrustedGitHubData(`repo_${repo.repositoryName}_desc`, repo.summary, 300)}`,
      )
      .join('\n');

    const prompt = [
      `Analyze the GitHub developer "${input.username}" conservatively and honestly.`,
      `Public repo count: ${input.publicReposCount}, Followers: ${input.followers}`,
      `Unavailable data points (do NOT fabricate these): ${input.unavailableData.join('; ') || 'none'}`,
      sanitizeUntrustedGitHubData('bio', input.bio, 400),
      `Self-reported skills: ${input.selfReportedSkills.join(', ') || 'none'}`,
      `Preferred languages: ${input.preferredLanguages.join(', ') || 'none'}`,
      `Contribution evidence: PRs created=${input.contributionEvidence.pullRequestsCreated}, PRs merged=${input.contributionEvidence.pullRequestsMerged}, commits=${input.contributionEvidence.commitsAnalyzed}, reviews=${input.contributionEvidence.codeReviews}, external oss repos=${input.contributionEvidence.externalReposContributed.length}`,
      `Analyzed repositories:\n${repoBlock || 'No public repositories found.'}`,
      '',
      'Return JSON matching:',
      '{',
      '  "developerLevel": "beginner" | "intermediate" | "advanced",',
      '  "primaryLanguages": string[],',
      '  "secondaryLanguages": string[],',
      '  "technologies": string[],',
      '  "confirmedSkills": string[],',
      '  "probableSkills": string[],',
      '  "skillGaps": string[],',
      '  "recommendedDifficulty": "beginner" | "intermediate" | "advanced",',
      '  "analysisConfidence": number,',
      '  "aiSummary": string',
      '}',
    ].join('\n');

    const res = await this.generateStructured(
      prompt,
      groqDeveloperAssessmentSchema,
      'You are OpenSource Compass, a rigorous GitHub engineering mentor. Never inflate experience from repo counts alone and never invent unavailable private repo data.',
      6144,
      'developer_profile',
    );

    return {
      developerLevel: res.developerLevel,
      primaryLanguages: res.primaryLanguages ?? [],
      secondaryLanguages: res.secondaryLanguages ?? [],
      technologies: res.technologies ?? [],
      confirmedSkills: res.confirmedSkills ?? [],
      probableSkills: res.probableSkills ?? [],
      skillGaps: res.skillGaps ?? [],
      recommendedDifficulty: res.recommendedDifficulty,
      analysisConfidence: res.analysisConfidence,
      aiSummary: res.aiSummary,
    };
  }

  async generateRepositoryRecommendationExplanation(input: {
    repository: GitHubRepositorySummary;
    developerLevel: DifficultyLevel;
    confirmedSkills: string[];
    matchScore: number;
    scoreBreakdown: Record<string, number>;
  }): Promise<GroqRepoExplanation> {
    const prompt = [
      `Developer level: ${input.developerLevel}`,
      `Confirmed skills: ${input.confirmedSkills.join(', ') || 'none detected'}`,
      `Repository: ${input.repository.fullName} (${input.repository.language}, stars=${input.repository.stargazersCount}, openIssues=${input.repository.openIssuesCount})`,
      sanitizeUntrustedGitHubData('repo_description', input.repository.description, 600),
      `Topics: ${input.repository.topics.join(', ') || 'none'}`,
      `Deterministic match score: ${Math.round(input.matchScore * 100)}% (${JSON.stringify(input.scoreBreakdown)})`,
      '',
      'Return JSON: { "explanation": string, "matchingStrengths": string[], "cautions": string[], "recommendedEntryPoint": string }',
    ].join('\n');

    const res = await this.generateStructured(
      prompt,
      groqRepoExplanationSchema,
      'Explain clearly why this repository fits or stretches the developer based strictly on the provided evidence. Do NOT invent specific source file paths in recommendedEntryPoint if none were provided; refer to README or general issue labels instead.',
      6144,
      'repo_recommendation',
    );

    return {
      explanation: res.explanation,
      matchingStrengths: res.matchingStrengths ?? [],
      cautions: res.cautions ?? [],
      recommendedEntryPoint: res.recommendedEntryPoint ?? 'Review README and recent PRs',
    };
  }

  async estimateIssueSuitabilityWithGroq(input: {
    issue: GitHubIssueSummary;
    developerLevel: DifficultyLevel;
    confirmedSkills: string[];
    repositoryReadme?: string;
  }): Promise<GroqIssueSuitability> {
    const prompt = [
      `Developer level: ${input.developerLevel}`,
      `Confirmed developer skills: ${input.confirmedSkills.join(', ') || 'none confirmed'}`,
      `Issue: ${input.issue.repositoryFullName}#${input.issue.number}`,
      `Labels: ${input.issue.labels.join(', ') || 'none'}`,
      sanitizeUntrustedGitHubData('issue_title', input.issue.title, 300),
      sanitizeUntrustedGitHubData('issue_body', input.issue.body, 2500),
      sanitizeUntrustedGitHubData('repo_readme', input.repositoryReadme, 1200),
      '',
      'Critically evaluate real issue complexity—do NOT blindly trust "good first issue" labels if the scope requires deeper architecture/testing knowledge.',
      'Return JSON: { "suitabilityLevel": "high"|"moderate"|"stretch"|"not-recommended", "estimatedDifficulty": "beginner"|"intermediate"|"advanced", "trustGoodFirstIssueLabel": boolean, "reasoning": string, "preparationSteps": string[], "requiredSkills": string[] }',
    ].join('\n');

    const res = await this.generateStructured(
      prompt,
      groqIssueSuitabilitySchema,
      'Evaluate GitHub issue suitability objectively for the developer profile.',
      6144,
      'issue_suitability',
    );

    return {
      suitabilityLevel: res.suitabilityLevel,
      estimatedDifficulty: res.estimatedDifficulty,
      trustGoodFirstIssueLabel: res.trustGoodFirstIssueLabel,
      reasoning: res.reasoning,
      preparationSteps: res.preparationSteps ?? [],
      requiredSkills: res.requiredSkills ?? [],
    };
  }

  async explainIssue(input: IssueAnalysisInput): Promise<AIContributionGuide> {
    const chunkContext = input.retrievedChunks
      .map(
        (c, i) =>
          `[${i + 1}] ${c.filePath}:${c.startLine}-${c.endLine}\n${sanitizeUntrustedGitHubData(`chunk_${i}`, c.content, 1200)}`,
      )
      .join('\n\n');

    const prompt = [
      `Target developer level: ${input.developerLevel || 'intermediate'}`,
      `Developer confirmed skills: ${(input.developerSkills || []).join(', ') || 'not specified'}`,
      `Issue: ${input.issue.repositoryFullName}#${input.issue.number}`,
      `Labels: ${input.issue.labels.join(', ') || 'none'}`,
      `Required skills detected: ${input.requiredSkills.join(', ') || 'none'}`,
      `Estimated difficulty: ${input.estimatedDifficulty}`,
      `Related merged PR files: ${(input.relatedMergedPrFiles || []).join(', ') || 'none available'}`,
      sanitizeUntrustedGitHubData('issue_title', input.issue.title, 300),
      sanitizeUntrustedGitHubData('issue_body', input.issue.body, 2500),
      sanitizeUntrustedGitHubData('repo_readme', input.repositoryReadme, 1500),
      `Retrieved code chunks:\n${chunkContext || 'No indexed chunks available yet.'}`,
      '',
      'Return strictly JSON matching AIContributionGuide:',
      '{',
      '  "issueOverview": string,',
      '  "problemExplanation": string,',
      '  "whyThisIssueExists": string,',
      '  "requiredTechnicalSkills": string[],',
      '  "repositoryArchitecture": string,',
      '  "relevantSourceFiles": [{ "path": string, "reason": string }],',
      '  "importantFunctions": [{ "name": string, "filePath": string, "purpose": string }],',
      '  "implementationStrategy": string[],',
      '  "suggestedCodeChanges": string,',
      '  "testingStrategy": string[],',
      '  "potentialChallenges": string[],',
      '  "nextSteps": string[]',
      '}',
    ].join('\n');

    const guideSchema = z.object({
      issueOverview: z.string(),
      problemExplanation: z.string(),
      whyThisIssueExists: z.string(),
      requiredTechnicalSkills: z.array(z.string()).default([]),
      repositoryArchitecture: z.string(),
      relevantSourceFiles: z
        .array(z.object({ path: z.string(), reason: z.string(), sourceUrl: z.string().optional() }))
        .default([]),
      importantFunctions: z
        .array(z.object({ name: z.string(), filePath: z.string(), purpose: z.string() }))
        .default([]),
      implementationStrategy: z.array(z.string()).default([]),
      suggestedCodeChanges: z.string(),
      testingStrategy: z.array(z.string()).default([]),
      potentialChallenges: z.array(z.string()).default([]),
      nextSteps: z.array(z.string()).default([]),
    });

    const result = await this.generateStructured(
      prompt,
      guideSchema,
      `You are OpenSource Compass, a personal open-source AI mentor. Tailor your depth and terminology for a ${input.developerLevel || 'intermediate'} developer, citing only files and evidence actually present in the context.`,
      6144,
      'contribution_guidance',
    );

    return {
      issueOverview: result.issueOverview,
      problemExplanation: result.problemExplanation,
      whyThisIssueExists: result.whyThisIssueExists,
      requiredTechnicalSkills: result.requiredTechnicalSkills ?? [],
      repositoryArchitecture: result.repositoryArchitecture,
      relevantSourceFiles: result.relevantSourceFiles ?? [],
      importantFunctions: result.importantFunctions ?? [],
      implementationStrategy: result.implementationStrategy ?? [],
      suggestedCodeChanges: result.suggestedCodeChanges,
      testingStrategy: result.testingStrategy ?? [],
      potentialChallenges: result.potentialChallenges ?? [],
      nextSteps: result.nextSteps ?? [],
      providerUsed: this.lastProviderLabel,
      isDemoResponse: false,
      retrievedChunksCount: input.retrievedChunks.length,
    };
  }

  async analyzeRepository(input: {
    repository: GitHubRepositorySummary;
    readme?: string;
    retrievedChunks: CodeChunk[];
    developerLevel?: DifficultyLevel;
    confirmedSkills?: string[];
  }): Promise<{
    architectureSummary: string;
    setupPrerequisites: string[];
    keyModules: string[];
    testingWorkflow: string;
    contributionReadinessNotes: string;
    providerUsed: string;
    model: string;
  }> {
    const schema = z.object({
      architectureSummary: z.string(),
      setupPrerequisites: z.array(z.string()).default([]),
      keyModules: z.array(z.string()).default([]),
      testingWorkflow: z.string(),
      contributionReadinessNotes: z.string(),
    });
    const chunkBlock = input.retrievedChunks
      .map(
        (c, i) =>
          `[${i + 1}] ${c.filePath}:${c.startLine}-${c.endLine}\n${sanitizeUntrustedGitHubData(`repo_chunk_${i}`, c.content, 1000)}`,
      )
      .join('\n\n');

    const result = await this.generateStructured(
      [
        `Developer level: ${input.developerLevel || 'intermediate'}`,
        `Confirmed skills: ${(input.confirmedSkills || []).join(', ') || 'not yet analyzed'}`,
        `Repository: ${input.repository.fullName} (${input.repository.language}, stars=${input.repository.stargazersCount})`,
        sanitizeUntrustedGitHubData('repo_readme', input.readme, 2200),
        `Retrieved chunks:\n${chunkBlock || 'No chunks indexed yet.'}`,
        'Return JSON: { "architectureSummary": string, "setupPrerequisites": string[], "keyModules": string[], "testingWorkflow": string, "contributionReadinessNotes": string }',
      ].join('\n'),
      schema,
      'You are OpenSource Compass. Summarize how a contributor navigates, runs tests, and lands a clean first PR in this repository.',
      6144,
      'contribution_guidance',
    );

    return {
      architectureSummary: result.architectureSummary,
      setupPrerequisites: result.setupPrerequisites ?? [],
      keyModules: result.keyModules ?? [],
      testingWorkflow: result.testingWorkflow,
      contributionReadinessNotes: result.contributionReadinessNotes,
      providerUsed: this.lastProviderId,
      model: this.lastModelName,
    };
  }

  async analyzeSkills(
    evidenceText: string,
  ): Promise<{ summary: string; recommendedFocus: string[] }> {
    const schema = z.object({
      summary: z.string(),
      recommendedFocus: z.array(z.string()).default([]),
    });
    const res = await this.generateStructured(
      `Analyze the following developer evidence and recommend concrete next open-source focus areas:\n${sanitizeUntrustedGitHubData('skill_evidence', evidenceText, 3500)}`,
      schema,
      'You are an experienced engineering mentor. Base every claim on concrete repository evidence.',
    );
    return {
      summary: res.summary,
      recommendedFocus: res.recommendedFocus ?? [],
    };
  }

  async suggestImplementation(input: SuggestSolutionInput): Promise<{
    explanation: string;
    steps: string[];
    suggestedCode: string;
    targetFile?: string;
    isDemoResponse: boolean;
    providerUsed: string;
  }> {
    const schema = z.object({
      explanation: z.string(),
      steps: z.array(z.string()).default([]),
      suggestedCode: z.string(),
      targetFile: z.string().optional(),
    });
    const chunks = input.retrievedChunks
      .map(
        (c: CodeChunk, i: number) =>
          `${c.filePath}:${c.startLine}-${c.endLine}\n${sanitizeUntrustedGitHubData(`impl_chunk_${i}`, c.content, 1000)}`,
      )
      .join('\n\n');

    const parsed = await this.generateStructured(
      [
        `Developer level: ${input.developerLevel || 'intermediate'}`,
        `Repository: ${input.repositoryFullName}`,
        `Issue: ${sanitizeUntrustedGitHubData('issue_title', input.issueTitle, 300)}`,
        sanitizeUntrustedGitHubData('issue_body', input.issueBody, 2000),
        input.filePath ? `Target file: ${input.filePath}` : '',
        input.existingCode
          ? sanitizeUntrustedGitHubData('existing_code', input.existingCode, 2000)
          : '',
        input.instructions
          ? sanitizeUntrustedGitHubData('user_instructions', input.instructions, 800)
          : '',
        `Relevant repository code:\n${chunks || 'No chunks provided.'}`,
        'Return JSON: { "explanation": string, "steps": string[], "suggestedCode": string, "targetFile": string }',
      ]
        .filter(Boolean)
        .join('\n'),
      schema,
      'Propose a minimal, idiomatic implementation grounded in the retrieved repository files.',
    );

    return {
      explanation: parsed.explanation,
      steps: parsed.steps ?? [],
      suggestedCode: parsed.suggestedCode,
      targetFile: parsed.targetFile,
      isDemoResponse: false,
      providerUsed: this.lastProviderLabel,
    };
  }

  async debugCode(input: DebugCodeInput): Promise<{
    rootCause: string;
    fixSteps: string[];
    suggestedPatch: string;
    isDemoResponse: boolean;
    providerUsed: string;
  }> {
    const schema = z.object({
      rootCause: z.string(),
      fixSteps: z.array(z.string()).default([]),
      suggestedPatch: z.string(),
    });
    const chunks = (input.retrievedChunks || [])
      .map(
        (c, i) =>
          `${c.filePath}:${c.startLine}-${c.endLine}\n${sanitizeUntrustedGitHubData(`dbg_chunk_${i}`, c.content, 800)}`,
      )
      .join('\n\n');

    const parsed = await this.generateStructured(
      [
        `Developer level: ${input.developerLevel || 'intermediate'}`,
        input.repositoryFullName ? `Repository: ${input.repositoryFullName}` : '',
        `Error output:\n${sanitizeUntrustedGitHubData('error_message', input.errorMessage, 1500)}`,
        input.code ? `Code snippet:\n${sanitizeUntrustedGitHubData('code_snippet', input.code, 3000)}` : '',
        input.context ? `Context: ${sanitizeUntrustedGitHubData('debug_context', input.context, 800)}` : '',
        chunks ? `Retrieved repo context:\n${chunks}` : '',
        'Return JSON: { "rootCause": string, "fixSteps": string[], "suggestedPatch": string }',
      ]
        .filter(Boolean)
        .join('\n'),
      schema,
      'Diagnose the exact root cause and propose a clean fix without breaking adjacent behavior.',
    );

    return {
      rootCause: parsed.rootCause,
      fixSteps: parsed.fixSteps ?? [],
      suggestedPatch: parsed.suggestedPatch,
      isDemoResponse: false,
      providerUsed: this.lastProviderLabel,
    };
  }

  async generateTests(input: GenerateTestsInput): Promise<{
    framework: string;
    testCode: string;
    coverageNotes: string[];
    isDemoResponse: boolean;
    providerUsed: string;
  }> {
    const schema = z.object({
      framework: z.string(),
      testCode: z.string(),
      coverageNotes: z.array(z.string()).default([]),
    });
    const parsed = await this.generateStructured(
      [
        `Developer level: ${input.developerLevel || 'intermediate'}`,
        `Target framework: ${input.framework || 'auto-detect'}`,
        `Target file: ${input.filePath}`,
        `Code under test:\n${sanitizeUntrustedGitHubData('source_code', input.code, 3000)}`,
        'Return JSON: { "framework": string, "testCode": string, "coverageNotes": string[] }',
      ].join('\n'),
      schema,
      'Write focused, deterministic unit/integration tests covering happy path and edge cases.',
    );

    return {
      framework: parsed.framework,
      testCode: parsed.testCode,
      coverageNotes: parsed.coverageNotes ?? [],
      isDemoResponse: false,
      providerUsed: this.lastProviderLabel,
    };
  }

  async generatePullRequestDescription(input: GeneratePrInput): Promise<{
    title: string;
    body: string;
    checklist: string[];
    isDemoResponse: boolean;
    providerUsed: string;
  }> {
    const schema = z.object({
      title: z.string(),
      body: z.string(),
      checklist: z.array(z.string()).default([]),
    });
    const parsed = await this.generateStructured(
      [
        `Repository: ${input.repositoryFullName}`,
        `Issue #${input.issueNumber ?? 'N/A'}: ${sanitizeUntrustedGitHubData('issue_title', input.issueTitle, 300)}`,
        `Changes summary: ${sanitizeUntrustedGitHubData('changes_summary', input.changesSummary, 2000)}`,
        input.testingNotes
          ? `Testing notes: ${sanitizeUntrustedGitHubData('testing_notes', input.testingNotes, 1000)}`
          : '',
        'Return JSON: { "title": string, "body": string, "checklist": string[] }',
      ]
        .filter(Boolean)
        .join('\n'),
      schema,
      'Draft a crisp, reviewer-friendly GitHub pull request title, Markdown body linking the issue, and PR checklist.',
    );

    return {
      title: parsed.title,
      body: parsed.body,
      checklist: parsed.checklist ?? [],
      isDemoResponse: false,
      providerUsed: this.lastProviderLabel,
    };
  }
}

export const groqIntelligenceService = new GroqIntelligenceService();
