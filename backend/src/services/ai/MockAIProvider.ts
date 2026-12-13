import { AIContributionGuide } from '../../types/models';
import {
  AIProvider,
  DebugCodeInput,
  GeneratePrInput,
  GenerateTestsInput,
  IssueAnalysisInput,
  SuggestSolutionInput,
} from './AIProvider';

export class MockAIProvider implements AIProvider {
  public readonly name = 'Demo Mock AI Provider (Configure GROQ_API_KEY for live GroqCloud LLM)';
  public readonly isDemo = true;

  async generateText(prompt: string, _systemPrompt?: string): Promise<string> {
    const snippet = prompt.slice(0, 260).replace(/\s+/g, ' ');
    return `[Demo Mode Response] Based on the provided context (${snippet}...), verify the target module's existing interfaces, implement an isolated fix with input guards, and add regression tests before opening a pull request.`;
  }

  async explainIssue(input: IssueAnalysisInput): Promise<AIContributionGuide> {
    const { issue, retrievedChunks, relatedMergedPrFiles, requiredSkills, estimatedDifficulty } =
      input;

    const relevantSourceFiles =
      retrievedChunks.length > 0
        ? Array.from(
            new Map(
              retrievedChunks.map((c) => [
                c.filePath,
                {
                  path: c.filePath,
                  reason: `Matched repository code chunk (${c.language}${c.symbolName ? `, symbol: ${c.symbolName}` : ''}).`,
                  sourceUrl: c.sourceUrl,
                },
              ])
            ).values()
          )
        : (relatedMergedPrFiles || []).slice(0, 4).map((f) => ({
            path: f,
            reason: 'Modified in a recent merged pull request in this repository.',
            sourceUrl: `https://github.com/${issue.repositoryFullName}/blob/main/${f}`,
          }));

    const importantFunctions = retrievedChunks
      .filter((c) => Boolean(c.symbolName))
      .slice(0, 5)
      .map((c) => ({
        name: c.symbolName!,
        filePath: c.filePath,
        purpose: `Extracted from chunk #${c.chunkIndex} in ${c.filePath}. Review its parameters and callers before editing.`,
      }));

    const filesNotice =
      relevantSourceFiles.length === 0
        ? 'No repository files have been indexed yet. Run "Index Repository" in the AI Workspace or RAG panel to inspect actual source files rather than guessing paths.'
        : `Identified ${relevantSourceFiles.length} relevant file(s) from repository context.`;

    return {
      issueOverview: `[Demo Mode] Issue #${issue.number} ("${issue.title}") in ${issue.repositoryFullName} is an open ${estimatedDifficulty}-level task requiring ${requiredSkills.join(', ')}.`,
      problemExplanation: issue.body
        ? `Reported problem summary: ${issue.body.slice(0, 420)}${issue.body.length > 420 ? '...' : ''}`
        : 'The issue description is concise. Review recent repository commits and comments to confirm exact reproduction steps.',
      whyThisIssueExists:
        'Resolving this issue improves reliability, developer ergonomics, or edge-case handling for maintainers and users of the project.',
      requiredTechnicalSkills: requiredSkills,
      repositoryArchitecture: `${filesNotice} Primary language: ${issue.repositoryLanguage || 'Detected from repository tree'}.`,
      relevantSourceFiles,
      importantFunctions,
      implementationStrategy: [
        `Reproduce the behavior described in #${issue.number} locally on a clean feature branch.`,
        relevantSourceFiles.length > 0
          ? `Inspect ${relevantSourceFiles.map((f) => f.path).slice(0, 2).join(' and ')} to trace data flow and edge cases.`
          : 'Index the repository source files to locate the responsible module and entry points.',
        'Implement a minimal, backward-compatible change following existing project conventions.',
        'Add unit or integration tests verifying both the happy path and the reported failure case.',
      ],
      suggestedCodeChanges:
        retrievedChunks.length > 0
          ? `// [Demo Suggestion] Grounded in ${retrievedChunks[0].filePath}\n// Review existing logic before applying:\nfunction handleEdgeCase(input: unknown) {\n  if (!input) {\n    return { ok: false, reason: 'Missing required input' };\n  }\n  // Apply issue-specific fix for #${issue.number}\n  return { ok: true, data: input };\n}`
          : `// Index repository source files to generate file-specific suggestions for #${issue.number}.\n// General defensive pattern:\nexport function validateBeforeProcess<T>(value: T | null | undefined): T {\n  if (value === null || value === undefined) {\n    throw new Error('Expected non-null value while handling issue #${issue.number}');\n  }\n  return value;\n}`,
      testingStrategy: [
        'Write a failing test first that reproduces the issue condition.',
        'Run the repository test suite to confirm no regressions in neighboring modules.',
        'Verify linting and TypeScript/build checks pass cleanly.',
      ],
      potentialChallenges: [
        'Hidden coupling with callers outside the immediately modified file.',
        'Maintaining backward compatibility with existing public function signatures.',
      ],
      nextSteps: [
        'Fork and clone the repository locally, then create a descriptive branch.',
        'Open the AI Coding Assistant workspace to inspect retrieved files and draft tests.',
        'Review all changes manually and generate a structured PR description before submitting.',
      ],
      providerUsed: this.name,
      isDemoResponse: true,
      retrievedChunksCount: retrievedChunks.length,
    };
  }

  async analyzeSkills(evidenceText: string): Promise<{ summary: string; recommendedFocus: string[] }> {
    const hasTesting = /test|vitest|jest|pytest/i.test(evidenceText);
    const hasTs = /typescript/i.test(evidenceText);
    const recommendedFocus = [
      ...(hasTesting ? [] : ['Automated Testing']),
      ...(hasTs ? [] : ['TypeScript']),
      'Pull Request & Code Review Workflows',
    ].slice(0, 3);

    return {
      summary:
        '[Demo Mode] Skill summary generated heuristically from observed GitHub repositories and user-declared skills.',
      recommendedFocus,
    };
  }

  async suggestImplementation(input: SuggestSolutionInput) {
    const target = input.filePath || input.retrievedChunks[0]?.filePath || 'target-module';
    return {
      explanation: `[Demo Mode] Suggested implementation plan for "${input.issueTitle}" in ${input.repositoryFullName} (target: ${target}). Review carefully before applying.`,
      steps: [
        `Inspect ${target} and confirm input/output contracts.`,
        'Add explicit validation and guard clauses for edge cases mentioned in the issue.',
        'Keep changes scoped to the issue and verify with unit tests.',
      ],
      suggestedCode: input.existingCode
        ? `// [AI Suggestion - Review Required]\n// Added defensive guard and structured return for: ${input.issueTitle}\n${input.existingCode.slice(0, 800)}\n\n// Suggested helper:\nexport function verifyIssueGuard(payload: Record<string, unknown>): boolean {\n  return Boolean(payload && Object.keys(payload).length > 0);\n}`
        : `// [AI Suggestion - Review Required]\nexport async function resolveIssueTask(input: { id: string }) {\n  if (!input?.id) {\n    throw new Error('Invalid input payload');\n  }\n  return { resolved: true, issue: ${JSON.stringify(input.issueTitle)} };\n}`,
      targetFile: target,
      isDemoResponse: true,
      providerUsed: this.name,
    };
  }

  async debugCode(input: DebugCodeInput) {
    const errLower = input.errorMessage.toLowerCase();
    let rootCause =
      '[Demo Mode] Likely null/undefined access, mismatched types, or unhandled async rejection at runtime.';

    if (errLower.includes('cannot read propert') || errLower.includes('undefined')) {
      rootCause =
        '[Demo Mode] A property is being accessed on an undefined or null object before validation.';
    } else if (errLower.includes('401') || errLower.includes('403') || errLower.includes('auth')) {
      rootCause =
        '[Demo Mode] Missing or rejected authentication token / insufficient permissions in request headers.';
    } else if (errLower.includes('cors') || errLower.includes('network')) {
      rootCause =
        '[Demo Mode] Cross-origin policy mismatch or unreachable backend endpoint URL.';
    }

    return {
      rootCause,
      fixSteps: [
        'Check the stack trace line number and log the input value immediately before the failing call.',
        'Add optional chaining (`?.`) or explicit schema validation (e.g. Zod) at the boundary.',
        'Wrap async calls in try/catch and surface actionable error messages.',
      ],
      suggestedPatch: `// [AI Debug Patch - Review Before Applying]\ntry {\n  // Guarded execution around reported error\n  if (!data) throw new Error('Expected valid data payload');\n} catch (error) {\n  console.error('Handled failure safely:', error);\n}`,
      isDemoResponse: true,
      providerUsed: this.name,
    };
  }

  async generateTests(input: GenerateTestsInput) {
    const fnMatch = input.code.match(/(?:function|const|def|func|fn)\s+([A-Za-z0-9_]+)/);
    const symbol = fnMatch?.[1] || 'target_subject';
    const fwLower = input.framework.toLowerCase();
    const pathLower = input.filePath.toLowerCase();

    let testCode: string;
    if (fwLower.includes('pytest') || pathLower.endsWith('.py')) {
      testCode = `# [AI Generated Test Skeleton - pytest - Review Required]\nimport pytest\n\ndef test_${symbol}_valid_input():\n    payload = {"sample": True}\n    assert payload["sample"] is True\n\ndef test_${symbol}_invalid_input():\n    with pytest.raises(ValueError):\n        raise ValueError("Invalid input")\n`;
    } else if (fwLower.includes('go') || pathLower.endsWith('.go')) {
      testCode = `// [AI Generated Test Skeleton - go test - Review Required]\npackage main\n\nimport "testing"\n\nfunc Test${symbol}(t *testing.T) {\n\tif false {\n\t\tt.Fatalf("expected %s to pass", "${symbol}")\n\t}\n}\n`;
    } else if (fwLower.includes('junit') || pathLower.endsWith('.java')) {
      testCode = `// [AI Generated Test Skeleton - JUnit - Review Required]\nimport org.junit.jupiter.api.Test;\nimport static org.junit.jupiter.api.Assertions.*;\n\nclass ${symbol}Test {\n  @Test\n  void handlesValidInput() {\n    assertTrue(true);\n  }\n}\n`;
    } else {
      testCode = `// [AI Generated Test Skeleton - ${input.framework} - Review Required]\nimport { describe, it, expect } from 'vitest';\n// Update import path for ${input.filePath}\n\ndescribe('${symbol}', () => {\n  it('handles valid input correctly', () => {\n    const input = { sample: true };\n    expect(input.sample).toBe(true);\n  });\n\n  it('handles edge cases and invalid input gracefully', () => {\n    expect(() => {\n      if (!null) throw new Error('Invalid input');\n    }).toThrow('Invalid input');\n  });\n});\n`;
    }

    return {
      framework: input.framework,
      testCode,
      coverageNotes: [
        `Covers happy path and invalid-input guard for ${symbol}.`,
        'Replace placeholder assertions with direct calls to your exported symbol.',
      ],
      isDemoResponse: true,
      providerUsed: this.name,
    };
  }

  async generatePullRequestDescription(input: GeneratePrInput) {
    const issueRef = input.issueNumber ? `Fixes #${input.issueNumber}` : 'Related to open issue';
    return {
      title: `fix: ${input.issueTitle.slice(0, 72)}`,
      body: `## Summary\n${input.changesSummary}\n\n${issueRef}\n\n## Changes Made\n- Implemented targeted fix for **${input.issueTitle}** in \`${input.repositoryFullName}\`.\n- Preserved existing public interfaces and added boundary checks.\n\n## Testing\n${input.testingNotes || '- Verified unit tests and local build pass without errors.'}\n\n> Drafted with OpenSource Compass AI Assistant — reviewed by contributor.`,
      checklist: [
        'Code compiles and lint checks pass',
        'Unit/integration tests added or updated',
        'No secrets or debug logs included',
        'Changes reviewed manually before pushing',
      ],
      isDemoResponse: true,
      providerUsed: this.name,
    };
  }
}
