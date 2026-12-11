/**
 * Zero-dependency, memory-bounded LRU + TTL cache for high-concurrency lookups
 * (e.g., company metadata, role/user navigation privileges).
 * Safe for 10M+ user scale because maxEntries caps heap usage.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class MemoryCache {
  private store: Map<string, CacheEntry<any>>;
  private readonly maxEntries: number;

  constructor(maxEntries = 10000) {
    this.store = new Map();
    this.maxEntries = maxEntries;
  }

  get<T>(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }

    // Refresh LRU order
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      // Evict least-recently-used (oldest inserted) key
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  deleteByPrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
  }
}

const globalCache: MemoryCache =
  (globalThis as any).__CCMS_MEMORY_CACHE__ || new MemoryCache(20000);
(globalThis as any).__CCMS_MEMORY_CACHE__ = globalCache;

export default globalCache;
