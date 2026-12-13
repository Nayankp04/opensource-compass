import fs from 'fs';
import path from 'path';
import {
  AgentEvaluationRunReport,
  LiveLlmAndGitHubReport,
  LoadTestRunReport,
  SyntheticDatasetBundle,
} from '../../types/syntheticEvaluation';

const DATA_DIR = path.resolve(__dirname, '../../../data/evaluation');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function writeJson(fileName: string, data: unknown): string {
  ensureDir();
  const fullPath = path.join(DATA_DIR, fileName);
  fs.writeFileSync(fullPath, JSON.stringify(data, null, 2), 'utf8');
  return fullPath;
}

function readJson<T>(fileName: string): T | null {
  const fullPath = path.join(DATA_DIR, fileName);
  if (!fs.existsSync(fullPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as T;
  } catch {
    return null;
  }
}

let activeBundle: SyntheticDatasetBundle | null = null;
let baselineEvalReport: AgentEvaluationRunReport | null = null;
let retestEvalReport: AgentEvaluationRunReport | null = null;
let liveLlmReport: LiveLlmAndGitHubReport | null = null;
let latestLoadTestReport: LoadTestRunReport | null = null;

export const syntheticStorage = {
  getDataDir(): string {
    ensureDir();
    return DATA_DIR;
  },

  setDatasetBundle(bundle: SyntheticDatasetBundle, persistToDisk = true): SyntheticDatasetBundle {
    activeBundle = bundle;
    if (persistToDisk) {
      writeJson('synthetic-dataset-stats.json', bundle.stats);
      writeJson('synthetic-profiles.json', bundle.profiles);
      writeJson('synthetic-repositories.json', bundle.repositories);
      writeJson('synthetic-issues.json', bundle.issues);
      writeJson('synthetic-scenarios.json', bundle.scenarios);
    }
    return bundle;
  },

  getDatasetBundle(): SyntheticDatasetBundle | null {
    if (activeBundle) return activeBundle;
    const stats = readJson<SyntheticDatasetBundle['stats']>('synthetic-dataset-stats.json');
    const profiles = readJson<SyntheticDatasetBundle['profiles']>('synthetic-profiles.json');
    const repositories = readJson<SyntheticDatasetBundle['repositories']>('synthetic-repositories.json');
    const issues = readJson<SyntheticDatasetBundle['issues']>('synthetic-issues.json');
    const scenarios = readJson<SyntheticDatasetBundle['scenarios']>('synthetic-scenarios.json');
    if (stats && profiles && repositories && issues && scenarios) {
      activeBundle = { stats, profiles, repositories, issues, scenarios };
      return activeBundle;
    }
    return null;
  },

  saveEvaluationReport(report: AgentEvaluationRunReport): AgentEvaluationRunReport {
    if (report.phase === 'baseline') {
      baselineEvalReport = report;
      writeJson('evaluation-baseline.json', report);
    } else {
      retestEvalReport = report;
      writeJson('evaluation-retest.json', report);
    }
    return report;
  },

  getBaselineReport(): AgentEvaluationRunReport | null {
    return baselineEvalReport || readJson<AgentEvaluationRunReport>('evaluation-baseline.json');
  },

  getRetestReport(): AgentEvaluationRunReport | null {
    return retestEvalReport || readJson<AgentEvaluationRunReport>('evaluation-retest.json');
  },

  saveLiveLlmReport(report: LiveLlmAndGitHubReport): LiveLlmAndGitHubReport {
    liveLlmReport = report;
    writeJson('live-groq-and-github-eval.json', report);
    return report;
  },

  getLiveLlmReport(): LiveLlmAndGitHubReport | null {
    return liveLlmReport || readJson<LiveLlmAndGitHubReport>('live-groq-and-github-eval.json');
  },

  saveLoadTestReport(report: LoadTestRunReport): LoadTestRunReport {
    latestLoadTestReport = report;
    writeJson('load-test-report.json', report);
    return report;
  },

  getLoadTestReport(): LoadTestRunReport | null {
    return latestLoadTestReport || readJson<LoadTestRunReport>('load-test-report.json');
  },

  saveMarkdownReport(markdown: string): string {
    ensureDir();
    const fullPath = path.join(DATA_DIR, 'BENCHMARK_REPORT.md');
    fs.writeFileSync(fullPath, markdown, 'utf8');
    return fullPath;
  },

  getMarkdownReport(): string | null {
    const fullPath = path.join(DATA_DIR, 'BENCHMARK_REPORT.md');
    if (!fs.existsSync(fullPath)) return null;
    return fs.readFileSync(fullPath, 'utf8');
  },
};
