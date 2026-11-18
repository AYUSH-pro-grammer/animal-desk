/**
 * A small in-process cache for responses from the free taxonomy providers.
 *
 * Two jobs:
 *   1. TTL + size cap, so thirty students searching "tiger" cost one request.
 *   2. Single-flight, so thirty *simultaneous* searches also cost one request
 *      instead of thirty racing each other.
 *
 * Deliberately in-memory: it resets with the process, which is the right
 * trade for data that is read far more often than it changes. Swap the two
 * functions for Redis if this ever runs on more than one node.
 */

type Entry<T> = { value: T; expires: number };

export class TtlCache<T> {
  private store = new Map<string, Entry<T>>();
  private inflight = new Map<string, Promise<T>>();

  constructor(
    private ttlMs: number,
    private maxEntries = 500,
  ) {}

  get(key: string): T | undefined {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (hit.expires < Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    // refresh recency: re-inserting moves it to the end of the Map
    this.store.delete(key);
    this.store.set(key, hit);
    return hit.value;
  }

  /** Read without extending the entry's life, for callers that must not fetch. */
  peek(key: string): T | undefined {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (hit.expires < Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return hit.value;
  }

  set(key: string, value: T) {
    if (this.store.size >= this.maxEntries) {
      // Map keeps insertion order, so the first key is the least recently used
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
    this.store.set(key, { value, expires: Date.now() + this.ttlMs });
  }

  /** Returns the cached value, the in-flight promise, or starts the work. */
  async wrap(key: string, work: () => Promise<T>): Promise<T> {
    const cached = this.get(key);
    if (cached !== undefined) return cached;

    const running = this.inflight.get(key);
    if (running) return running;

    const promise = work()
      .then((value) => {
        this.set(key, value);
        return value;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return promise;
  }

  get size() {
    return this.store.size;
  }
}

/**
 * Fixed-window limiter for the one endpoint a signed-out visitor can use to
 * reach an external provider. Keeps a burst of traffic here from becoming a
 * burst of traffic at iNaturalist.
 */
export class RateLimiter {
  private hits = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private limit: number,
    private windowMs: number,
  ) {}

  check(key: string): { ok: boolean; retryAfter: number } {
    const now = Date.now();
    const current = this.hits.get(key);

    if (!current || current.resetAt < now) {
      this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
      if (this.hits.size > 5000) this.sweep(now);
      return { ok: true, retryAfter: 0 };
    }
    if (current.count >= this.limit) {
      return { ok: false, retryAfter: Math.ceil((current.resetAt - now) / 1000) };
    }
    current.count++;
    return { ok: true, retryAfter: 0 };
  }

  private sweep(now: number) {
    for (const [key, v] of this.hits) if (v.resetAt < now) this.hits.delete(key);
  }
}


/**
 * A ceiling on how often this process will call an external provider at all,
 * regardless of who asked. The per-visitor limiter stops one person being
 * noisy; this stops the whole site being noisy, which is what the provider
 * actually cares about.
 */
export class GlobalThrottle {
  private timestamps: number[] = [];

  constructor(
    private limit: number,
    private windowMs: number,
  ) {}

  tryAcquire(): boolean {
    const now = Date.now();
    const cutoff = now - this.windowMs;
    while (this.timestamps.length && this.timestamps[0] < cutoff) this.timestamps.shift();
    if (this.timestamps.length >= this.limit) return false;
    this.timestamps.push(now);
    return true;
  }
}
