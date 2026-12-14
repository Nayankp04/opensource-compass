import { api } from './api';
import {
  AIContributionGuide,
  AIStatusConfig,
  AgentConversationRecord,
  CodeChunk,
  RepositoryIndexStatus,
} from '../types/ai';
import { DeveloperReadinessAssessment, GitHubIssueSummary } from '../types/issue';

export const aiService = {
  async getStatus() {
    const res = await api.get<{ success: boolean; data: AIStatusConfig }>('/ai/status');
    return res.data.data;
  },

  async analyzeIssue(payload: {
    owner: string;
    repo: string;
    issueNumber: number;
    title?: string;
    body?: string;
    labels?: string[];
  }) {
    const res = await api.post<{
      success: boolean;
      data: {
        issue: GitHubIssueSummary;
        retrievalMode: 'semantic' | 'lexical';
        retrievalNote: string;
        readiness?: DeveloperReadinessAssessment;
        guide: AIContributionGuide;
      };
    }>('/ai/analyze-issue', payload);
    return res.data.data;
  },

  async chat(payload: {
    question: string;
    repositoryFullName?: string;
    issueNumber?: number;
    issueTitle?: string;
    issueBody?: string;
    filePath?: string;
    code?: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  }) {
    const res = await api.post<{
      success: boolean;
      data: {
        answer: string;
        retrievedChunks: CodeChunk[];
        retrievalMode: 'semantic' | 'lexical';
        retrievalNote: string;
        autoIndexed: boolean;
        providerUsed: string;
        isDemoResponse: boolean;
      };
    }>('/ai/chat', payload);
    return res.data.data;
  },

  async explainCode(payload: {
    repositoryFullName?: string;
    filePath?: string;
    code: string;
    question?: string;
  }) {
    const res = await api.post<{
      success: boolean;
      data: {
        explanation: string;
        retrievedChunks: CodeChunk[];
        retrievalMode: 'semantic' | 'lexical';
        providerUsed: string;
        isDemoResponse: boolean;
      };
    }>('/ai/explain-code', payload);
    return res.data.data;
  },

  async suggestSolution(payload: {
    repositoryFullName: string;
    issueNumber?: number;
    issueTitle: string;
    issueBody?: string;
    filePath?: string;
    existingCode?: string;
    instructions?: string;
  }) {
    const res = await api.post<{
      success: boolean;
      data: {
        explanation: string;
        steps: string[];
        suggestedCode: string;
        targetFile?: string;
        isDemoResponse: boolean;
        providerUsed: string;
        retrievalMode: 'semantic' | 'lexical';
        retrievedChunksCount: number;
      };
    }>('/ai/suggest-solution', payload);
    return res.data.data;
  },

  async debugCode(payload: {
    repositoryFullName?: string;
    code?: string;
    errorMessage: string;
    context?: string;
  }) {
    const res = await api.post<{
      success: boolean;
      data: {
        rootCause: string;
        fixSteps: string[];
        suggestedPatch: string;
        isDemoResponse: boolean;
        providerUsed: string;
      };
    }>('/ai/debug', payload);
    return res.data.data;
  },

  async generateTests(payload: {
    repositoryFullName?: string;
    filePath?: string;
    code: string;
    framework?: string;
  }) {
    const res = await api.post<{
      success: boolean;
      data: {
        framework: string;
        testCode: string;
        coverageNotes: string[];
        isDemoResponse: boolean;
        providerUsed: string;
      };
    }>('/ai/generate-tests', payload);
    return res.data.data;
  },

  async generatePrDescription(payload: {
    repositoryFullName: string;
    issueNumber?: number;
    issueTitle: string;
    changesSummary: string;
    testingNotes?: string;
  }) {
    const res = await api.post<{
      success: boolean;
      data: {
        title: string;
        body: string;
        checklist: string[];
        isDemoResponse: boolean;
        providerUsed: string;
      };
    }>('/ai/generate-pr-description', payload);
    return res.data.data;
  },

  async indexRepository(payload: {
    owner: string;
    repo: string;
    branch?: string;
    selectedPaths?: string[];
    focusKeywords?: string[];
    maxFiles?: number;
    maxContextTokens?: number;
  }) {
    const res = await api.post<{ success: boolean; data: RepositoryIndexStatus }>(
      '/rag/index-repository',
      payload
    );
    return res.data.data;
  },

  async listIndexes() {
    const res = await api.get<{ success: boolean; data: RepositoryIndexStatus[] }>('/rag/indexes');
    return res.data.data;
  },

  async clearIndex(repositoryId: string) {
    const res = await api.delete<{ success: boolean; data: { cleared: boolean } }>(
      `/rag/index/${encodeURIComponent(repositoryId)}`
    );
    return res.data.data;
  },

  async searchRag(payload: {
    repositoryId: string;
    query: string;
    topK?: number;
    maxContextTokens?: number;
  }) {
    const res = await api.post<{
      success: boolean;
      data: {
        chunks: CodeChunk[];
        retrievalMode: 'semantic' | 'lexical';
        totalTokensReturned: number;
        note: string;
      };
    }>('/rag/search', payload);
    return res.data.data;
  },

  async analyzeRepository(payload: { owner: string; repo: string }) {
    const res = await api.post<{
      success: boolean;
      data: {
        architectureSummary: string;
        setupPrerequisites: string[];
        keyModules: string[];
        testingWorkflow: string;
        contributionReadinessNotes: string;
        providerUsed: string;
        model: string;
        retrievedChunks: CodeChunk[];
        retrievalMode: 'semantic' | 'lexical';
      };
    }>('/ai/analyze-repository', payload);
    return res.data.data;
  },

  async listConversations() {
    const res = await api.get<{ success: boolean; data: AgentConversationRecord[] }>(
      '/ai/conversations',
    );
    return res.data.data;
  },

  async solveIssueMode(payload: {
    issueUrl?: string;
    owner?: string;
    repo?: string;
    issueNumber?: number;
    description?: string;
  }) {
    const res = await api.post<{
      success: boolean;
      data: {
        mode: 'solve-issue';
        hasRepositoryContext: boolean;
        conversationId?: string;
        repositoryFullName?: string;
        issue?: GitHubIssueSummary;
        readiness?: DeveloperReadinessAssessment;
        retrievalMode?: 'semantic' | 'lexical';
        freeformExplanation?: string;
        providerUsed?: string;
        sections?: {
          issueUnderstanding: {
            whatIsTheIssue: string;
            whyItOccurs: string;
            expectedBehavior: string;
          };
          requiredKnowledge: string[];
          filesToInvestigate: Array<{ path: string; purpose: string; sourceUrl?: string }>;
          implementationPlan: string[];
          codeGuidance: {
            approach: string;
            suggestedSnippet: string;
            belongsIn: string;
            disclaimer: string;
          };
          testingInstructions: {
            verifiedCommands: Array<{ command: string; purpose: string; verifiedInFile: string }>;
            guidance: string;
            edgeCases: string[];
          };
          pullRequestPreparation: {
            title: string;
            description: string;
            checklist: string[];
          };
        };
      };
    }>('/ai/solve-issue', payload);
    return res.data.data;
  },

  async understandRepositoryMode(url: string) {
    const res = await api.post<{
      success: boolean;
      data: {
        mode: 'understand-repository';
        conversationId: string;
        repository: import('../types/repository').GitHubRepositorySummary;
        verifiedFacts: {
          overview: string;
          mainLanguage: string | null;
          topics: string[];
          topLevelFolders: string[];
          importantFiles: string[];
          dependencies: string[];
          manifestDetected: string | null;
          scripts: Record<string, string>;
          openIssuesCount: number;
          openIssues: GitHubIssueSummary[];
        };
        aiArchitectureAnalysis: {
          architectureSummary: string;
          setupPrerequisites: string[];
          testingWorkflow: string;
          contributionReadinessNotes: string;
          providerUsed: string;
          model: string;
        };
        contributionSuggestions: Array<{
          title: string;
          difficulty: string;
          requiredKnowledge: string[];
          origin: string;
          reason: string;
          issueUrl?: string;
          issueNumber?: number;
        }>;
      };
    }>('/ai/understand-repository', { url });
    return res.data.data;
  },
};
