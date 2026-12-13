import crypto from 'crypto';
import { evaluationStore } from '../../repositories/evaluationStore';
import {
  LoadTestRunReport,
  LoadTestStageResult,
  SyntheticDatasetBundle,
} from '../../types/syntheticEvaluation';
import { MockAIProvider } from '../ai/MockAIProvider';
import { recommendationEngine } from '../intelligence/recommendationEngine';
import { contextRetriever } from '../rag/contextRetriever';
import {
  indexSyntheticRepositoriesForRag,
  toDeveloperProfile,
  toGitHubIssue,
  toGitHubRepository,
} from './agentEvaluationRunner';

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[idx] * 1000) / 1000;
}

export async function runControlledLoadTest(
  bundle: SyntheticDatasetBundle,
  options: {
    concurrencyLevels?: number[];
    requestsPerStageMultiplier?: number;
    maxErrorRatePercent?: number;
    maxHeapMb?: number;
  } = {},
): Promise<LoadTestRunReport> {
  const levels = options.concurrencyLevels?.length
    ? options.concurrencyLevels
    : [10, 25, 50, 100];
  const multiplier = Math.max(1, Math.min(options.requestsPerStageMultiplier ?? 3, 6));
  const maxErrorRatePercent = options.maxErrorRatePercent ?? 25;
  const maxHeapMb = options.maxHeapMb ?? 1500;

  indexSyntheticRepositoriesForRag(bundle.repositories.slice(0, 120));
  const mockProvider = new MockAIProvider();
  const repoMap = new Map(bundle.repositories.map((r) => [r.repositoryId, r]));
  const stages: LoadTestStageResult[] = [];
  let abortAllRemaining = false;

  for (const concurrency of levels) {
    if (abortAllRemaining) break;

    const totalRequests = concurrency * multiplier;
    const latencies: number[] = [];
    const dbLatencies: number[] = [];
    let completedRequests = 0;
    let failedRequests = 0;
    let stoppedEarly = false;
    let stopReason: string | undefined;

    const cpuBefore = process.cpuUsage();
    const stageStart = performance.now();
    let nextIdx = 0;

    const worker = async () => {
      while (true) {
        const myIdx = nextIdx;
        nextIdx += 1;
        if (myIdx >= totalRequests || stoppedEarly) return;

        const heapMb = process.memoryUsage().heapUsed / (1024 * 1024);
        if (heapMb > maxHeapMb) {
          stoppedEarly = true;
          stopReason = `Heap memory reached ${Math.round(heapMb)} MB (limit ${maxHeapMb} MB)`;
          return;
        }

        const reqStart = performance.now();
        try {
          const synProfile = bundle.profiles[myIdx % bundle.profiles.length];
          const synRepo = bundle.repositories[myIdx % Math.min(120, bundle.repositories.length)];
          const synIssue = bundle.issues[(myIdx * 7) % bundle.issues.length];
          const issueParentRepo = repoMap.get(synIssue.repositoryId) || synRepo;

          const devProfile = toDeveloperProfile(synProfile);
          recommendationEngine.scoreRepository(toGitHubRepository(synRepo), devProfile);
          recommendationEngine.scoreIssue(toGitHubIssue(synIssue, issueParentRepo), devProfile);

          await contextRetriever.searchRepositoryContext(
            synRepo.fullName,
            `${synIssue.title} ${synRepo.frameworks.join(' ')}`,
            3,
          );
          await mockProvider.generateText(
            `Offline infrastructure load test prompt for ${synRepo.fullName} #${synIssue.issueNumber}`,
          );

          // Measure actual isolated evaluationStore read latency
          const dbStart = performance.now();
          await evaluationStore.listDatasets();
          dbLatencies.push(performance.now() - dbStart);

          completedRequests += 1;
        } catch {
          failedRequests += 1;
        } finally {
          latencies.push(performance.now() - reqStart);
        }

        const totalDone = completedRequests + failedRequests;
        if (totalDone >= 10 && (failedRequests / totalDone) * 100 > maxErrorRatePercent) {
          stoppedEarly = true;
          stopReason = `Error rate exceeded ${maxErrorRatePercent}% threshold`;
          abortAllRemaining = true;
          return;
        }
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    const durationMs = Math.max(1, performance.now() - stageStart);
    const cpuAfter = process.cpuUsage(cpuBefore);
    const mem = process.memoryUsage();
    const sortedLatencies = [...latencies].sort((a, b) => a - b);
    const totalDone = completedRequests + failedRequests;
    const errorRate = totalDone > 0 ? Math.round((failedRequests / totalDone) * 10000) / 100 : 0;

    stages.push({
      concurrency,
      totalRequests: totalDone,
      completedRequests,
      failedRequests,
      stoppedEarly,
      stopReason,
      durationMs: Math.round(durationMs * 100) / 100,
      requestsPerSecond: Math.round((totalDone / (durationMs / 1000)) * 100) / 100,
      avgLatencyMs:
        sortedLatencies.length > 0
          ? Math.round(
              (sortedLatencies.reduce((a, b) => a + b, 0) / sortedLatencies.length) * 1000,
            ) / 1000
          : 0,
      p50LatencyMs: percentile(sortedLatencies, 50),
      p95LatencyMs: percentile(sortedLatencies, 95),
      p99LatencyMs: percentile(sortedLatencies, 99),
      errorRate,
      cpuUserMs: Math.round((cpuAfter.user / 1000) * 100) / 100,
      cpuSystemMs: Math.round((cpuAfter.system / 1000) * 100) / 100,
      memoryRssMb: Math.round((mem.rss / (1024 * 1024)) * 100) / 100,
      heapUsedMb: Math.round((mem.heapUsed / (1024 * 1024)) * 100) / 100,
      avgDbResponseTimeMs:
        dbLatencies.length > 0
          ? Math.round((dbLatencies.reduce((a, b) => a + b, 0) / dbLatencies.length) * 1000) / 1000
          : 0,
    });
  }

  return {
    runId: `load_${crypto.randomUUID().slice(0, 8)}`,
    mode: 'offline-mock-infrastructure',
    executedAt: new Date().toISOString(),
    stages,
    note: 'Controlled offline infrastructure load test using MockAIProvider, bounded worker concurrency, recommendationEngine, contextRetriever, and evaluationStore (distinct from live GroqCloud LLM evaluation).',
  };
}
