import { AIContributionGuide, CodeChunk, DifficultyLevel, GitHubIssueSummary } from '../../types/models';

export interface IssueAnalysisInput {
  issue: GitHubIssueSummary;
  repositoryReadme?: string;
  retrievedChunks: CodeChunk[];
  relatedMergedPrFiles?: string[];
  requiredSkills: string[];
  estimatedDifficulty: string;
  developerLevel?: DifficultyLevel;
  developerSkills?: string[];
}

export interface ExplainCodeInput {
  repositoryFullName?: string;
  filePath: string;
  code: string;
  question: string;
  retrievedChunks?: CodeChunk[];
  developerLevel?: DifficultyLevel;
}

export interface SuggestSolutionInput {
  repositoryFullName: string;
  issueTitle: string;
  issueBody: string;
  filePath?: string;
  existingCode?: string;
  instructions?: string;
  retrievedChunks: CodeChunk[];
  developerLevel?: DifficultyLevel;
}

export interface DebugCodeInput {
  repositoryFullName?: string;
  code?: string;
  errorMessage: string;
  context?: string;
  retrievedChunks?: CodeChunk[];
  developerLevel?: DifficultyLevel;
}

export interface GenerateTestsInput {
  repositoryFullName?: string;
  filePath: string;
  code: string;
  framework: string;
  developerLevel?: DifficultyLevel;
}

export interface GeneratePrInput {
  repositoryFullName: string;
  issueNumber?: number;
  issueTitle: string;
  changesSummary: string;
  testingNotes?: string;
  developerLevel?: DifficultyLevel;
}

export interface AIProvider {
  readonly name: string;
  readonly isDemo: boolean;
  generateText(prompt: string, systemPrompt?: string): Promise<string>;
  explainIssue(input: IssueAnalysisInput): Promise<AIContributionGuide>;
  analyzeSkills(evidenceText: string): Promise<{ summary: string; recommendedFocus: string[] }>;
  suggestImplementation(input: SuggestSolutionInput): Promise<{
    explanation: string;
    steps: string[];
    suggestedCode: string;
    targetFile?: string;
    isDemoResponse: boolean;
    providerUsed: string;
  }>;
  debugCode(input: DebugCodeInput): Promise<{
    rootCause: string;
    fixSteps: string[];
    suggestedPatch: string;
    isDemoResponse: boolean;
    providerUsed: string;
  }>;
  generateTests(input: GenerateTestsInput): Promise<{
    framework: string;
    testCode: string;
    coverageNotes: string[];
    isDemoResponse: boolean;
    providerUsed: string;
  }>;
  generatePullRequestDescription(input: GeneratePrInput): Promise<{
    title: string;
    body: string;
    checklist: string[];
    isDemoResponse: boolean;
    providerUsed: string;
  }>;
}
