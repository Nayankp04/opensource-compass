import { CodeChunk } from '../../types/models';
import {
  DebugCodeInput,
  ExplainCodeInput,
  GeneratePrInput,
  GenerateTestsInput,
  IssueAnalysisInput,
  SuggestSolutionInput,
} from './AIProvider';

function formatChunks(chunks: CodeChunk[] = []): string {
  if (chunks.length === 0) {
    return 'No indexed repository source chunks were retrieved. Do not invent file paths or function names.';
  }
  return chunks
    .map(
      (c, i) =>
        `[Chunk ${i + 1}] File: ${c.filePath}${c.symbolName ? ` | Symbol: ${c.symbolName}` : ''}\n\`\`\`${c.language.toLowerCase()}\n${c.content.slice(0, 1500)}\n\`\`\``
    )
    .join('\n\n');
}

export const SYSTEM_PROMPTS = {
  assistant:
    'You are OpenSource Compass AI, a senior open-source engineering mentor. Be concise, accurate, and strictly grounded in the provided repository context. Never invent file paths, symbols, or APIs that were not provided.',
};

export const promptTemplates = {
  explainIssue(input: IssueAnalysisInput): string {
    return [
      `Analyze GitHub issue #${input.issue.number} in ${input.issue.repositoryFullName}.`,
      `Title: ${input.issue.title}`,
      `Labels: ${input.issue.labels.join(', ') || 'None'}`,
      `Estimated Difficulty: ${input.estimatedDifficulty}`,
      `Detected Required Skills: ${input.requiredSkills.join(', ')}`,
      `Issue Description:\n${input.issue.body.slice(0, 3000) || '(No description provided)'}`,
      input.relatedMergedPrFiles?.length
        ? `Files modified in recent merged PRs:\n${input.relatedMergedPrFiles.join(', ')}`
        : '',
      input.repositoryReadme
        ? `README excerpt:\n${input.repositoryReadme.slice(0, 1500)}`
        : '',
      `Retrieved Repository Context:\n${formatChunks(input.retrievedChunks)}`,
      'Return valid JSON matching keys: issueOverview, problemExplanation, whyThisIssueExists, requiredTechnicalSkills (string[]), repositoryArchitecture, relevantSourceFiles ({path, reason}[]), importantFunctions ({name, filePath, purpose}[]), implementationStrategy (string[]), suggestedCodeChanges, testingStrategy (string[]), potentialChallenges (string[]), nextSteps (string[]).',
    ]
      .filter(Boolean)
      .join('\n\n');
  },

  explainCode(input: ExplainCodeInput): string {
    return [
      `Repository: ${input.repositoryFullName || 'Unspecified'}`,
      `File: ${input.filePath}`,
      `Question: ${input.question}`,
      `Code:\n\`\`\`\n${input.code.slice(0, 6000)}\n\`\`\``,
      input.retrievedChunks?.length
        ? `Additional Context:\n${formatChunks(input.retrievedChunks)}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');
  },

  suggestSolution(input: SuggestSolutionInput): string {
    return [
      `Repository: ${input.repositoryFullName}`,
      `Issue: ${input.issueTitle}`,
      `Description: ${input.issueBody.slice(0, 2000)}`,
      input.filePath ? `Target File: ${input.filePath}` : '',
      input.existingCode ? `Existing Code:\n\`\`\`\n${input.existingCode.slice(0, 5000)}\n\`\`\`` : '',
      input.instructions ? `Developer Instructions: ${input.instructions}` : '',
      `Retrieved Context:\n${formatChunks(input.retrievedChunks)}`,
      'Return valid JSON with keys: explanation (string), steps (string[]), suggestedCode (string), targetFile (string).',
    ]
      .filter(Boolean)
      .join('\n\n');
  },

  debugCode(input: DebugCodeInput): string {
    return [
      `Repository: ${input.repositoryFullName || 'Unspecified'}`,
      `Error Message:\n${input.errorMessage}`,
      input.context ? `Context: ${input.context}` : '',
      input.code ? `Code:\n\`\`\`\n${input.code.slice(0, 5000)}\n\`\`\`` : '',
      input.retrievedChunks?.length
        ? `Retrieved Context:\n${formatChunks(input.retrievedChunks)}`
        : '',
      'Return valid JSON with keys: rootCause (string), fixSteps (string[]), suggestedPatch (string).',
    ]
      .filter(Boolean)
      .join('\n\n');
  },

  generateTests(input: GenerateTestsInput): string {
    return [
      `Generate unit tests using ${input.framework} for ${input.filePath} (${input.repositoryFullName || 'project'}).`,
      `Code:\n\`\`\`\n${input.code.slice(0, 6000)}\n\`\`\``,
      'Return valid JSON with keys: testCode (string), coverageNotes (string[]).',
    ].join('\n\n');
  },

  generatePr(input: GeneratePrInput): string {
    return [
      `Generate a clear, concise GitHub Pull Request title and markdown description.`,
      `Repository: ${input.repositoryFullName}`,
      input.issueNumber ? `Fixes Issue: #${input.issueNumber}` : '',
      `Issue Title: ${input.issueTitle}`,
      `Changes Summary: ${input.changesSummary}`,
      input.testingNotes ? `Testing Notes: ${input.testingNotes}` : '',
      'Return valid JSON with keys: title (string), body (string), checklist (string[]).',
    ]
      .filter(Boolean)
      .join('\n\n');
  },
};
