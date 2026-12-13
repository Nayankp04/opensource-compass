import { CodeChunk } from '../../types/models';

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'and', 'or', 'for', 'to', 'in', 'of', 'a', 'an', 'with', 'this', 'that', 'from', 'by', 'as', 'be',
  'are', 'was', 'were', 'it', 'if', 'not', 'can', 'will', 'how', 'what', 'when', 'where',
]);

export function tokenizeCodeText(text: string): string[] {
  // Split camelCase / PascalCase into sub-tokens while also keeping raw lowercase tokens
  const expanded = text.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  const rawTokens = expanded
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const subTokens: string[] = [];
  for (const tok of rawTokens) {
    subTokens.push(tok);
    if (tok.includes('_')) {
      for (const part of tok.split('_')) {
        if (part.length >= 2 && !STOP_WORDS.has(part)) {
          subTokens.push(part);
        }
      }
    }
  }
  return subTokens;
}

export function lexicalSearchChunks(
  chunks: CodeChunk[],
  query: string,
  topK = 5
): CodeChunk[] {
  if (chunks.length === 0) return [];
  const queryTerms = Array.from(new Set(tokenizeCodeText(query)));
  if (queryTerms.length === 0) {
    return chunks.slice(0, topK).map((c) => ({ ...c, score: 0.1 }));
  }

  // Compute document frequency across chunks for BM25-style IDF weighting
  const N = chunks.length;
  const docFreq = new Map<string, number>();
  const chunkTokensList = chunks.map((chunk) => {
    const tokens = tokenizeCodeText(
      `${chunk.filePath} ${chunk.symbolName || ''} ${chunk.content}`
    );
    const unique = new Set(tokens);
    for (const term of queryTerms) {
      if (unique.has(term)) {
        docFreq.set(term, (docFreq.get(term) || 0) + 1);
      }
    }
    return tokens;
  });

  const avgLen =
    chunkTokensList.reduce((acc, t) => acc + t.length, 0) / Math.max(1, N);
  const k1 = 1.2;
  const b = 0.65;

  const queryLower = query.toLowerCase();
  const scored = chunks.map((chunk, idx) => {
    const tokens = chunkTokensList[idx];
    const docLen = Math.max(1, tokens.length);
    const tfMap = new Map<string, number>();
    for (const tok of tokens) {
      tfMap.set(tok, (tfMap.get(tok) || 0) + 1);
    }

    const pathLower = chunk.filePath.toLowerCase();
    const symbolLower = (chunk.symbolName || '').toLowerCase();

    let score = 0;
    if (pathLower.length >= 4 && queryLower.includes(pathLower)) {
      score += 6.0;
    }
    for (const term of queryTerms) {
      const df = docFreq.get(term) || 0;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const tf = tfMap.get(term) || 0;

      if (tf > 0) {
        const bm25Term = (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (docLen / avgLen)));
        score += idf * bm25Term;
      }

      if (pathLower.includes(term)) score += 1.6 * idf;
      if (symbolLower.includes(term)) score += 2.2 * idf;
    }

    return {
      ...chunk,
      score: Math.round(score * 1000) / 1000,
    };
  });

  return scored
    .filter((c) => (c.score || 0) > 0)
    .sort((a, b) => (b.score || 0) - (a.score || 0))
    .slice(0, topK);
}
