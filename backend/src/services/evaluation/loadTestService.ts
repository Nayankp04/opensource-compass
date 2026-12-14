import crypto from 'crypto';
import http from 'http';
import { monitorEventLoopDelay } from 'perf_hooks';
import { createApp } from '../../app';
import { evaluationStore } from '../../repositories/evaluationStore';
import {
  LoadTestRunReport,
  LoadTestStageResult,
  SyntheticDatasetBundle,
} from '../../types/syntheticEvaluation';
import {
  BoundedConcurrencyQueue,
  ScalableTtlCache,
  SingleFlightCoalescer,
} from '../../utils/scalableCache';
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

export interface Scale100kStageReport {
  stageName: string;
  targetType: 'http-website-api' | 'agent-recommendation-pipeline';
  concurrency: number;
  requestsExecuted: number;
  succeeded: number;
  rateLimited429: number;
  failed5xxOrNet: number;
  errorRatePercent: number;
  durationMs: number;
  requestsPerSecond: number;
  avgLatencyMs: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  eventLoopLagP99Ms: number;
  peakHeapUsedMb: number;
  peakRssMb: number;
}

export interface Scale100kReport {
  runId: string;
  executedAt: string;
  mode: 'single-node-100k-simulation';
  totalHttpRequestsExecuted: number;
  totalAgentRequestsExecuted: number;
  overallHttpErrorRatePercent: number;
  overallAgentErrorRatePercent: number;
  peakHttpRps: number;
  peakAgentRps: number;
  agentCacheHitRatePercent: number;
  agentCoalescedWaiters: number;
  httpStages: Scale100kStageReport[];
  agentPipelineStage: Scale100kStageReport;
  note: string;
}

function sendLocalKeepAliveGet(
  agent: http.Agent,
  port: number,
  pathAndQuery: string,
  virtualUserId: string,
): Promise<{ statusCode: number; latencyMs: number }> {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path: pathAndQuery,
        method: 'GET',
        agent,
        headers: {
          'x-client-session': virtualUserId,
          Connection: 'keep-alive',
        },
        timeout: 15_000,
      },
      (res) => {
        res.on('data', () => {});
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode || 0,
            latencyMs: performance.now() - start,
          });
        });
      },
    );
    req.on('timeout', () => {
      req.destroy(new Error('HTTP request timeout'));
    });
    req.on('error', reject);
    req.end();
  });
}

/**
 * Executes a real 100,000-user simulated HTTP traffic test against the live Express
 * app + a 100,000-user agent scoring/RAG/caching pipeline stress pass.
 */
export async function run100kWebsiteScaleTest(
  bundle: SyntheticDatasetBundle,
  options: { totalHttpRequests?: number; totalAgentRequests?: number } = {},
): Promise<Scale100kReport> {
  const targetHttpTotal = options.totalHttpRequests ?? 100_000;
  const targetAgentTotal = options.totalAgentRequests ?? 100_000;

  indexSyntheticRepositoriesForRag(bundle.repositories.slice(0, 120));

  const app = createApp();
  const server = http.createServer(app);
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.maxRequestsPerSocket = 0;

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', 4096, () => resolve());
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 8081;

  const routesPool = [
    '/api/health',
    '/api/auth/status',
    '/api/evaluation/synthetic/overview',
    '/api/evaluation/synthetic/profiles?page=1&limit=10',
  ];

  const httpTiers = [
    { name: 'Wave 1 (100 concurrent users)', concurrency: 100, count: Math.round(targetHttpTotal * 0.1) },
    { name: 'Wave 2 (250 concurrent users)', concurrency: 250, count: Math.round(targetHttpTotal * 0.2) },
    { name: 'Wave 3 (500 concurrent users)', concurrency: 500, count: Math.round(targetHttpTotal * 0.3) },
    {
      name: 'Wave 4 (1000 concurrent users)',
      concurrency: 1000,
      count:
        targetHttpTotal -
        Math.round(targetHttpTotal * 0.1) -
        Math.round(targetHttpTotal * 0.2) -
        Math.round(targetHttpTotal * 0.3),
    },
  ];

  const agent = new http.Agent({
    keepAlive: true,
    maxSockets: 1200,
    maxFreeSockets: 512,
  });

  const httpStages: Scale100kStageReport[] = [];

  try {
    for (const tier of httpTiers) {
      const histogram = monitorEventLoopDelay({ resolution: 10 });
      histogram.enable();

      const latencies: number[] = [];
      let succeeded = 0;
      let rateLimited429 = 0;
      let failed5xxOrNet = 0;
      let peakHeap = 0;
      let peakRss = 0;
      let nextIdx = 0;

      const stageStart = performance.now();

      const worker = async () => {
        while (true) {
          const i = nextIdx;
          nextIdx += 1;
          if (i >= tier.count) return;

          const route = routesPool[i % routesPool.length];
          const vUser = `scale_user_${i % 100_000}`;

          try {
            const res = await sendLocalKeepAliveGet(agent, port, route, vUser);
            latencies.push(res.latencyMs);
            if (res.statusCode >= 200 && res.statusCode < 400) {
              succeeded += 1;
            } else if (res.statusCode === 429) {
              rateLimited429 += 1;
            } else {
              failed5xxOrNet += 1;
            }
          } catch {
            failed5xxOrNet += 1;
          }

          if (i % 500 === 0) {
            const mem = process.memoryUsage();
            peakHeap = Math.max(peakHeap, mem.heapUsed / (1024 * 1024));
            peakRss = Math.max(peakRss, mem.rss / (1024 * 1024));
          }
        }
      };

      await Promise.all(Array.from({ length: tier.concurrency }, () => worker()));

      const durationMs = Math.max(1, performance.now() - stageStart);
      histogram.disable();
      const memEnd = process.memoryUsage();
      peakHeap = Math.max(peakHeap, memEnd.heapUsed / (1024 * 1024));
      peakRss = Math.max(peakRss, memEnd.rss / (1024 * 1024));

      const sorted = [...latencies].sort((a, b) => a - b);
      const totalDone = succeeded + rateLimited429 + failed5xxOrNet;

      httpStages.push({
        stageName: tier.name,
        targetType: 'http-website-api',
        concurrency: tier.concurrency,
        requestsExecuted: totalDone,
        succeeded,
        rateLimited429,
        failed5xxOrNet,
        errorRatePercent:
          totalDone > 0 ? Math.round((failed5xxOrNet / totalDone) * 10000) / 100 : 0,
        durationMs: Math.round(durationMs * 100) / 100,
        requestsPerSecond: Math.round((totalDone / (durationMs / 1000)) * 100) / 100,
        avgLatencyMs:
          sorted.length > 0
            ? Math.round((sorted.reduce((a, b) => a + b, 0) / sorted.length) * 1000) / 1000
            : 0,
        p50LatencyMs: percentile(sorted, 50),
        p95LatencyMs: percentile(sorted, 95),
        p99LatencyMs: percentile(sorted, 99),
        eventLoopLagP99Ms: Math.round((histogram.percentile(99) / 1e6) * 100) / 100,
        peakHeapUsedMb: Math.round(peakHeap * 100) / 100,
        peakRssMb: Math.round(peakRss * 100) / 100,
      });
    }
  } finally {
    agent.destroy();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  // Stage B: 100,000-user simulated agent recommendation & cached MockAI workload
  const agentCache = new ScalableTtlCache<unknown>('agent-100k', 10_000, 120_000);
  const agentCoalescer = new SingleFlightCoalescer();
  const boundedQueue = new BoundedConcurrencyQueue(250, 5000);
  const mockProvider = new MockAIProvider();
  const repoPool = bundle.repositories.slice(0, 120).map((r) => ({
    syn: r,
    gh: toGitHubRepository(r),
  }));
  const devPool = bundle.profiles.map((p) => toDeveloperProfile(p));

  const agentHist = monitorEventLoopDelay({ resolution: 10 });
  agentHist.enable();
  const agentLatencies: number[] = [];
  let agentSucceeded = 0;
  let agentFailed = 0;
  let agentIdx = 0;
  let agentPeakHeap = 0;
  let agentPeakRss = 0;
  const agentStart = performance.now();

  const agentWorker = async () => {
    while (true) {
      const idx = agentIdx;
      agentIdx += 1;
      if (idx >= targetAgentTotal) return;

      const t0 = performance.now();
      try {
        await boundedQueue.run(async () => {
          const profile = devPool[idx % devPool.length];
          const repoPair = repoPool[idx % repoPool.length];
          const issueSyn = bundle.issues[idx % bundle.issues.length];
          const cacheKey = `${profile.experienceLevel}:${repoPair.syn.repositoryId}:${issueSyn.issueId % 400}`;

          const cached = agentCache.get(cacheKey);
          if (cached) return;

          await agentCoalescer.run(cacheKey, async () => {
            const scoredRepo = recommendationEngine.scoreRepository(repoPair.gh, profile);
            const scoredIssue = recommendationEngine.scoreIssue(
              toGitHubIssue(issueSyn, repoPair.syn),
              profile,
            );
            await mockProvider.generateText(
              `Agent plan for ${profile.githubUsername} on ${repoPair.gh.fullName}`,
            );
            const packed = { score: scoredRepo.matchScore, issueScore: scoredIssue.overallScore };
            agentCache.set(cacheKey, packed);
          });
        });
        agentSucceeded += 1;
      } catch {
        agentFailed += 1;
      } finally {
        agentLatencies.push(performance.now() - t0);
      }

      if (idx % 2000 === 0) {
        const mem = process.memoryUsage();
        agentPeakHeap = Math.max(agentPeakHeap, mem.heapUsed / (1024 * 1024));
        agentPeakRss = Math.max(agentPeakRss, mem.rss / (1024 * 1024));
      }
    }
  };

  await Promise.all(Array.from({ length: 500 }, () => agentWorker()));

  const agentDurationMs = Math.max(1, performance.now() - agentStart);
  agentHist.disable();
  const agentSorted = [...agentLatencies].sort((a, b) => a - b);
  const agentTotalDone = agentSucceeded + agentFailed;
  const cacheStats = agentCache.getStats();
  const coalescerStats = agentCoalescer.getStats();

  const agentPipelineStage: Scale100kStageReport = {
    stageName: '100K Multi-User Agent Pipeline (500 concurrent)',
    targetType: 'agent-recommendation-pipeline',
    concurrency: 500,
    requestsExecuted: agentTotalDone,
    succeeded: agentSucceeded,
    rateLimited429: 0,
    failed5xxOrNet: agentFailed,
    errorRatePercent:
      agentTotalDone > 0 ? Math.round((agentFailed / agentTotalDone) * 10000) / 100 : 0,
    durationMs: Math.round(agentDurationMs * 100) / 100,
    requestsPerSecond: Math.round((agentTotalDone / (agentDurationMs / 1000)) * 100) / 100,
    avgLatencyMs:
      agentSorted.length > 0
        ? Math.round((agentSorted.reduce((a, b) => a + b, 0) / agentSorted.length) * 1000) / 1000
        : 0,
    p50LatencyMs: percentile(agentSorted, 50),
    p95LatencyMs: percentile(agentSorted, 95),
    p99LatencyMs: percentile(agentSorted, 99),
    eventLoopLagP99Ms: Math.round((agentHist.percentile(99) / 1e6) * 100) / 100,
    peakHeapUsedMb: Math.round(agentPeakHeap * 100) / 100,
    peakRssMb: Math.round(agentPeakRss * 100) / 100,
  };

  const totalHttpRequestsExecuted = httpStages.reduce((a, s) => a + s.requestsExecuted, 0);
  const totalHttpFailed = httpStages.reduce((a, s) => a + s.failed5xxOrNet, 0);

  return {
    runId: `scale100k_${crypto.randomUUID().slice(0, 8)}`,
    executedAt: new Date().toISOString(),
    mode: 'single-node-100k-simulation',
    totalHttpRequestsExecuted,
    totalAgentRequestsExecuted: agentPipelineStage.requestsExecuted,
    overallHttpErrorRatePercent:
      totalHttpRequestsExecuted > 0
        ? Math.round((totalHttpFailed / totalHttpRequestsExecuted) * 10000) / 100
        : 0,
    overallAgentErrorRatePercent: agentPipelineStage.errorRatePercent,
    peakHttpRps: Math.max(...httpStages.map((s) => s.requestsPerSecond)),
    peakAgentRps: agentPipelineStage.requestsPerSecond,
    agentCacheHitRatePercent: cacheStats.hitRatePercent,
    agentCoalescedWaiters: coalescerStats.coalescedWaiters,
    httpStages,
    agentPipelineStage,
    note: 'Executed on single-node loopback Express HTTP server + bounded MockAI/recommendation pipeline (100,000 simulated virtual user sessions; distinct from multi-region cloud hosting or 100K simultaneous external GroqCloud API calls).',
  };
}
