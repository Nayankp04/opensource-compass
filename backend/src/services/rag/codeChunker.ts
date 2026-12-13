import crypto from 'crypto';
import { CodeChunk } from '../../types/models';

const DEPENDENCY_DIRS = [
  'node_modules/',
  '.pnpm-store/',
  '.yarn/',
  'jspm_packages/',
  '.git/',
  '.venv/',
  'venv/',
  'env/',
  'site-packages/',
  '.tox/',
  '.mypy_cache/',
  '.pytest_cache/',
  'vendor/',
  'bower_components/',
  'pods/',
  '.gradle/',
];

const GENERATED_OR_BUILD_DIRS = [
  'dist/',
  'build/',
  'coverage/',
  '.next/',
  '.nuxt/',
  '.output/',
  '.svelte-kit/',
  '.turbo/',
  '.vercel/',
  'out/',
  '__pycache__/',
  'target/',
  'bin/',
  'obj/',
  '.cache/',
  'htmlcov/',
  'storybook-static/',
];

const IGNORED_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.webp', '.woff', '.woff2',
  '.ttf', '.eot', '.mp4', '.mp3', '.zip', '.tar', '.gz', '.pdf', '.exe',
  '.dll', '.so', '.dylib', '.bin', '.pyc', '.class', '.jar', '.map', '.wasm',
  '.sqlite', '.db', '.parquet', '.snap',
]);

const GENERATED_FILE_PATTERNS = [
  /\.min\.(js|css)$/i,
  /\.bundle\.(js|css)$/i,
  /\.chunk\.(js|css)$/i,
  /\.generated\./i,
  /\.pb\.(go|ts|js|py)$/i,
  /\.d\.ts$/i,
];

const SECRET_FILE_PATTERNS = [
  /(^|\/)\.env(\.|$)/i,
  /\.pem$/i,
  /\.key$/i,
  /\.p12$/i,
  /\.pfx$/i,
  /\.jks$/i,
  /\.keystore$/i,
  /\.tfvars$/i,
  /id_(rsa|ed25519|dsa)/i,
  /credentials/i,
  /serviceAccount/i,
  /secrets?\.(json|ya?ml|ts|js|toml)$/i,
  /(^|\/)\.(npmrc|pypirc|htpasswd)$/i,
  /(^|\/)master\.key$/i,
];

const LOCKFILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'poetry.lock',
  'cargo.lock',
  'gemfile.lock',
  'composer.lock',
  'uv.lock',
  'go.sum',
  'podfile.lock',
]);

export type ExclusionCategory =
  | 'binaryOrAsset'
  | 'dependencyFolder'
  | 'generatedOrLockfile'
  | 'sensitiveFile'
  | 'oversized';

export function isAllowedSourceFile(
  filePath: string,
  sizeBytes?: number
): { allowed: boolean; reason?: string; category?: ExclusionCategory } {
  const lower = filePath.toLowerCase().replace(/\\/g, '/');
  const fileName = lower.split('/').pop() || lower;

  if (sizeBytes !== undefined && sizeBytes > 120 * 1024) {
    return { allowed: false, reason: 'exceeds 120KB limit', category: 'oversized' };
  }

  if (DEPENDENCY_DIRS.some((dir) => lower.startsWith(dir) || lower.includes(`/${dir}`))) {
    return { allowed: false, reason: 'dependency directory', category: 'dependencyFolder' };
  }

  if (SECRET_FILE_PATTERNS.some((pat) => pat.test(filePath))) {
    return { allowed: false, reason: 'potential secret file', category: 'sensitiveFile' };
  }

  if (
    GENERATED_OR_BUILD_DIRS.some((dir) => lower.startsWith(dir) || lower.includes(`/${dir}`)) ||
    LOCKFILES.has(fileName) ||
    GENERATED_FILE_PATTERNS.some((pat) => pat.test(fileName))
  ) {
    return {
      allowed: false,
      reason: 'generated artifact or lockfile',
      category: 'generatedOrLockfile',
    };
  }

  const dotIdx = fileName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? fileName.slice(dotIdx) : '';
  if (IGNORED_EXTENSIONS.has(ext)) {
    return { allowed: false, reason: 'binary or media asset', category: 'binaryOrAsset' };
  }

  return { allowed: true };
}

export function scoreFileForIndexing(filePath: string, focusKeywords: string[] = []): number {
  const lower = filePath.toLowerCase().replace(/\\/g, '/');
  let score = 10;

  if (lower === 'readme.md' || lower === 'contributing.md') score += 50;
  if (
    [
      'package.json',
      'pyproject.toml',
      'setup.py',
      'cargo.toml',
      'go.mod',
      'pom.xml',
      'build.gradle',
      'gemfile',
      'composer.json',
      'cmakelists.txt',
    ].includes(lower)
  ) {
    score += 35;
  }
  if (/^(src|lib|app|core|packages|pkg|cmd|internal|crates|services|controllers|models|routes)\//.test(lower)) {
    score += 32;
  }
  if (/\.(ts|tsx|js|jsx|py|go|rs|java|kt|cs|rb|php|swift|cpp|c|h)$/.test(lower)) {
    score += 22;
  }
  if (/(test|spec|__tests__)/.test(lower)) score += 8;
  if (/\.json$/.test(lower) && !lower.endsWith('package.json')) score -= 12;

  for (const kw of focusKeywords) {
    const clean = kw.trim().toLowerCase();
    if (clean.length >= 3 && lower.includes(clean)) {
      score += 40;
    }
  }

  const depth = lower.split('/').length - 1;
  score -= Math.min(14, depth * 2);

  return score;
}

export function detectLanguageFromPath(filePath: string): string {
  const ext = (filePath.split('.').pop() || '').toLowerCase();
  const map: Record<string, string> = {
    ts: 'TypeScript',
    tsx: 'TypeScript',
    js: 'JavaScript',
    jsx: 'JavaScript',
    mjs: 'JavaScript',
    cjs: 'JavaScript',
    py: 'Python',
    go: 'Go',
    rs: 'Rust',
    java: 'Java',
    kt: 'Kotlin',
    cs: 'C#',
    swift: 'Swift',
    cpp: 'C++',
    cc: 'C++',
    c: 'C',
    h: 'C/C++',
    rb: 'Ruby',
    php: 'PHP',
    dart: 'Dart',
    sh: 'Shell',
    md: 'Markdown',
    json: 'JSON',
    yml: 'YAML',
    yaml: 'YAML',
    toml: 'TOML',
    css: 'CSS',
    html: 'HTML',
    sql: 'SQL',
  };
  return map[ext] || 'Text';
}

export function detectFileRole(filePath: string): 'source' | 'test' | 'config' | 'docs' {
  const lower = filePath.toLowerCase();
  if (/(^|\/)(test|tests|spec|__tests__|e2e)(\/|$)|\.(test|spec)\./i.test(lower)) {
    return 'test';
  }
  if (/\.md$|^(docs|documentation)\//i.test(lower)) {
    return 'docs';
  }
  if (
    /\.(json|ya?ml|toml|ini|conf)$|dockerfile|makefile|cmakelists\.txt|^\.github\//i.test(lower)
  ) {
    return 'config';
  }
  return 'source';
}

export function redactSecrets(content: string): string {
  return content
    .replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]')
    .replace(/\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,}\b/g, '[REDACTED_GITHUB_TOKEN]')
    .replace(/\bAIza[0-9A-Za-z-_]{30,}\b/g, '[REDACTED_API_KEY]')
    .replace(/\bsk-[A-Za-z0-9_-]{20,}\b/g, '[REDACTED_API_KEY]')
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, '[REDACTED_AWS_KEY]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_JWT]')
    .replace(/\b(postgres(?:ql)?|mongodb(?:\+srv)?|mysql|redis):\/\/[^:\s/]+:[^@\s]+@/gi, '$1://[REDACTED_CREDENTIALS]@')
    .replace(/((?:api_?key|secret_?key|access_?token|password|private_?key)\s*[:=]\s*["'])[^"'\n]{8,}(["'])/gi, '$1[REDACTED_SECRET]$2');
}

function extractSymbolInfo(block: string): { name?: string; kind?: string } {
  const patterns: Array<{ regex: RegExp; kind: string }> = [
    { regex: /(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_]+)/, kind: 'function' },
    { regex: /(?:export\s+)?class\s+([A-Za-z0-9_]+)/, kind: 'class' },
    { regex: /(?:export\s+)?interface\s+([A-Za-z0-9_]+)/, kind: 'interface' },
    { regex: /(?:export\s+)?type\s+([A-Za-z0-9_]+)/, kind: 'type' },
    { regex: /(?:export\s+)?(?:const|let)\s+([A-Za-z0-9_]+)\s*=\s*(?:async\s*)?\(/, kind: 'function' },
    { regex: /(?:async\s+)?def\s+([A-Za-z0-9_]+)\s*\(/, kind: 'function' },
    { regex: /func\s+(?:\([^)]+\)\s*)?([A-Za-z0-9_]+)\s*\(/, kind: 'function' },
    { regex: /(?:pub\s+)?(?:async\s+)?fn\s+([A-Za-z0-9_]+)/, kind: 'function' },
    { regex: /(?:pub\s+)?struct\s+([A-Za-z0-9_]+)/, kind: 'struct' },
    { regex: /(?:public|private|protected)\s+(?:static\s+)?[A-Za-z0-9_<>\[\]]+\s+([A-Za-z0-9_]+)\s*\(/, kind: 'method' },
    { regex: /^#{1,3}\s+(.+)$/m, kind: 'section' },
  ];
  for (const { regex, kind } of patterns) {
    const m = block.match(regex);
    if (m?.[1]) return { name: m[1].trim().slice(0, 80), kind };
  }
  return {};
}

export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export function chunkSourceCode(params: {
  repository: string;
  branch: string;
  filePath: string;
  content: string;
  maxLinesPerChunk?: number;
  overlapLines?: number;
  maxChunksPerFile?: number;
}): CodeChunk[] {
  const safeContent = redactSecrets(params.content);
  const lines = safeContent.split(/\r?\n/);
  const maxLines = params.maxLinesPerChunk || 65;
  const overlap = Math.min(params.overlapLines ?? 3, 8);
  const maxChunks = params.maxChunksPerFile || 12;
  const language = detectLanguageFromPath(params.filePath);
  const fileRole = detectFileRole(params.filePath);
  const directory = params.filePath.includes('/')
    ? params.filePath.split('/').slice(0, 2).join('/')
    : '.';
  const sourceUrl = `https://github.com/${params.repository}/blob/${params.branch}/${params.filePath}`;

  const chunks: CodeChunk[] = [];
  let buffer: string[] = [];
  let bufferStartLine = 1;
  let chunkIndex = 0;

  const isBoundary = (line: string) => {
    const trimmed = line.trim();
    return (
      /^(export\s+)?(async\s+)?(function|class|interface|type)\s+/.test(trimmed) ||
      /^(def|class|async\s+def)\s+/.test(trimmed) ||
      /^func\s+/.test(trimmed) ||
      /^(pub\s+)?(async\s+)?(fn|struct|impl|enum)\s+/.test(trimmed) ||
      /^(public|private|protected)\s+(class|interface|record|enum|static|\w+\s+\w+\()/.test(trimmed) ||
      (language === 'Markdown' && /^#{1,3}\s+/.test(trimmed))
    );
  };

  const flush = (endLineNum: number, keepOverlap = false) => {
    const text = buffer.join('\n').trim();
    if (!text) return;
    const symbolInfo = extractSymbolInfo(text);
    const contentHash = crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);
    chunks.push({
      id: `${params.repository}:${params.filePath}#${chunkIndex}`,
      repository: params.repository,
      branch: params.branch,
      filePath: params.filePath,
      language,
      symbolName: symbolInfo.name,
      symbolKind: symbolInfo.kind,
      fileRole,
      directory,
      startLine: bufferStartLine,
      endLine: endLineNum,
      lineCount: endLineNum - bufferStartLine + 1,
      tokenEstimate: estimateTokens(text),
      contentHash,
      chunkIndex,
      content: text,
      sourceUrl: `${sourceUrl}#L${bufferStartLine}-L${endLineNum}`,
    });
    chunkIndex += 1;
    if (keepOverlap && overlap > 0 && buffer.length > overlap) {
      buffer = buffer.slice(-overlap);
      bufferStartLine = Math.max(1, endLineNum - overlap + 1);
    } else {
      buffer = [];
      bufferStartLine = endLineNum + 1;
    }
  };

  for (let i = 0; i < lines.length; i += 1) {
    if (chunks.length >= maxChunks) break;
    const lineNum = i + 1;
    const line = lines[i];

    if (buffer.length >= 16 && isBoundary(line)) {
      flush(lineNum - 1, false);
      if (chunks.length >= maxChunks) break;
      bufferStartLine = lineNum;
    }

    buffer.push(line);
    if (buffer.length >= maxLines) {
      flush(lineNum, true);
    }
  }

  if (chunks.length < maxChunks) {
    flush(lines.length, false);
  }

  return chunks;
}
