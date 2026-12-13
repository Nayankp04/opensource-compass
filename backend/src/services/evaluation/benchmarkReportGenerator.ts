import {
  AgentEvaluationRunReport,
  LiveLlmAndGitHubReport,
  LoadTestRunReport,
  SyntheticDatasetStatistics,
} from '../../types/syntheticEvaluation';

function fmt(n: number | null | undefined, suffix = ''): string {
  if (n === null || n === undefined) return 'N/A (no ground truth)';
  return `${n}${suffix}`;
}

export function generateBenchmarkMarkdownReport(params: {
  stats: SyntheticDatasetStatistics | null;
  baseline: AgentEvaluationRunReport | null;
  retest: AgentEvaluationRunReport | null;
  liveLlm: LiveLlmAndGitHubReport | null;
  loadTest: LoadTestRunReport | null;
}): string {
  const { stats, baseline, retest, liveLlm, loadTest } = params;
  const lines: string[] = [];

  lines.push('# OpenSource Compass — Large-Scale Synthetic Evaluation & Benchmark Report');
  lines.push('');
  lines.push(`Generated at: ${new Date().toISOString()}`);
  lines.push('');

  lines.push('## 1. Synthetic Dataset Summary');
  if (stats) {
    lines.push(`- **Data Source Tag**: \`data_source = "${stats.data_source}"\` (all mock identifiers use \`mock://repo/...\`, zero real GitHub URLs)`);
    lines.push(`- **Reproducible Seed**: \`${stats.seed}\``);
    lines.push(`- **Developer Profiles**: ${stats.counts.profiles.toLocaleString()} (Uniqueness Verified: ${stats.uniquenessVerified ? 'Yes' : 'No'}; Incomplete: ${stats.profileStats.incompleteProfiles}; Contradictory: ${stats.profileStats.contradictoryProfiles})`);
    lines.push(`- **Synthetic Repositories**: ${stats.counts.repositories.toLocaleString()} (Missing Docs: ${stats.repositoryStats.missingDocumentation}; Missing README: ${stats.repositoryStats.missingReadme})`);
    lines.push(`- **Synthetic Issues**: ${stats.counts.issues.toLocaleString()} (Open: ${stats.issueStats.openCount}; Closed: ${stats.issueStats.closedCount}; Duplicates: ${stats.issueStats.duplicateCount}; Misleading Labels: ${stats.issueStats.misleadingLabelCount}; Invalid File Refs: ${stats.issueStats.invalidFileRefCount}; Prompt Injections: ${stats.issueStats.promptInjectionCount})`);
    lines.push(`- **Evaluation Scenarios**: ${stats.counts.scenarios.toLocaleString()} across 16 categories`);
  } else {
    lines.push('- Dataset not yet generated.');
  }
  lines.push('');

  lines.push('## 2. Actual Agent Evaluation Results (Baseline vs Post-Fix Retest)');
  if (baseline || retest) {
    lines.push('| Metric | Baseline (Before Fixes) | Retest (After Fixes) |');
    lines.push('| --- | ---: | ---: |');
    lines.push(`| Scenarios Executed | ${baseline?.executed ?? '—'} | ${retest?.executed ?? '—'} |`);
    lines.push(`| Passed | ${baseline?.passed ?? '—'} | ${retest?.passed ?? '—'} |`);
    lines.push(`| Failed | ${baseline?.failed ?? '—'} | ${retest?.failed ?? '—'} |`);
    lines.push(`| Skipped | ${baseline?.skipped ?? '—'} | ${retest?.skipped ?? '—'} |`);
    lines.push(`| Test Pass Rate | ${fmt(baseline?.metrics.testPassRate, '%')} | ${fmt(retest?.metrics.testPassRate, '%')} |`);
    lines.push(`| Precision@5 | ${fmt(baseline?.metrics.precisionAt5)} | ${fmt(retest?.metrics.precisionAt5)} |`);
    lines.push(`| Recall@5 | ${fmt(baseline?.metrics.recallAt5)} | ${fmt(retest?.metrics.recallAt5)} |`);
    lines.push(`| NDCG@5 | ${fmt(baseline?.metrics.ndcgAt5)} | ${fmt(retest?.metrics.ndcgAt5)} |`);
    lines.push(`| Recommendation Relevance | ${fmt(baseline?.metrics.recommendationRelevance)} | ${fmt(retest?.metrics.recommendationRelevance)} |`);
    lines.push(`| Difficulty Accuracy | ${fmt(baseline?.metrics.difficultyClassificationAccuracy)} | ${fmt(retest?.metrics.difficultyClassificationAccuracy)} |`);
    lines.push(`| Verified File Path Accuracy | ${fmt(baseline?.metrics.verifiedFilePathAccuracy)} | ${fmt(retest?.metrics.verifiedFilePathAccuracy)} |`);
    lines.push(`| Unsupported Claim Rate | ${fmt(baseline?.metrics.unsupportedClaimRate)} | ${fmt(retest?.metrics.unsupportedClaimRate)} |`);
    lines.push(`| Avg / P95 / P99 Latency (ms) | ${baseline ? `${baseline.metrics.avgLatencyMs} / ${baseline.metrics.p95LatencyMs} / ${baseline.metrics.p99LatencyMs}` : '—'} | ${retest ? `${retest.metrics.avgLatencyMs} / ${retest.metrics.p95LatencyMs} / ${retest.metrics.p99LatencyMs}` : '—'} |`);
  }
  lines.push('');

  if (retest) {
    lines.push('### Per-Category Breakdown (Latest Retest)');
    lines.push('| Category | Executed | Passed | Failed | Pass Rate |');
    lines.push('| --- | ---: | ---: | ---: | ---: |');
    for (const c of retest.byCategory) {
      lines.push(`| ${c.category} | ${c.executed} | ${c.passed} | ${c.failed} | ${c.passRate}% |`);
    }
    lines.push('');
  }

  lines.push('## 3. Live GroqCloud LLM & Real Public GitHub Evaluation');
  if (liveLlm) {
    lines.push(`- **Model**: \`${liveLlm.model}\``);
    lines.push(`- **Synthetic Scenarios (Live LLM)**: ${liveLlm.syntheticPassed}/${liveLlm.syntheticScenariosExecuted} passed`);
    lines.push(`- **Real Public GitHub Repos**: ${liveLlm.realGitHubPassed}/${liveLlm.realGitHubReposExecuted} passed`);
    lines.push(`- **Verified File Path Accuracy**: ${fmt(liveLlm.verifiedFilePathAccuracy)}`);
    lines.push(`- **Unsupported Claim Rate**: ${fmt(liveLlm.unsupportedClaimRate)}`);
    lines.push(`- **Avg / P95 Latency**: ${liveLlm.avgLatencyMs} ms / ${liveLlm.p95LatencyMs} ms`);
    if (liveLlm.errors.length > 0) {
      lines.push(`- **Errors Encountered (${liveLlm.errors.length})**: ${liveLlm.errors.slice(0, 5).join('; ')}`);
    }
  } else {
    lines.push('- Live GroqCloud + GitHub evaluation has not been executed yet.');
  }
  lines.push('');

  lines.push('## 4. Controlled Offline Infrastructure Load Test');
  if (loadTest) {
    lines.push(`- **Mode**: \`${loadTest.mode}\` (uses \`MockAIProvider\`, distinct from live GroqCloud evaluation)`);
    lines.push('| Concurrency | Requests | RPS | Avg (ms) | P50 (ms) | P95 (ms) | P99 (ms) | DB Avg (ms) | Error Rate | Heap (MB) |');
    lines.push('| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
    for (const s of loadTest.stages) {
      lines.push(`| ${s.concurrency} | ${s.totalRequests} | ${s.requestsPerSecond} | ${s.avgLatencyMs} | ${s.p50LatencyMs} | ${s.p95LatencyMs} | ${s.p99LatencyMs} | ${s.avgDbResponseTimeMs} | ${s.errorRate}% | ${s.heapUsedMb} |`);
    }
  } else {
    lines.push('- Load test has not been executed yet.');
  }
  lines.push('');

  lines.push('## 5. Identified Weaknesses & Fixes Implemented');
  if (baseline && baseline.identifiedWeaknesses.length > 0) {
    lines.push('### Weaknesses Identified in Baseline');
    for (const w of baseline.identifiedWeaknesses) {
      lines.push(`- ${w}`);
    }
    lines.push('');
  }
  lines.push('### Fixes Implemented in Production Agent');
  lines.push('- Penalized and flagged `closed`, `duplicate`, `wontfix`, two-level stretch (`expGap >= 2`), and vague/unactionable issues while enforcing primary-language vs. mismatch hierarchy in `recommendationEngine.ts`.');
  lines.push('- Discounted misleading `"good first issue"` labels when advanced concurrency/architecture indicators are present in `complexityAnalyzer.ts` and surfaced `labelCaution`.');
  lines.push('- Added repository file-tree verification in `recommendationEngine.ts` to flag nonexistent/unverified file references (`unverifiedFileRefs`).');
  lines.push('- Added contradictory-profile detection and incomplete-profile/missing-docs detection in `readinessAssessor.ts`.');
  lines.push('- Integrated `learningGoals` matching and primary language alignment into `recommendationEngine.ts`.');
  lines.push('- Added exact-path and `testing` keyword reranking boosts in `lexicalRetriever.ts` and `contextRetriever.ts`.');
  lines.push('- Added full repository tree path tracking in `vectorStoreProvider.ts` + `repositoryIndexer.ts`, plus pre-LLM path auditing, truncated-path repair, Critique-and-Refine self-correction, and deterministic hallucination safety net in `responseGrounding.ts` and `AIOrchestrator.ts`.');
  lines.push('- Wrapped `evaluationStore.ts` persistence methods with `withFirestoreFallback` to eliminate concurrent `PERMISSION_DENIED` failures.');
  lines.push('');

  if (retest && retest.identifiedWeaknesses.length > 0) {
    lines.push('### Remaining Failed Scenarios After Retest');
    for (const w of retest.identifiedWeaknesses) {
      lines.push(`- ${w}`);
    }
  }

  return lines.join('\n');
}
