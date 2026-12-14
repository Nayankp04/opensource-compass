export interface CacheStatsSnapshot {
  name: string;
  size: number;
  maxEntries: number;
  hits: number;
  misses: number;
  evictions: number;
  hitRatePercent: number;
}

/**
 * Bounded O(1) LRU + TTL cache to protect heap memory when tens of thousands
 * of distinct users or repositories access the backend concurrently.
 */
export class ScalableTtlCache<V> {
  private readonly store = new Map<string, { value: V; expiresAt: number }>();
  private hits = 0;
  private misses = 0;
  private evictions = 0;

  constructor(
    private readonly name: string,
    private readonly maxEntries: number,
    private readonly defaultTtlMs: number,
  ) {}

  get(key: string): V | null {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses += 1;
      return null;
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      this.misses += 1;
      return null;
    }
    // Refresh recency in Map iteration order (O(1) LRU touch)
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits += 1;
    return entry.value;
  }

  set(key: string, value: V, ttlMs = this.defaultTtlMs): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
        this.evictions += 1;
      }
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  delete(key: string): boolean {
    return this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  getStats(): CacheStatsSnapshot {
    const total = this.hits + this.misses;
    return {
      name: this.name,
      size: this.store.size,
      maxEntries: this.maxEntries,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      hitRatePercent: total > 0 ? Math.round((this.hits / total) * 10000) / 100 : 0,
    };
  }
}

/**
 * Collapses concurrent identical in-flight async calls into one upstream execution.
 */
export class SingleFlightCoalescer {
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private executed = 0;
  private coalesced = 0;

  async run<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key) as Promise<T> | undefined;
    if (existing) {
      this.coalesced += 1;
      return existing;
    }

    this.executed += 1;
    const promise = fn().finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, promise);
    return promise;
  }

  getStats() {
    return {
      inFlightCount: this.inFlight.size,
      executed: this.executed,
      coalescedWaiters: this.coalesced,
    };
  }
}

/**
 * Bounded async bulkhead queue so traffic bursts queue gracefully or shed
 * excess load rather than exhausting event-loop/socket resources.
 */
export class BoundedConcurrencyQueue {
  private active = 0;
  private readonly waiters: Array<{
    resolve: () => void;
    reject: (err: Error) => void;
  }> = [];
  private rejected = 0;
  private completed = 0;
  private peakQueued = 0;

  constructor(
    private readonly maxConcurrent: number,
    private readonly maxQueueSize: number,
  ) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.maxConcurrent) {
      if (this.waiters.length >= this.maxQueueSize) {
        this.rejected += 1;
        throw new Error('Server busy: upstream concurrency queue capacity reached.');
      }
      await new Promise<void>((resolve, reject) => {
        this.waiters.push({ resolve, reject });
        if (this.waiters.length > this.peakQueued) {
          this.peakQueued = this.waiters.length;
        }
      });
    }

    this.active += 1;
    try {
      const result = await fn();
      this.completed += 1;
      return result;
    } finally {
      this.active -= 1;
      const next = this.waiters.shift();
      if (next) next.resolve();
    }
  }

  getStats() {
    return {
      active: this.active,
      queued: this.waiters.length,
      peakQueued: this.peakQueued,
      completed: this.completed,
      rejected: this.rejected,
      maxConcurrent: this.maxConcurrent,
      maxQueueSize: this.maxQueueSize,
    };
  }
}
