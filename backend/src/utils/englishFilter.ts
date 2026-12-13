import { GitHubIssueSummary, GitHubRepositorySummary } from '../types/models';

const COMMON_ENGLISH_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'not', 'are', 'was',
  'how', 'what', 'when', 'where', 'why', 'fix', 'add', 'update',
  'should', 'can', 'will', 'fails', 'failing', 'invalid', 'missing', 'into',
]);

const COMMON_NON_ENGLISH_LATIN_WORDS = new Set([
  'para', 'como', 'sobre', 'nao', 'não', 'voce', 'você', 'com', 'uma', 'por',
  'vous', 'nous', 'avec', 'pour', 'dans', 'les', 'des', 'une', 'est', 'sont',
  'und', 'der', 'die', 'das', 'für', 'nicht', 'mit', 'ein', 'eine', 'über',
  'con', 'del', 'los', 'las', 'pero', 'cuando', 'este', 'esta', 'hacer', 'ahora',
  'el', 'usuarios', 'validación', 'configuración', 'actualización', 'archivo',
]);

/**
 * Returns true if the supplied text contains only English / ASCII-Latin prose
 * (no CJK, Cyrillic, Arabic, Devanagari, Korean, Japanese, etc., and no
 * clearly non-English Latin prose dominance). Empty strings return true so
 * optional fields (e.g. empty repository description) do not false-fail.
 */
export function isEnglishText(text?: string | null): boolean {
  if (!text || !text.trim()) return true;

  // Ignore URLs and inline code blocks when checking natural language
  const stripped = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/https?:\/\/[^\s)>]+/gi, ' ');

  const letters = stripped.match(/\p{L}/gu) || [];
  if (letters.length === 0) return true;

  // Reject any non-Latin script letter (Chinese, Japanese, Korean, Cyrillic, Arabic, Indic, etc.)
  let nonAsciiLatin = 0;
  for (const ch of letters) {
    if (!/\p{Script=Latin}/u.test(ch)) {
      return false;
    }
    if (!/[a-zA-Z]/.test(ch)) {
      nonAsciiLatin += 1;
    }
  }

  // Reject high concentration of accented non-English Latin letters
  if (nonAsciiLatin >= 2 && nonAsciiLatin / letters.length > 0.12) {
    return false;
  }

  // Reject clearly non-English Latin-alphabet prose (e.g. Spanish/French/German/Portuguese)
  const words = stripped.toLowerCase().match(/\b[a-z\u00c0-\u024f]{2,}\b/gu) || [];
  if (words.length >= 6) {
    let englishHits = 0;
    let foreignHits = 0;
    for (const w of words) {
      if (COMMON_ENGLISH_WORDS.has(w)) englishHits += 1;
      if (COMMON_NON_ENGLISH_LATIN_WORDS.has(w)) foreignHits += 1;
    }
    if (foreignHits >= 2 && (englishHits === 0 || foreignHits >= englishHits * 2)) {
      return false;
    }
  }

  return true;
}

export function isEnglishIssue(
  issue: Pick<GitHubIssueSummary, 'title' | 'body' | 'repositoryFullName'>,
): boolean {
  if (!issue.title || !issue.title.trim()) return false;
  if (!isEnglishText(issue.repositoryFullName)) return false;
  if (!isEnglishText(issue.title)) return false;
  if (issue.body && !isEnglishText(issue.body.slice(0, 2000))) return false;
  return true;
}

export function isEnglishRepository(
  repo: Pick<GitHubRepositorySummary, 'name' | 'fullName' | 'description'>,
): boolean {
  if (!isEnglishText(repo.fullName || repo.name)) return false;
  if (repo.description && !isEnglishText(repo.description)) return false;
  return true;
}

export function filterEnglishIssues<T extends Pick<GitHubIssueSummary, 'title' | 'body' | 'repositoryFullName'>>(
  issues: T[],
): T[] {
  return issues.filter((item) => isEnglishIssue(item));
}

export function filterEnglishRepositories<T extends Pick<GitHubRepositorySummary, 'name' | 'fullName' | 'description'>>(
  repositories: T[],
): T[] {
  return repositories.filter((repo) => isEnglishRepository(repo));
}
