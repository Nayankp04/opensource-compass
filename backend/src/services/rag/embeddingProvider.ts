import axios from 'axios';
import { env, isEmbeddingConfigured } from '../../config/env';
import { logger } from '../../utils/logger';

export interface EmbeddingProvider {
  readonly isAvailable: boolean;
  readonly providerName: string;
  embedTexts(texts: string[]): Promise<number[][] | null>;
}

class ConfiguredEmbeddingProvider implements EmbeddingProvider {
  private disabledUntilMs = 0;

  get isAvailable(): boolean {
    return isEmbeddingConfigured && Date.now() >= this.disabledUntilMs;
  }

  get providerName(): string {
    return this.isAvailable ? `configured:${env.EMBEDDING_MODEL}` : 'none';
  }

  async embedTexts(texts: string[]): Promise<number[][] | null> {
    if (!this.isAvailable || texts.length === 0) {
      return null;
    }

    try {
      const url = `${env.EMBEDDING_API_BASE_URL.replace(/\/$/, '')}/embeddings`;
      const response = await axios.post<{ data?: Array<{ embedding: number[] }> }>(
        url,
        {
          model: env.EMBEDDING_MODEL,
          input: texts.map((t) => t.slice(0, 6000)),
        },
        {
          timeout: 15000,
          headers: {
            Authorization: `Bearer ${env.EMBEDDING_API_KEY}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!Array.isArray(response.data?.data)) {
        return null;
      }

      return response.data.data.map((d) => d.embedding);
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      const errCode = axios.isAxiosError(err)
        ? String((err.response?.data as { error?: { code?: string } } | undefined)?.error?.code || '')
        : '';
      // Pause embedding retries when credentials/quota are exhausted so RAG does not stall
      if (
        status === 401 ||
        status === 402 ||
        status === 403 ||
        (status === 429 && /quota|credit|billing/i.test(errCode))
      ) {
        this.disabledUntilMs = Date.now() + 30 * 60 * 1000;
      }
      logger.warn('Embedding API call failed; falling back to lexical retrieval.', {
        status,
        error: err instanceof Error ? err.message : String(err),
      });
      return null;
    }
  }
}

export const embeddingProvider: EmbeddingProvider = new ConfiguredEmbeddingProvider();
