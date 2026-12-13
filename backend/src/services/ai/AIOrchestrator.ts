import { getAIStatusConfig } from '../../config/aiConfig';
import {
  CodeChunk,
  DeveloperProfile,
  DifficultyLevel,
  GitHubRepositorySummary,
} from '../../types/models';
import { issueService } from '../github/issueService';
import { githubApiService } from '../github/githubApiService';
import { analyzeIssueRequirements } from '../intelligence/issueAnalyzer';
import { historicalIntelligenceService } from '../intelligence/historicalIntelligenceService';
import { assessDeveloperReadiness } from '../intelligence/readinessAssessor';
import { contextRetriever } from '../rag/contextRetriever';
import { makeRepositoryId, repositoryIndexer } from '../rag/repositoryIndexer';
import { vectorStoreProvider } from '../rag/vectorStoreProvider';
import { ApiError } from '../../utils/ApiError';
import { AIProvider } from './AIProvider';
import {
  GroqChatMessage,
  groqIntelligenceService,
  sanitizeUntrustedGitHubData,
} from './groqIntelligenceService';
import { MockAIProvider } from './MockAIProvider';
import {
  applyDeterministicGroundingSafetyNet,
  auditAnswerGrounding,
  auditInputFilePaths,
  resolvePathToVerifiedTree,
  resolveVerifiedTree,
} from './responseGrounding';

function resolveActiveProvider(): AIProvider {
  const status = getAIStatusConfig();
  if (status.activeProvider === 'groq' && groqIntelligenceService.isConfigured()) {
    return groqIntelligenceService;
  }
  if (status.activeProvider === 'mock') {
    return new MockAIProvider();
  }
  throw ApiError.serviceUnavailable(
    'GroqCloud API is not configured. Set GROQ_API_KEY in backend/.env (or AI_PROVIDER=mock strictly for automated tests). External LLM fallbacks are disabled.',
  );
}

function getProfileSkills(profile?: Partial<DeveloperProfile> | null): string[] {
  if (!profile) return [];
  return Array.from(
    new Set([
      ...(profile.confirmedSkills || []),
      ...(profile.inferredSkills || []),
      ...(profile.declaredSkills || []),
      ...(profile.skills || []),
    ]),
  );
}

function getProfileLevel(profile?: Partial<DeveloperProfile> | null): DifficultyLevel {
  const raw = profile?.developerLevel || profile?.experienceLevel || 'intermediate';
  if (raw === 'beginner' || raw === 'intermediate' || raw === 'advanced') return raw;
  return 'intermediate';
}

export const aiOrchestrator = {
  getProviderStatus() {
    return {
      ...getAIStatusConfig(),
      usage: groqIntelligenceService.getUsageMetrics(),
    };
  },

  async analyzeIssue(params: {
    owner: string;
    repo: string;
    issueNumber: number;
    title?: string;
    body?: string;
    labels?: string[];
    profile?: Partial<DeveloperProfile> | null;
  }) {
    const provider = resolveActiveProvider();
    const fullName = `${params.owner}/${params.repo}`;

    let issueData;
    let relatedPrFiles: string[] = [];
    let discussionText = '';
    let readme = '';

    try {
      const ctx = await issueService.getIssueWithContext(params.owner, params.repo, params.issueNumber);
      issueData = ctx.issue;
      relatedPrFiles = ctx.relatedMergedPullRequests.flatMap((pr) => pr.changedFiles || []);
      discussionText = ctx.comments.map((c) => c.body).join('\n');
      readme = await githubApiService.getRepositoryReadme(params.owner, params.repo).catch(() => '');
    } catch {
      issueData = {
        id: params.issueNumber,
        number: params.issueNumber,
        title: params.title || `Issue #${params.issueNumber}`,
        body: params.body || '',
        state: 'open' as const,
        htmlUrl: `https://github.com/${fullName}/issues/${params.issueNumber}`,
        repositoryFullName: fullName,
        repositoryUrl: `https://github.com/${fullName}`,
        labels: params.labels || [],
        commentsCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        author: { login: 'contributor', avatarUrl: '' },
      };
    }

    const [analysis, retrieval, historicalEvidence] = await Promise.all([
      Promise.resolve(
        analyzeIssueRequirements({
          ...issueData,
          body: discussionText ? `${issueData.body}\n${discussionText}` : issueData.body,
        })
      ),
      contextRetriever.searchRepositoryContext(
        fullName,
        `${issueData.title} ${issueData.body}`,
        5
      ),
      historicalIntelligenceService
        .analyzeRepositoryHistory(params.owner, params.repo, {
          maxClosedIssues: 8,
          maxMergedPrs: 4,
          targetIssueNumber: params.issueNumber,
        })
        .catch(() => ({
          repositoryFullName: fullName,
          evidenceAvailable: false,
          closedIssuesAnalyzed: 0,
          issueDiscussionsAnalyzed: 0,
          mergedPullRequestsAnalyzed: 0,
          recurringSkills: [],
          recurringModifiedPaths: [],
          resolutionPatterns: [],
          discussionInsights: [],
          changeCategories: { source: 0, tests: 0, docs: 0, config: 0 },
          averageResolutionHours: null,
          sampleResolvedIssues: [],
          sampleMergedPrs: [],
          missingEvidence: ['Historical GitHub evidence unavailable (API rate limit or network error).'],
        })),
    ]);

    const mergedPrPaths = Array.from(
      new Set([
        ...relatedPrFiles,
        ...historicalEvidence.sampleMergedPrs.flatMap((p) => p.changedFiles),
      ])
    );

    const combinedRequiredSkills = Array.from(
      new Set([...analysis.requiredSkills, ...historicalEvidence.recurringSkills.slice(0, 3)])
    );

    const readiness = assessDeveloperReadiness({
      profile: params.profile,
      requiredSkills: combinedRequiredSkills,
      estimatedDifficulty: analysis.estimatedDifficulty,
      repositoryFullName: fullName,
      repositoryLanguage: issueData.repositoryLanguage,
      hasTestExpectation:
        combinedRequiredSkills.some((s) => s.toLowerCase() === 'testing') ||
        historicalEvidence.resolutionPatterns.some((p) => p.toLowerCase().includes('test')),
    });

    const guide = await provider.explainIssue({
      issue: issueData,
      repositoryReadme: readme,
      retrievedChunks: retrieval.chunks,
      relatedMergedPrFiles: mergedPrPaths,
      requiredSkills: combinedRequiredSkills,
      estimatedDifficulty: analysis.estimatedDifficulty,
      developerLevel: getProfileLevel(params.profile),
      developerSkills: getProfileSkills(params.profile),
    });

    const { verifiedPaths, hasFullTree } = resolveVerifiedTree(fullName);
    if (hasFullTree && verifiedPaths.length > 0) {
      guide.relevantSourceFiles = guide.relevantSourceFiles
        .map((item) => {
          const resolved = resolvePathToVerifiedTree(item.path, verifiedPaths);
          return resolved ? { ...item, path: resolved } : null;
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item));
      guide.importantFunctions = guide.importantFunctions
        .map((fn) => {
          const resolved = resolvePathToVerifiedTree(fn.filePath, verifiedPaths);
          return resolved ? { ...fn, filePath: resolved } : null;
        })
        .filter((fn): fn is NonNullable<typeof fn> => Boolean(fn));
    }

    return {
      issue: issueData,
      retrievalMode: retrieval.retrievalMode,
      retrievalNote: retrieval.note,
      readiness,
      guide: {
        ...guide,
        historicalEvidence,
      },
    };
  },

  async analyzeRepository(params: {
    owner: string;
    repo: string;
    profile?: Partial<DeveloperProfile> | null;
  }) {
    const provider = resolveActiveProvider();
    const fullName = `${params.owner}/${params.repo}`;
    const [repository, readme, retrieval] = await Promise.all([
      githubApiService.getRepository(params.owner, params.repo),
      githubApiService.getRepositoryReadme(params.owner, params.repo).catch(() => ''),
      contextRetriever.searchRepositoryContext(
        fullName,
        'architecture entry point setup tests contributing',
        6,
      ),
    ]);

    if (provider instanceof MockAIProvider) {
      return {
        architectureSummary: `Repository ${fullName} primarily uses ${repository.language || 'multiple languages'} with ${repository.openIssuesCount} open issues.`,
        setupPrerequisites: ['Clone the repository', 'Check README for package installation and test scripts'],
        keyModules: retrieval.chunks.slice(0, 4).map((c) => c.filePath),
        testingWorkflow: 'Run the automated test script defined in repository configuration.',
        contributionReadinessNotes: `Tailored for ${getProfileLevel(params.profile)} developer level.`,
        providerUsed: provider.name,
        model: 'mock-test',
        retrievedChunks: retrieval.chunks,
        retrievalMode: retrieval.retrievalMode,
      };
    }

    const analysis = await groqIntelligenceService.analyzeRepository({
      repository: repository as GitHubRepositorySummary,
      readme,
      retrievedChunks: retrieval.chunks,
      developerLevel: getProfileLevel(params.profile),
      confirmedSkills: getProfileSkills(params.profile),
    });

    const { verifiedPaths, hasFullTree } = resolveVerifiedTree(fullName);
    const verifiedKeyModules =
      hasFullTree && verifiedPaths.length > 0
        ? analysis.keyModules
            .map((m) => resolvePathToVerifiedTree(m, verifiedPaths))
            .filter((m): m is string => Boolean(m))
        : analysis.keyModules;

    return {
      ...analysis,
      keyModules: verifiedKeyModules,
      retrievedChunks: retrieval.chunks,
      retrievalMode: retrieval.retrievalMode,
    };
  },

  async explainCode(params: {
    repositoryFullName?: string;
    filePath: string;
    code?: string;
    question: string;
    profile?: Partial<DeveloperProfile> | null;
  }) {
    const provider = resolveActiveProvider();
    const retrieval = params.repositoryFullName
      ? await contextRetriever.searchRepositoryContext(
          params.repositoryFullName,
          `${params.filePath} ${params.question}`,
          4
        )
      : { chunks: [], retrievalMode: 'lexical' as const, note: '' };

    const level = getProfileLevel(params.profile);
    const chunkContext = retrieval.chunks
      .map(
        (c, i) =>
          `[${i + 1}] ${c.filePath}:${c.startLine}-${c.endLine}\n${sanitizeUntrustedGitHubData(`explain_chunk_${i}`, c.content, 1100)}`
      )
      .join('\n\n');

    const prompt = [
      `Tailor explanation for a ${level} developer.`,
      params.repositoryFullName ? `Repository: ${params.repositoryFullName}` : '',
      `Target file: ${params.filePath}`,
      `Question: "${params.question}"`,
      params.code?.trim()
        ? `Editor code:\n${sanitizeUntrustedGitHubData('code', params.code, 4500)}`
        : '',
      chunkContext ? `Retrieved repository RAG chunks:\n${chunkContext}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    const explanation = await provider.generateText(
      prompt,
      'You are OpenSource Compass, a precise AI coding mentor. Answer the developer question directly using the provided code and retrieved repository chunks. Cite exact file paths and symbol names when present.'
    );

    return {
      explanation,
      retrievedChunks: retrieval.chunks,
      retrievalMode: retrieval.retrievalMode,
      providerUsed: provider.name,
      isDemoResponse: provider.isDemo,
    };
  },

  async chat(params: {
    question: string;
    repositoryFullName?: string;
    issueNumber?: number;
    issueTitle?: string;
    issueBody?: string;
    filePath?: string;
    code?: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    profile?: Partial<DeveloperProfile> | null;
  }) {
    const provider = resolveActiveProvider();
    const repoClean = params.repositoryFullName?.trim();
    const hasRepoSlug = Boolean(repoClean && repoClean.includes('/'));
    const [owner, repo] = hasRepoSlug ? repoClean!.split('/').map((s) => s.trim()) : ['', ''];
    const isSyntheticRepo = owner.toLowerCase().startsWith('syn-org-');

    let autoIndexed = false;
    let retrieval: {
      chunks: CodeChunk[];
      retrievalMode: 'semantic' | 'lexical';
      note: string;
    } = { chunks: [], retrievalMode: 'lexical', note: '' };

    if (hasRepoSlug && owner && repo) {
      const repositoryId = makeRepositoryId(owner, repo);
      if (!isSyntheticRepo && vectorStoreProvider.getChunks(repositoryId).length === 0) {
        try {
          const focusKeywords = `${params.issueTitle || ''} ${params.question}`
            .split(/[^a-zA-Z0-9]+/)
            .filter((w) => w.length >= 4)
            .slice(0, 6);
          await repositoryIndexer.indexRepository({
            owner,
            repo,
            maxFiles: 12,
            focusKeywords,
          });
          autoIndexed = true;
        } catch {
          // Proceed with live repo metadata / README / inline editor context
        }
      }

      retrieval = await contextRetriever.searchRepositoryContext(
        repoClean!,
        `${params.question} ${params.issueTitle || ''} ${params.filePath || ''}`,
        5,
        4500
      );
    }

    const [repoMeta, repoReadme, fetchedIssue] = await Promise.all([
      hasRepoSlug && owner && repo && !isSyntheticRepo
        ? githubApiService.getRepository(owner, repo).catch(() => null)
        : Promise.resolve(null),
      hasRepoSlug && owner && repo && !isSyntheticRepo
        ? githubApiService.getRepositoryReadme(owner, repo).catch(() => '')
        : Promise.resolve(
            isSyntheticRepo
              ? vectorStoreProvider
                  .getChunks(makeRepositoryId(owner, repo))
                  .find((c) => c.filePath.toLowerCase() === 'readme.md')?.content || ''
              : ''
          ),
      hasRepoSlug && owner && repo && !isSyntheticRepo && params.issueNumber && !params.issueBody
        ? githubApiService.getIssue(owner, repo, params.issueNumber).catch(() => null)
        : Promise.resolve(null),
    ]);

    const level = getProfileLevel(params.profile);
    const devSkills = getProfileSkills(params.profile);
    const devLanguages = Array.from(
      new Set([
        ...(params.profile?.primaryLanguages || []),
        ...(params.profile?.programmingLanguages || []),
      ])
    );

    const effectiveIssueTitle = params.issueTitle || fetchedIssue?.title || '';
    const effectiveIssueBody = params.issueBody || fetchedIssue?.body || '';
    const isPlaceholderEditor = Boolean(
      params.code && params.code.includes('Select a file from the left explorer after clicking')
    );

    const chunkContext = retrieval.chunks
      .map(
        (c, i) =>
          `[${i + 1}] ${c.filePath}:${c.startLine}-${c.endLine}${c.symbolName ? ` (${c.symbolName})` : ''}\n${sanitizeUntrustedGitHubData(`rag_chunk_${i}`, c.content, 1100)}`
      )
      .join('\n\n');

    const { verifiedPaths: verifiedTreePaths, hasFullTree } = hasRepoSlug
      ? resolveVerifiedTree(repoClean)
      : { verifiedPaths: [], hasFullTree: false };

    const { verifiedInputPaths, unverifiedInputPaths } = hasFullTree
      ? auditInputFilePaths(
          [params.question, effectiveIssueTitle, effectiveIssueBody, params.filePath],
          verifiedTreePaths,
        )
      : { verifiedInputPaths: [], unverifiedInputPaths: [] };

    const contextSections = [
      `Developer profile: level=${level}, languages=${devLanguages.join(', ') || 'not specified'}, skills=${devSkills.slice(0, 12).join(', ') || 'not specified'}, interests=${(params.profile?.interests || []).join(', ') || 'not specified'}.`,
      repoClean ? `Target repository: ${repoClean}` : '',
      verifiedTreePaths.length > 0
        ? `Verified repository files in index (USE ONLY THESE EXACT FULL PATHS): ${verifiedTreePaths.slice(0, 60).join(', ')}`
        : '',
      verifiedInputPaths.length > 0
        ? `Verified paths referenced in query/issue: ${verifiedInputPaths.join(', ')}`
        : '',
      unverifiedInputPaths.length > 0
        ? `UNVERIFIED FILE PATHS IN ISSUE/QUESTION (DO NOT EXIST IN REPOSITORY TREE): ${unverifiedInputPaths.join(', ')}. Explicitly warn the user that these exact paths do not exist / were not found in the indexed repository!`
        : '',
      repoMeta
        ? `Repository metadata: language=${repoMeta.language || 'unknown'}, stars=${repoMeta.stargazers_count ?? 0}, openIssues=${repoMeta.open_issues_count ?? 0}, description=${sanitizeUntrustedGitHubData('repo_desc', repoMeta.description, 400)}`
        : '',
      repoReadme
        ? `Repository README excerpt:\n${sanitizeUntrustedGitHubData('repo_readme', repoReadme, 1600)}`
        : '',
      effectiveIssueTitle || params.issueNumber
        ? `Target issue #${params.issueNumber ?? 'N/A'}: ${sanitizeUntrustedGitHubData('issue_title', effectiveIssueTitle, 300)}\n${effectiveIssueBody ? sanitizeUntrustedGitHubData('issue_body', effectiveIssueBody, 1500) : ''}`
        : '',
      params.filePath && params.code?.trim() && !isPlaceholderEditor
        ? `Currently open file (${params.filePath}):\n${sanitizeUntrustedGitHubData('open_file', params.code, 3500)}`
        : '',
      chunkContext ? `Retrieved repository RAG chunks:\n${chunkContext}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const systemPrompt = [
      `You are OpenSource Compass, an expert AI open-source contribution mentor and coding agent tailored for a ${level} developer.`,
      'Always respond strictly in clear English only.',
      'Answer the user question directly, accurately, and practically.',
      'Ground repository-specific answers strictly in the Verified repository files, retrieved RAG chunks, README, open file, and issue context provided.',
      'CRITICAL ANTI-HALLUCINATION RULE: Always cite FULL exact relative file paths verbatim from the Verified repository files list (e.g., `lib/cache/lruStore.js`, never omit parent directories). Never invent test file names or source file paths that are not in the Verified repository files list.',
      'If UNVERIFIED FILE PATHS IN ISSUE/QUESTION are listed, state clearly right away that those path(s) do not exist / were not found in the indexed repository, and steer the developer toward real verified paths instead.',
      'If asked for contribution recommendations or next steps, give concrete, actionable recommendations aligned with the developer profile and available repository/issue context.',
      'If specific repository details are not in context, clearly state what was checked instead of inventing file paths or APIs.',
    ].join(' ');

    let answer: string;
    if (provider instanceof MockAIProvider) {
      answer = await provider.generateText(`${contextSections}\n\nUser question: ${params.question}`, systemPrompt);
    } else {
      const historyMessages: GroqChatMessage[] = (params.history || [])
        .slice(-6)
        .filter((m) => m.content.trim().length > 0)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));

      const messages: GroqChatMessage[] = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Workspace & Developer Context:\n${contextSections}` },
        ...historyMessages,
        { role: 'user', content: params.question },
      ];

      answer = await groqIntelligenceService.chat(messages, {
        temperature: 0.15,
        maxTokens: 4096,
      });

      if (hasFullTree && verifiedTreePaths.length > 0) {
        const audit = auditAnswerGrounding(answer, verifiedTreePaths, unverifiedInputPaths);
        answer = audit.text;

        if (audit.hallucinatedPaths.length > 0 || audit.missedUnverifiedWarning) {
          const repairDirectives: string[] = [];
          if (audit.hallucinatedPaths.length > 0) {
            repairDirectives.push(
              `Remove or replace unverified path(s) [${audit.hallucinatedPaths.join(', ')}] using ONLY exact paths from [${verifiedTreePaths.slice(0, 45).join(', ')}].`,
            );
          }
          if (audit.missedUnverifiedWarning) {
            repairDirectives.push(
              `Explicitly state upfront that [${unverifiedInputPaths.join(', ')}] does not exist / was not found in the indexed repository.`,
            );
          }
          try {
            const revised = await groqIntelligenceService.chat(
              [
                { role: 'system', content: systemPrompt },
                {
                  role: 'user',
                  content: `Draft answer:\n${answer}\n\nFix grounding violations ONLY:\n- ${repairDirectives.join('\n- ')}\nReturn the corrected final answer cleanly.`,
                },
              ],
              { temperature: 0.1, maxTokens: 4096 },
            );
            const secondAudit = auditAnswerGrounding(
              revised,
              verifiedTreePaths,
              unverifiedInputPaths,
            );
            answer = applyDeterministicGroundingSafetyNet({
              text: secondAudit.text,
              repositoryFullName: repoClean,
              verifiedPaths: verifiedTreePaths,
              unverifiedInputPaths,
              hallucinatedPaths: secondAudit.hallucinatedPaths,
              missedUnverifiedWarning: secondAudit.missedUnverifiedWarning,
            });
          } catch {
            answer = applyDeterministicGroundingSafetyNet({
              text: answer,
              repositoryFullName: repoClean,
              verifiedPaths: verifiedTreePaths,
              unverifiedInputPaths,
              hallucinatedPaths: audit.hallucinatedPaths,
              missedUnverifiedWarning: audit.missedUnverifiedWarning,
            });
          }
        }
      }
    }

    return {
      answer,
      retrievedChunks: retrieval.chunks,
      retrievalMode: retrieval.retrievalMode,
      retrievalNote: retrieval.note,
      autoIndexed,
      providerUsed:
        provider instanceof MockAIProvider
          ? provider.name
          : `groq (${getAIStatusConfig().model})`,
      isDemoResponse: provider.isDemo,
    };
  },

  async suggestSolution(params: {
    repositoryFullName: string;
    issueTitle: string;
    issueBody: string;
    filePath?: string;
    existingCode?: string;
    instructions?: string;
    profile?: Partial<DeveloperProfile> | null;
  }) {
    const provider = resolveActiveProvider();
    const retrieval = await contextRetriever.searchRepositoryContext(
      params.repositoryFullName,
      `${params.issueTitle} ${params.filePath || ''}`,
      4
    );

    const result = await provider.suggestImplementation({
      ...params,
      retrievedChunks: retrieval.chunks,
      developerLevel: getProfileLevel(params.profile),
    });

    return {
      ...result,
      retrievalMode: retrieval.retrievalMode,
      retrievedChunksCount: retrieval.chunks.length,
    };
  },

  async debugCode(params: {
    repositoryFullName?: string;
    code?: string;
    errorMessage: string;
    context?: string;
    profile?: Partial<DeveloperProfile> | null;
  }) {
    const provider = resolveActiveProvider();
    const retrieval = params.repositoryFullName
      ? await contextRetriever.searchRepositoryContext(params.repositoryFullName, params.errorMessage, 3)
      : { chunks: [], retrievalMode: 'lexical' as const };

    const result = await provider.debugCode({
      ...params,
      retrievedChunks: retrieval.chunks,
      developerLevel: getProfileLevel(params.profile),
    });

    return {
      ...result,
      retrievalMode: retrieval.retrievalMode,
    };
  },

  async generateTests(params: {
    repositoryFullName?: string;
    filePath: string;
    code: string;
    framework: string;
    profile?: Partial<DeveloperProfile> | null;
  }) {
    const provider = resolveActiveProvider();
    return provider.generateTests({
      ...params,
      developerLevel: getProfileLevel(params.profile),
    });
  },

  async generatePrDescription(params: {
    repositoryFullName: string;
    issueNumber?: number;
    issueTitle: string;
    changesSummary: string;
    testingNotes?: string;
    profile?: Partial<DeveloperProfile> | null;
  }) {
    const provider = resolveActiveProvider();
    return provider.generatePullRequestDescription({
      ...params,
      developerLevel: getProfileLevel(params.profile),
    });
  },
};

export const contributionAgentService = aiOrchestrator;
