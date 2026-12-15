import { env } from '../../config/env';
import { RATE_LIMIT_COOLDOWN_CAP_MS } from './errorHandler';
import { AIProviderId } from './modelConfig';

export interface ProviderFailoverTelemetry {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  fallbackAttempts: number;
  fallbackSuccesses: number;
  activeProviderUsed: AIProviderId | 'mock' | 'unconfigured';
  activeModelUsed: string;
  lastFailureReason: string | null;
  lastDurationMs: number | null;
  lastFallbackUsed: boolean;
  lastUpdatedAt: string;
  perProvider: Record<
    AIProviderId,
    {
      requests: number;
      successes: number;
      failures: number;
      cooldownUntil: string | null;
    }
  >;
}

export class FallbackManager {
  private readonly cooldownUntilMs = new Map<AIProviderId, number>();
  private telemetry: ProviderFailoverTelemetry = {
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    fallbackAttempts: 0,
    fallbackSuccesses: 0,
    activeProviderUsed: 'groq',
    activeModelUsed: env.GROQ_MODEL || 'openai/gpt-oss-20b',
    lastFailureReason: null,
    lastDurationMs: null,
    lastFallbackUsed: false,
    lastUpdatedAt: new Date().toISOString(),
    perProvider: {
      groq: { requests: 0, successes: 0, failures: 0, cooldownUntil: null },
      openrouter: { requests: 0, successes: 0, failures: 0, cooldownUntil: null },
      gemini: { requests: 0, successes: 0, failures: 0, cooldownUntil: null },
      custom_free: { requests: 0, successes: 0, failures: 0, cooldownUntil: null },
    },
  };

  isInCooldown(providerId: AIProviderId): { active: boolean; remainingMs: number } {
    const until = this.cooldownUntilMs.get(providerId) || 0;
    const remaining = until - Date.now();
    return {
      active: remaining > 0,
      remainingMs: Math.max(0, remaining),
    };
  }

  markCooldown(providerId: AIProviderId, retryAfterMs?: number | null): void {
    const durationMs = Math.min(
      RATE_LIMIT_COOLDOWN_CAP_MS,
      Math.max(retryAfterMs ?? 5000, 5000),
    );
    const until = Date.now() + durationMs;
    this.cooldownUntilMs.set(providerId, until);
    this.telemetry.perProvider[providerId].cooldownUntil = new Date(until).toISOString();
  }

  clearCooldown(providerId?: AIProviderId): void {
    if (providerId) {
      this.cooldownUntilMs.delete(providerId);
      this.telemetry.perProvider[providerId].cooldownUntil = null;
      return;
    }
    this.cooldownUntilMs.clear();
    for (const id of Object.keys(this.telemetry.perProvider) as AIProviderId[]) {
      this.telemetry.perProvider[id].cooldownUntil = null;
    }
  }

  recordAttempt(providerId: AIProviderId, isFallbackAttempt: boolean): void {
    this.telemetry.perProvider[providerId].requests += 1;
    if (isFallbackAttempt) {
      this.telemetry.fallbackAttempts += 1;
    }
  }

  recordSuccess(params: {
    providerId: AIProviderId;
    model: string;
    durationMs: number;
    usedFallback: boolean;
  }): void {
    this.telemetry.totalRequests += 1;
    this.telemetry.successfulRequests += 1;
    if (params.usedFallback) {
      this.telemetry.fallbackSuccesses += 1;
    }
    this.telemetry.perProvider[params.providerId].successes += 1;
    this.telemetry.activeProviderUsed = params.providerId;
    this.telemetry.activeModelUsed = params.model;
    this.telemetry.lastDurationMs = params.durationMs;
    this.telemetry.lastFallbackUsed = params.usedFallback;
    this.telemetry.lastFailureReason = null;
    this.telemetry.lastUpdatedAt = new Date().toISOString();
  }

  recordProviderFailure(providerId: AIProviderId, reason: string): void {
    this.telemetry.perProvider[providerId].failures += 1;
    this.telemetry.lastFailureReason = reason;
    this.telemetry.lastUpdatedAt = new Date().toISOString();
  }

  recordOverallFailure(durationMs: number, reason: string): void {
    this.telemetry.totalRequests += 1;
    this.telemetry.failedRequests += 1;
    this.telemetry.lastDurationMs = durationMs;
    this.telemetry.lastFailureReason = reason;
    this.telemetry.lastUpdatedAt = new Date().toISOString();
  }

  getTelemetry(): ProviderFailoverTelemetry {
    return {
      ...this.telemetry,
      perProvider: {
        groq: { ...this.telemetry.perProvider.groq },
        openrouter: { ...this.telemetry.perProvider.openrouter },
        gemini: { ...this.telemetry.perProvider.gemini },
        custom_free: { ...this.telemetry.perProvider.custom_free },
      },
    };
  }
}

export const fallbackManager = new FallbackManager();
