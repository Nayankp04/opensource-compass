import { CodeChunk } from '../../types/models';
import { estimateTokens } from './codeChunker';
import { embeddingProvider } from './embeddingProvider';
import { lexicalSearchChunks } from './lexicalRetriever';
import { makeRepositoryId } from './repositoryIndexer';
import { vectorStoreProvider } from './vectorStoreProvider';

export interface RetrievalResult {
  chunks: CodeChunk[];
  retrievalMode: 'semantic' | 'lexical';
  totalTokensReturned: number;
  note: string;
}

export function rerankChunks(chunks: CodeChunk[], query: string, topK: number): CodeChunk[] {
  const queryLower = query.toLowerCase();
  const asksForTests = /\b(test|tests|testing|spec|vitest|jest|pytest|junit|rspec)\b/.test(queryLower);
  const asksForConfig = /\b(config|env|docker|ci|workflow|package\.json|pyproject|toml|yaml)\b/.test(queryLower);
  const asksForDocs = /\b(readme|docs|documentation|contributing|guide)\b/.test(queryLower);

  return chunks
    .map((chunk) => {
      const base = chunk.score || 0;
      const reasons: string[] = [`base=${base}`];
      let boost = 0;

      const isTestFile =
        chunk.fileRole === 'test' || /(test|spec|__tests__)/i.test(chunk.filePath);
      const isDocFile =
        chunk.fileRole === 'docs' || /\.(md|mdx|rst)$/i.test(chunk.filePath);
      const isSourceFile =
        chunk.fileRole === 'source' || (!chunk.fileRole && !isTestFile && !isDocFile);

      if (queryLower.includes(chunk.filePath.toLowerCase())) {
        boost += 3.5;
        reasons.push('exact-path(+3.5)');
      }
      if (
        isSourceFile &&
        /^(src|lib|app|core|pkg|cmd|internal|crates|services|controllers)\//i.test(chunk.filePath)
      ) {
        boost += 0.45;
        reasons.push('core-src(+0.45)');
      }
      if (chunk.symbolName) {
        boost += 0.25;
        reasons.push(`symbol:${chunk.symbolName}(+0.25)`);
      }
      if (asksForTests && isTestFile) {
        boost += 1.35;
        reasons.push('test-match(+1.35)');
      }
      if (asksForDocs && isDocFile) {
        boost += 0.9;
        reasons.push('docs-match(+0.9)');
      } else if (!asksForDocs && isDocFile) {
        boost -= 0.75;
        reasons.push('docs-downweight(-0.75)');
      }
      if (asksForConfig && chunk.fileRole === 'config') {
        boost += 0.4;
        reasons.push('config-match(+0.4)');
      }

      return {
        ...chunk,
        score: Math.round((base + boost) * 1000) / 1000,
        rankingExplanation: reasons.join(', '),
      };
    })
    .sort((a, b) => (b.score || 0) - (a.score || 0))
    .slice(0, topK);
}

export function fitChunksToTokenBudget(chunks: CodeChunk[], maxTokens = 4500): CodeChunk[] {
  const seenHashes = new Set<string>();
  const selected: CodeChunk[] = [];
  let runningTokens = 0;

  for (const chunk of chunks) {
    if (chunk.contentHash && seenHashes.has(chunk.contentHash)) {
      continue;
    }
    const tokens = chunk.tokenEstimate ?? estimateTokens(chunk.content);
    if (selected.length > 0 && runningTokens + tokens > maxTokens) {
      break;
    }
    if (chunk.contentHash) seenHashes.add(chunk.contentHash);
    selected.push(chunk);
    runningTokens += tokens;
  }

  return selected;
}

export const contextRetriever = {
  async searchRepositoryContext(
    repositoryIdOrFullName: string,
    query: string,
    topK = 5,
    maxContextTokens = 4500
  ): Promise<RetrievalResult> {
    const repositoryId = repositoryIdOrFullName.includes('/')
      ? makeRepositoryId(
        repositoryIdOrFullName.split('/')[0],
        repositoryIdOrFullName.split('/')[1]
      )
      : repositoryIdOrFullName.toLowerCase();

    const chunks = vectorStoreProvider.getChunks(repositoryId);
    if (chunks.length === 0) {
      return {
        chunks: [],
        retrievalMode: 'lexical',
        totalTokensReturned: 0,
        note: 'Repository has not been indexed yet. Run repository indexing to retrieve code chunks.',
      };
    }

    const hasEmbeddings = chunks.some((c) => Array.isArray(c.embedding) && c.embedding.length > 0);
    if (embeddingProvider.isAvailable && hasEmbeddings) {
      const queryVectors = await embeddingProvider.embedTexts([query]);
      if (queryVectors && queryVectors[0]) {
        const semanticHits = vectorStoreProvider.searchByVector(
          repositoryId,
          queryVectors[0],
          topK * 3
        );
        const lexicalHits = lexicalSearchChunks(chunks, query, topK * 3);
        const lexicalScoreMap = new Map(lexicalHits.map((c) => [c.id, c.score || 0]));

        if (semanticHits.length > 0) {
          const blended = semanticHits.map((hit) => {
            const lexBonus = Math.min(0.4, (lexicalScoreMap.get(hit.id) || 0) * 0.05);
            return {
              ...hit,
              score: Math.round(((hit.score || 0) + lexBonus) * 1000) / 1000,
            };
          });
          const ranked = fitChunksToTokenBudget(rerankChunks(blended, query, topK * 2), maxContextTokens).slice(
            0,
            topK
          );
          return {
            chunks: ranked,
            retrievalMode: 'semantic',
            totalTokensReturned: ranked.reduce((s, c) => s + (c.tokenEstimate ?? estimateTokens(c.content)), 0),
            note: 'Retrieved using hybrid semantic vector embeddings + BM25 lexical boost & metadata re-ranking.',
          };
        }
      }
    }

    const lexicalHits = lexicalSearchChunks(chunks, query, topK * 3);
    const ranked = fitChunksToTokenBudget(rerankChunks(lexicalHits, query, topK * 2), maxContextTokens).slice(
      0,
      topK
    );
    return {
      chunks: ranked,
      retrievalMode: 'lexical',
      totalTokensReturned: ranked.reduce((s, c) => s + (c.tokenEstimate ?? estimateTokens(c.content)), 0),
      note: 'Retrieved using BM25 lexical & identifier matching + metadata re-ranking (no semantic embedding provider configured).',
    };
  },
};
