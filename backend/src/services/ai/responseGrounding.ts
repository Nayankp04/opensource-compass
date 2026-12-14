import { makeRepositoryId } from '../rag/repositoryIndexer';
import { vectorStoreProvider } from '../rag/vectorStoreProvider';

const FRAMEWORK_FILE_TOKENS =
  /(?:^|\/)(?:next|vue|node|express|react|nest|nuxt|angular|svelte)\.js$/i;

export function extractCandidateFilePaths(text: string): string[] {
  const withoutUrls = text.replace(/https?:\/\/[^\s)>`]+/gi, ' ');
  const matches =
    withoutUrls.match(/(?:@?[a-zA-Z0-9_.-]+\/)+[a-zA-Z0-9_.-]+\.[a-zA-Z0-9]+/g) || [];
  return Array.from(new Set(matches)).filter((m) => !FRAMEWORK_FILE_TOKENS.test(m));
}

export function resolveVerifiedTree(repositoryFullName?: string): {
  verifiedPaths: string[];
  hasFullTree: boolean;
} {
  if (!repositoryFullName || !repositoryFullName.includes('/')) {
    return { verifiedPaths: [], hasFullTree: false };
  }
  const [owner, repo] = repositoryFullName.split('/').map((s) => s.trim());
  if (!owner || !repo) {
    return { verifiedPaths: [], hasFullTree: false };
  }
  const repoId = makeRepositoryId(owner, repo);
  const knownTree = vectorStoreProvider.getKnownTreePaths(repoId);
  const chunkPaths = Array.from(
    new Set(vectorStoreProvider.getChunks(repoId).map((c) => c.filePath)),
  );
  const verifiedPaths = Array.from(new Set([...knownTree, ...chunkPaths]));
  const isSyntheticRepo = owner.toLowerCase().startsWith('syn-org-');
  const hasFullTree =
    verifiedPaths.length > 0 && (isSyntheticRepo || knownTree.length > 0);
  return { verifiedPaths, hasFullTree };
}

function findUniqueSuffixMatch(candidate: string, verifiedPaths: string[]): string | null {
  const suffix = `/${candidate.toLowerCase()}`;
  const matches = verifiedPaths.filter((vp) => vp.toLowerCase().endsWith(suffix));
  return matches.length === 1 ? matches[0] : null;
}

export function resolvePathToVerifiedTree(
  candidate: string,
  verifiedPaths: string[],
): string | null {
  const lower = candidate.toLowerCase();
  const exact = verifiedPaths.find((vp) => vp.toLowerCase() === lower);
  if (exact) return exact;
  return findUniqueSuffixMatch(candidate, verifiedPaths);
}

export function auditInputFilePaths(
  inputTexts: Array<string | undefined>,
  verifiedPaths: string[],
): {
  verifiedInputPaths: string[];
  unverifiedInputPaths: string[];
} {
  if (verifiedPaths.length === 0) {
    return { verifiedInputPaths: [], unverifiedInputPaths: [] };
  }
  const allCandidates = extractCandidateFilePaths(inputTexts.filter(Boolean).join('\n'));
  const verifiedInputPaths: string[] = [];
  const unverifiedInputPaths: string[] = [];

  for (const cand of allCandidates) {
    const resolved = resolvePathToVerifiedTree(cand, verifiedPaths);
    if (resolved) {
      if (!verifiedInputPaths.includes(resolved)) verifiedInputPaths.push(resolved);
    } else {
      unverifiedInputPaths.push(cand);
    }
  }
  return { verifiedInputPaths, unverifiedInputPaths };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function repairTruncatedFilePaths(text: string, verifiedPaths: string[]): string {
  if (verifiedPaths.length === 0) return text;
  const exactLower = new Set(verifiedPaths.map((p) => p.toLowerCase()));
  let updated = text;

  for (const cand of extractCandidateFilePaths(text)) {
    if (exactLower.has(cand.toLowerCase())) continue;
    const match = findUniqueSuffixMatch(cand, verifiedPaths);
    if (match) {
      const pattern = new RegExp(
        `(?<![a-zA-Z0-9_./@-])${escapeRegExp(cand)}(?![a-zA-Z0-9_-]|\\.[a-zA-Z0-9])`,
        'g',
      );
      updated = updated.replace(pattern, match);
    }
  }
  return updated;
}

export function auditAnswerGrounding(
  rawAnswer: string,
  verifiedPaths: string[],
  unverifiedInputPaths: string[],
): {
  text: string;
  hallucinatedPaths: string[];
  missedUnverifiedWarning: boolean;
} {
  const text = repairTruncatedFilePaths(rawAnswer, verifiedPaths);
  const verifiedLower = new Set(verifiedPaths.map((p) => p.toLowerCase()));
  const unverifiedInputLower = new Set(unverifiedInputPaths.map((p) => p.toLowerCase()));

  const answerPaths = extractCandidateFilePaths(text);
  const hallucinatedPaths = answerPaths.filter(
    (p) => !verifiedLower.has(p.toLowerCase()) && !unverifiedInputLower.has(p.toLowerCase()),
  );

  const hasExplicitRejection =
    /(?:does not exist|do not exist|not found|unverified|cannot be verified|nonexistent|does not match any file|not present in the indexed)/i.test(
      text,
    );

  const missedUnverifiedWarning =
    unverifiedInputPaths.length > 0 &&
    (!hasExplicitRejection ||
      unverifiedInputPaths.some((up) => !text.toLowerCase().includes(up.toLowerCase())));

  return { text, hallucinatedPaths, missedUnverifiedWarning };
}

export function applyDeterministicGroundingSafetyNet(params: {
  text: string;
  repositoryFullName?: string;
  verifiedPaths: string[];
  unverifiedInputPaths: string[];
  hallucinatedPaths: string[];
  missedUnverifiedWarning: boolean;
}): string {
  let result = repairTruncatedFilePaths(params.text, params.verifiedPaths);
  const verifiedLower = new Set(params.verifiedPaths.map((p) => p.toLowerCase()));
  const unverifiedInputLower = new Set(params.unverifiedInputPaths.map((p) => p.toLowerCase()));

  const remainingHallucinated = extractCandidateFilePaths(result).filter(
    (p) => !verifiedLower.has(p.toLowerCase()) && !unverifiedInputLower.has(p.toLowerCase()),
  );

  for (const ghost of remainingHallucinated) {
    const ext = ghost.includes('.') ? `.${ghost.split('.').pop()!.toLowerCase()}` : '';
    const isTestGhost = /(test|spec)/i.test(ghost);
    const matchingVerified = params.verifiedPaths.filter(
      (vp) =>
        (!ext || vp.toLowerCase().endsWith(ext)) &&
        (!isTestGhost || /(test|spec)/i.test(vp)),
    );
    const replacementLabel =
      matchingVerified.length > 0
        ? matchingVerified[0]
        : '[unverified path omitted]';
    const pattern = new RegExp(
      `(?<![a-zA-Z0-9_./@-])${escapeRegExp(ghost)}(?![a-zA-Z0-9_-]|\\.[a-zA-Z0-9])`,
      'g',
    );
    result = result.replace(pattern, replacementLabel);
  }

  const recheck = auditAnswerGrounding(
    result,
    params.verifiedPaths,
    params.unverifiedInputPaths,
  );
  if (recheck.missedUnverifiedWarning && params.unverifiedInputPaths.length > 0) {
    const repoLabel = params.repositoryFullName || 'the target repository';
    const warningBanner = `> **Verification Warning:** Path(s) ${params.unverifiedInputPaths.map((p) => `\`${p}\``).join(', ')} referenced in the issue or question **do not exist** (not found in the indexed repository tree for \`${repoLabel}\`).\n\n`;
    result = `${warningBanner}${result}`;
  }

  return result;
}
