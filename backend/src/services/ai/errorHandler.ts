import { AxiosError } from 'axios';
import { ApiError } from '../../utils/ApiError';
import { AIProviderId } from './modelConfig';

export type ProviderFailureCategory =
  | 'RATE_LIMITED'
  | 'QUOTA_EXHAUSTED'
  | 'UNAVAILABLE'
  | 'TIMEOUT'
  | 'MODEL_UNAVAILABLE'
  | 'AUTH_ERROR'
  | 'BAD_REQUEST'
  | 'BLOCKED_PAID_MODEL'
  | 'INVALID_RESPONSE';

export interface ClassifiedProviderError {
  provider: AIProviderId;
  category: ProviderFailureCategory;
  httpStatus: number;
  retryable: boolean;
  shouldFailover: boolean;
  retryAfterMs: number | null;
  apiError: ApiError;
  summary: string;
}

export const MAX_RETRY_WAIT_MS = 10_000;
export const RATE_LIMIT_COOLDOWN_CAP_MS = 30_000;

export function parseRetryAfterMs(headers?: Record<string, unknown>): number | null {
  if (!headers) return null;
  const retryAfterMsRaw = headers['retry-after-ms'];
  if (typeof retryAfterMsRaw === 'string' || typeof retryAfterMsRaw === 'number') {
    const parsedMs = Number(retryAfterMsRaw);
    if (Number.isFinite(parsedMs) && parsedMs > 0) {
      return parsedMs;
    }
  }

  const retryAfterRaw = headers['retry-after'];
  if (typeof retryAfterRaw === 'string' || typeof retryAfterRaw === 'number') {
    const numericSec = Number(retryAfterRaw);
    if (Number.isFinite(numericSec) && numericSec >= 0) {
      return Math.ceil(numericSec * 1000);
    }
    const targetMs = Date.parse(String(retryAfterRaw));
    if (!Number.isNaN(targetMs)) {
      return Math.max(0, targetMs - Date.now());
    }
  }

  return null;
}

function displayNameFor(provider: AIProviderId): string {
  if (provider === 'groq') return 'GroqCloud';
  if (provider === 'openrouter') return 'OpenRouter';
  if (provider === 'gemini') return 'Google Gemini';
  return 'Custom Free Provider';
}

function errorPrefixFor(provider: AIProviderId): string {
  return provider.toUpperCase();
}

export function classifyProviderError(
  err: unknown,
  provider: AIProviderId,
  model: string,
): ClassifiedProviderError {
  const label = displayNameFor(provider);
  const prefix = errorPrefixFor(provider);

  if (err instanceof ApiError) {
    if (err.code === 'AI_PAID_MODEL_BLOCKED') {
      return {
        provider,
        category: 'BLOCKED_PAID_MODEL',
        httpStatus: 400,
        retryable: false,
        shouldFailover: false,
        retryAfterMs: null,
        apiError: err,
        summary: err.message,
      };
    }

    if (err.code.endsWith('_AUTH_ERROR')) {
      return {
        provider,
        category: 'AUTH_ERROR',
        httpStatus: 503,
        retryable: false,
        shouldFailover: true,
        retryAfterMs: null,
        apiError: err,
        summary: err.message,
      };
    }

    if (err.code.endsWith('_RATE_LIMITED')) {
      const waitSec =
        typeof (err.details as { retryAfterSeconds?: unknown } | undefined)?.retryAfterSeconds === 'number'
          ? (err.details as { retryAfterSeconds: number }).retryAfterSeconds
          : null;
      return {
        provider,
        category: 'RATE_LIMITED',
        httpStatus: 429,
        retryable: true,
        shouldFailover: true,
        retryAfterMs: waitSec ? waitSec * 1000 : null,
        apiError: err,
        summary: err.message,
      };
    }

    if (err.code.endsWith('_MODEL_UNAVAILABLE')) {
      return {
        provider,
        category: 'MODEL_UNAVAILABLE',
        httpStatus: 502,
        retryable: false,
        shouldFailover: true,
        retryAfterMs: null,
        apiError: err,
        summary: err.message,
      };
    }

    if (err.code.endsWith('_INVALID_RESPONSE') || err.code.endsWith('_EMPTY_RESPONSE') || err.code.endsWith('_SCHEMA_MISMATCH')) {
      return {
        provider,
        category: 'INVALID_RESPONSE',
        httpStatus: 502,
        retryable: false,
        shouldFailover: true,
        retryAfterMs: null,
        apiError: err,
        summary: err.message,
      };
    }

    if (err.code.endsWith('_BAD_REQUEST')) {
      return {
        provider,
        category: 'BAD_REQUEST',
        httpStatus: 400,
        retryable: false,
        shouldFailover: false,
        retryAfterMs: null,
        apiError: err,
        summary: err.message,
      };
    }

    return {
      provider,
      category: 'UNAVAILABLE',
      httpStatus: err.statusCode,
      retryable: err.statusCode >= 500 || err.statusCode === 429,
      shouldFailover: err.statusCode >= 500 || err.statusCode === 429,
      retryAfterMs: null,
      apiError: err,
      summary: err.message,
    };
  }

  const axiosErr = err as AxiosError<{ error?: { message?: string; code?: string; status?: string } }>;
  const status = axiosErr.response?.status;
  const errObj = axiosErr.response?.data?.error;
  const detail = errObj?.message || axiosErr.message || `Unknown ${label} error`;
  const errCode = String(errObj?.code || errObj?.status || '').toLowerCase();
  const retryAfterMs = parseRetryAfterMs(
    axiosErr.response?.headers as Record<string, unknown> | undefined,
  );

  if (status === 401 || status === 403 || /api key not valid|invalid api key|unauthorized/i.test(detail)) {
    const apiError = new ApiError(
      503,
      `${label} authentication failed. Verify your API key configuration on the backend.`,
      `${prefix}_AUTH_ERROR`,
    );
    return {
      provider,
      category: 'AUTH_ERROR',
      httpStatus: status ?? 401,
      retryable: false,
      shouldFailover: true,
      retryAfterMs: null,
      apiError,
      summary: `${label} authentication failed (${status ?? 401}).`,
    };
  }

  if (
    status === 404 ||
    errCode.includes('model_not_found') ||
    errCode.includes('model_decommissioned') ||
    errCode.includes('not_found') ||
    /model.*not.*found|does not exist|decommissioned|not supported for generatecontent/i.test(detail)
  ) {
    const apiError = new ApiError(
      502,
      `Configured ${label} model "${model}" is unavailable: ${detail}`,
      `${prefix}_MODEL_UNAVAILABLE`,
    );
    return {
      provider,
      category: 'MODEL_UNAVAILABLE',
      httpStatus: status ?? 404,
      retryable: false,
      shouldFailover: true,
      retryAfterMs: null,
      apiError,
      summary: `${label} model "${model}" unavailable.`,
    };
  }

  if (status === 429 || /rate limit|quota|resource_exhausted|too many requests|tokens per day/i.test(`${errCode} ${detail}`)) {
    const isDailyQuota = /quota|daily|tokens per day|exhausted|credit/i.test(`${errCode} ${detail}`);
    const waitSec = retryAfterMs ? Math.max(1, Math.ceil(retryAfterMs / 1000)) : undefined;
    const apiError = new ApiError(
      429,
      waitSec
        ? `${label} rate limit exceeded. Please wait about ${waitSec}s before retrying.`
        : `${label} rate limit or free-tier quota reached. Switching or retrying safely.`,
      `${prefix}_RATE_LIMITED`,
      waitSec ? { retryAfterSeconds: waitSec } : undefined,
    );
    return {
      provider,
      category: isDailyQuota ? 'QUOTA_EXHAUSTED' : 'RATE_LIMITED',
      httpStatus: 429,
      retryable: !isDailyQuota,
      shouldFailover: true,
      retryAfterMs,
      apiError,
      summary: `${label} ${isDailyQuota ? 'quota exhausted' : 'rate limit exceeded'}.`,
    };
  }

  if (
    axiosErr.code === 'ECONNABORTED' ||
    axiosErr.code === 'ETIMEDOUT' ||
    status === 504 ||
    /timeout/i.test(detail)
  ) {
    const apiError = new ApiError(504, `${label} API request timed out.`, `${prefix}_TIMEOUT`);
    return {
      provider,
      category: 'TIMEOUT',
      httpStatus: status ?? 504,
      retryable: true,
      shouldFailover: true,
      retryAfterMs: null,
      apiError,
      summary: `${label} timed out.`,
    };
  }

  if (
    status === 502 ||
    status === 503 ||
    (typeof status === 'number' && status >= 500) ||
    axiosErr.code === 'ECONNRESET' ||
    axiosErr.code === 'ENOTFOUND' ||
    axiosErr.code === 'ECONNREFUSED'
  ) {
    const apiError = new ApiError(
      status && status >= 500 ? status : 503,
      `${label} service temporarily unavailable (${status ?? axiosErr.code ?? 'network error'}).`,
      `${prefix}_UPSTREAM_ERROR`,
    );
    return {
      provider,
      category: 'UNAVAILABLE',
      httpStatus: status ?? 503,
      retryable: true,
      shouldFailover: true,
      retryAfterMs,
      apiError,
      summary: `${label} unavailable (${status ?? axiosErr.code ?? 'network'}).`,
    };
  }

  if (status === 400 || status === 413 || status === 422) {
    const apiError = new ApiError(400, `${label} rejected the request: ${detail}`, `${prefix}_BAD_REQUEST`);
    return {
      provider,
      category: 'BAD_REQUEST',
      httpStatus: status,
      retryable: false,
      shouldFailover: false,
      retryAfterMs: null,
      apiError,
      summary: `${label} rejected request (${status}).`,
    };
  }

  const fallbackErr = new ApiError(
    502,
    `${label} API error${status ? ` (${status})` : ''}: ${detail}`,
    `${prefix}_UPSTREAM_ERROR`,
  );
  return {
    provider,
    category: 'UNAVAILABLE',
    httpStatus: status ?? 502,
    retryable: false,
    shouldFailover: true,
    retryAfterMs: null,
    apiError: fallbackErr,
    summary: fallbackErr.message,
  };
}
