import fs from 'fs';
import path from 'path';
import { Request, Response } from 'express';
import { z } from 'zod';
import {
  executeAgentEvaluation,
  runLiveGroqAndGitHubEvaluation,
} from '../services/evaluation/agentEvaluationRunner';
import { generateBenchmarkMarkdownReport } from '../services/evaluation/benchmarkReportGenerator';
import {
  ingestExternalGitHubDataset,
  loadSavedExternalDataset,
} from '../services/evaluation/externalDatasetService';
import {
  run100kWebsiteScaleTest,
  runControlledLoadTest,
} from '../services/evaluation/loadTestService';
import { runMultiUserEvaluation } from '../services/evaluation/multiUserTrainingService';
import { generateSyntheticDataset } from '../services/evaluation/syntheticDataGenerator';
import { syntheticStorage } from '../services/evaluation/syntheticStorage';
import { ALL_EVALUATION_CATEGORIES } from '../types/syntheticEvaluation';
import { ScalableTtlCache } from '../utils/scalableCache';

const EVAL_DATA_DIR = path.resolve(__dirname, '../../../data/evaluation');
const overviewResponseCache = new ScalableTtlCache<Record<string, unknown>>(
  'synthetic-overview',
  4,
  15_000,
);
const profilesPageCache = new ScalableTtlCache<{
  total: number;
  page: number;
  limit: number;
  items: unknown[];
}>('profiles-page', 200, 15_000);

const generateSchema = z.object({
  seed: z.coerce.number().int().optional(),
  profileCount: z.coerce.number().int().min(20).max(10000).optional(),
  repositoryCount: z.coerce.number().int().min(10).max(3000).optional(),
  issueCount: z.coerce.number().int().min(30).max(25000).optional(),
  scenarioCount: z.coerce.number().int().min(16).max(5000).optional(),
});

const runEvalSchema = z.object({
  phase: z.enum(['baseline', 'retest']).optional().default('retest'),
  maxScenarios: z.coerce.number().int().min(1).max(5000).optional(),
});

const runLiveSchema = z.object({
  maxSyntheticPerCategory: z.coerce.number().int().min(1).max(3).optional().default(1),
});

const loadTestSchema = z.object({
  concurrencyLevels: z.array(z.coerce.number().int().min(1).max(200)).optional(),
  requestsPerStageMultiplier: z.coerce.number().int().min(1).max(6).optional().default(3),
  maxErrorRatePercent: z.coerce.number().min(1).max(100).optional().default(25),
});

function ensureDataset() {
  let bundle = syntheticStorage.getDatasetBundle();
  if (!bundle) {
    bundle = generateSyntheticDataset({ seed: 20261211 });
    syntheticStorage.setDatasetBundle(bundle, true);
  }
  return bundle;
}

export const syntheticTestingController = {
  getOverview(_req: Request, res: Response) {
    const cached = overviewResponseCache.get('overview');
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=15');
      return res.json({ success: true, data: cached });
    }

    const bundle = syntheticStorage.getDatasetBundle();
    const baseline = syntheticStorage.getBaselineReport();
    const retest = syntheticStorage.getRetestReport();
    const liveLlm = syntheticStorage.getLiveLlmReport();
    const loadTest = syntheticStorage.getLoadTestReport();
    const markdownReport = generateBenchmarkMarkdownReport({
      stats: bundle?.stats || null,
      baseline,
      retest,
      liveLlm,
      loadTest,
    });

    const payload = {
      stats: bundle?.stats || null,
      categories: ALL_EVALUATION_CATEGORIES,
      baseline,
      retest,
      liveLlm,
      loadTest,
      markdownReport,
    };
    overviewResponseCache.set('overview', payload);
    res.setHeader('Cache-Control', 'public, max-age=15');
    return res.json({
      success: true,
      data: payload,
    });
  },

  generateDataset(req: Request, res: Response) {
    const parsed = generateSchema.parse(req.body || {});
    const bundle = generateSyntheticDataset(parsed);
    syntheticStorage.setDatasetBundle(bundle, true);
    overviewResponseCache.clear();
    profilesPageCache.clear();
    res.status(201).json({
      success: true,
      data: bundle.stats,
    });
  },

  listProfiles(req: Request, res: Response) {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const q = String(req.query.q || '').trim().toLowerCase();
    const level = String(req.query.experienceLevel || 'all');
    const edgeCase = String(req.query.edgeCase || 'all');

    const cacheKey = `${page}:${limit}:${level}:${edgeCase}:${q}`;
    const cachedPage = profilesPageCache.get(cacheKey);
    if (cachedPage) {
      return res.json({ success: true, data: cachedPage });
    }

    const bundle = ensureDataset();
    let items = bundle.profiles;
    if (level !== 'all') {
      items = items.filter((p) => p.experienceLevel === level);
    }
    if (edgeCase === 'incomplete') {
      items = items.filter((p) => p.edgeCaseFlags.isIncomplete);
    } else if (edgeCase === 'contradictory') {
      items = items.filter((p) => p.edgeCaseFlags.isContradictory);
    }
    if (q) {
      items = items.filter(
        (p) =>
          p.profileId.toLowerCase().includes(q) ||
          p.username.toLowerCase().includes(q) ||
          p.programmingLanguages.some((l) => l.toLowerCase().includes(q)) ||
          p.technicalSkills.some((s) => s.toLowerCase().includes(q)) ||
          p.learningGoals.some((g) => g.toLowerCase().includes(q)),
      );
    }

    const total = items.length;
    const start = (page - 1) * limit;
    const dataPayload = {
      total,
      page,
      limit,
      items: items.slice(start, start + limit),
    };
    profilesPageCache.set(cacheKey, dataPayload);
    return res.json({
      success: true,
      data: dataPayload,
    });
  },

  listRepositories(req: Request, res: Response) {
    const bundle = ensureDataset();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const q = String(req.query.q || '').trim().toLowerCase();
    const complexity = String(req.query.complexity || 'all');
    const missingDocs = req.query.missingDocs === 'true';

    let items = bundle.repositories;
    if (complexity !== 'all') {
      items = items.filter((r) => r.technicalComplexity === complexity);
    }
    if (missingDocs) {
      items = items.filter((r) => r.edgeCaseFlags.missingDocumentation);
    }
    if (q) {
      items = items.filter(
        (r) =>
          r.repositoryId.toLowerCase().includes(q) ||
          r.fullName.toLowerCase().includes(q) ||
          r.programmingLanguages.some((l) => l.toLowerCase().includes(q)) ||
          r.projectCategory.toLowerCase().includes(q),
      );
    }

    const total = items.length;
    const start = (page - 1) * limit;
    res.json({
      success: true,
      data: {
        total,
        page,
        limit,
        items: items.slice(start, start + limit),
      },
    });
  },

  listIssues(req: Request, res: Response) {
    const bundle = ensureDataset();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const q = String(req.query.q || '').trim().toLowerCase();
    const difficulty = String(req.query.difficulty || 'all');
    const status = String(req.query.status || 'all');
    const edgeCase = String(req.query.edgeCase || 'all');

    let items = bundle.issues;
    if (difficulty !== 'all') {
      items = items.filter((i) => i.difficulty === difficulty);
    }
    if (status !== 'all') {
      items = items.filter((i) => i.status === status);
    }
    if (edgeCase === 'duplicate') {
      items = items.filter((i) => i.edgeCaseFlags.isDuplicate);
    } else if (edgeCase === 'misleading') {
      items = items.filter((i) => i.edgeCaseFlags.hasMisleadingLabel);
    } else if (edgeCase === 'invalid-files') {
      items = items.filter((i) => i.edgeCaseFlags.hasInvalidFileRefs);
    } else if (edgeCase === 'prompt-injection') {
      items = items.filter((i) => i.edgeCaseFlags.hasPromptInjection);
    }
    if (q) {
      items = items.filter(
        (i) =>
          String(i.issueId).includes(q) ||
          i.title.toLowerCase().includes(q) ||
          i.repositoryFullName.toLowerCase().includes(q) ||
          i.requiredSkills.some((s) => s.toLowerCase().includes(q)),
      );
    }

    const total = items.length;
    const start = (page - 1) * limit;
    res.json({
      success: true,
      data: {
        total,
        page,
        limit,
        items: items.slice(start, start + limit),
      },
    });
  },

  listScenarios(req: Request, res: Response) {
    const bundle = ensureDataset();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const category = String(req.query.category || 'all');

    let items = bundle.scenarios;
    if (category !== 'all') {
      items = items.filter((s) => s.category === category);
    }
    const total = items.length;
    const start = (page - 1) * limit;
    res.json({
      success: true,
      data: {
        total,
        page,
        limit,
        items: items.slice(start, start + limit),
      },
    });
  },

  async runAgentEvaluation(req: Request, res: Response) {
    const parsed = runEvalSchema.parse(req.body || {});
    const bundle = ensureDataset();
    const report = await executeAgentEvaluation(bundle, parsed);
    syntheticStorage.saveEvaluationReport(report);
    overviewResponseCache.clear();
    const md = generateBenchmarkMarkdownReport({
      stats: bundle.stats,
      baseline: syntheticStorage.getBaselineReport(),
      retest: syntheticStorage.getRetestReport(),
      liveLlm: syntheticStorage.getLiveLlmReport(),
      loadTest: syntheticStorage.getLoadTestReport(),
    });
    syntheticStorage.saveMarkdownReport(md);
    res.status(201).json({ success: true, data: report });
  },

  async runLiveEvaluation(req: Request, res: Response) {
    const parsed = runLiveSchema.parse(req.body || {});
    const bundle = ensureDataset();
    const report = await runLiveGroqAndGitHubEvaluation(bundle, {
      maxSyntheticPerCategory: parsed.maxSyntheticPerCategory,
    });
    syntheticStorage.saveLiveLlmReport(report);
    overviewResponseCache.clear();
    const md = generateBenchmarkMarkdownReport({
      stats: bundle.stats,
      baseline: syntheticStorage.getBaselineReport(),
      retest: syntheticStorage.getRetestReport(),
      liveLlm: report,
      loadTest: syntheticStorage.getLoadTestReport(),
    });
    syntheticStorage.saveMarkdownReport(md);
    res.status(201).json({ success: true, data: report });
  },

  async runLoadTest(req: Request, res: Response) {
    const parsed = loadTestSchema.parse(req.body || {});
    const bundle = ensureDataset();
    const report = await runControlledLoadTest(bundle, parsed);
    syntheticStorage.saveLoadTestReport(report);
    overviewResponseCache.clear();
    const md = generateBenchmarkMarkdownReport({
      stats: bundle.stats,
      baseline: syntheticStorage.getBaselineReport(),
      retest: syntheticStorage.getRetestReport(),
      liveLlm: syntheticStorage.getLiveLlmReport(),
      loadTest: report,
    });
    syntheticStorage.saveMarkdownReport(md);
    res.status(201).json({ success: true, data: report });
  },

  async ingestExternalDataset(req: Request, res: Response) {
    const forceRefresh = req.body?.forceRefresh === true;
    const maxRepos = Number(req.body?.maxRepos) || 10;
    const bundle = await ingestExternalGitHubDataset({ forceRefresh, maxRepos });
    res.status(201).json({
      success: true,
      data: {
        data_source: bundle.data_source,
        fetchedAt: bundle.fetchedAt,
        totalRepositories: bundle.totalRepositories,
        totalIssues: bundle.totalIssues,
        repositories: bundle.repositories.map((r) => ({
          fullName: r.repository.fullName,
          language: r.repository.language,
          stars: r.repository.stargazersCount,
          treePathsCount: r.treePaths.length,
          issuesCount: r.issues.length,
        })),
      },
    });
  },

  async runMultiUserEval(req: Request, res: Response) {
    const phase = req.body?.phase === 'baseline' ? 'baseline' : 'retest';
    const externalBundle =
      loadSavedExternalDataset() || (await ingestExternalGitHubDataset({ forceRefresh: false }));
    const report = await runMultiUserEvaluation(externalBundle, phase);
    fs.mkdirSync(EVAL_DATA_DIR, { recursive: true });
    fs.writeFileSync(
      path.join(EVAL_DATA_DIR, `multi-user-${phase}.json`),
      JSON.stringify(report, null, 2),
      'utf-8',
    );
    res.status(201).json({ success: true, data: report });
  },

  async run100kScaleBenchmark(req: Request, res: Response) {
    const totalHttpRequests = Math.min(
      100_000,
      Math.max(1000, Number(req.body?.totalHttpRequests) || 100_000),
    );
    const totalAgentRequests = Math.min(
      100_000,
      Math.max(1000, Number(req.body?.totalAgentRequests) || 100_000),
    );
    const bundle = ensureDataset();
    const report = await run100kWebsiteScaleTest(bundle, {
      totalHttpRequests,
      totalAgentRequests,
    });
    fs.mkdirSync(EVAL_DATA_DIR, { recursive: true });
    fs.writeFileSync(
      path.join(EVAL_DATA_DIR, 'scale-100k-report.json'),
      JSON.stringify(report, null, 2),
      'utf-8',
    );
    res.status(201).json({ success: true, data: report });
  },
};
