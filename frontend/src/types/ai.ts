import { HistoricalIssueEvidence } from './issue';

export interface GroqUsageMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  lastModelUsed: string;
  lastUpdatedAt: string;
}

export interface AIStatusConfig {
  activeProvider: 'groq' | 'openrouter' | 'gemini' | 'custom_free' | 'mock' | 'unconfigured';
  hasConfiguredProvider?: boolean;
  groqConfigured: boolean;
  openRouterConfigured?: boolean;
  geminiConfigured?: boolean;
  fallbackEnabled?: boolean;
  freeModelsOnly?: boolean;
  embeddingMode: 'semantic' | 'lexical';
  model: string;
  baseUrl: string;
  configuredProviders?: Array<{
    id: string;
    displayName: string;
    configured: boolean;
    model: string | null;
    freeOnlyApproved: boolean;
    inCooldown: boolean;
  }>;
  failover?: {
    activeProviderUsed: string;
    activeModelUsed: string;
    fallbackAttempts: number;
    fallbackSuccesses: number;
    lastFallbackUsed: boolean;
    lastFailureReason: string | null;
  };
  usage?: GroqUsageMetrics;
}

export interface CodeChunk {
  id: string;
  repository: string;
  branch: string;
  filePath: string;
  language: string;
  symbolName?: string;
  symbolKind?: string;
  fileRole?: 'source' | 'test' | 'config' | 'docs';
  startLine?: number;
  endLine?: number;
  lineCount?: number;
  tokenEstimate?: number;
  chunkIndex: number;
  content: string;
  sourceUrl: string;
  score?: number;
  rankingExplanation?: string;
}

export interface RepositoryIndexStatus {
  repositoryId: string;
  repositoryFullName: string;
  branch: string;
  status: 'idle' | 'indexing' | 'indexed' | 'failed';
  retrievalMode: 'semantic' | 'lexical';
  totalFilesScanned: number;
  indexedFiles: number;
  totalChunks: number;
  totalContextTokens?: number;
  skippedFiles: number;
  treeTruncated?: boolean;
  priorityStrategy?: string;
  exclusionBreakdown?: {
    binaryOrAsset: number;
    dependencyFolder: number;
    generatedOrLockfile: number;
    sensitiveFile: number;
    oversized: number;
  };
  languagesIndexed?: Record<string, number>;
  moduleBreakdown?: Record<string, number>;
  indexedAt?: string;
  error?: string;
  files: string[];
}

export interface AIContributionGuide {
  issueOverview: string;
  problemExplanation: string;
  whyThisIssueExists: string;
  requiredTechnicalSkills: string[];
  repositoryArchitecture: string;
  relevantSourceFiles: Array<{ path: string; reason: string; sourceUrl?: string }>;
  importantFunctions: Array<{ name: string; filePath: string; purpose: string }>;
  implementationStrategy: string[];
  suggestedCodeChanges: string;
  testingStrategy: string[];
  potentialChallenges: string[];
  nextSteps: string[];
  historicalEvidence?: HistoricalIssueEvidence;
  providerUsed: string;
  isDemoResponse: boolean;
  retrievedChunksCount: number;
}

export interface AgentConversationRecord {
  documentId: string;
  uid: string;
  repositoryFullName: string;
  issueNumber?: number;
  action: string;
  promptSummary: string;
  responseSummary: string;
  modelUsed: string;
  createdAt: string;
}
