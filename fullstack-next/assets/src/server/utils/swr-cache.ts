interface CacheEntry<T> {
  value?: T;
  fetchedAt: number;
  tags: string[];
  inflight?: Promise<T>;
}

export interface SwrOptions {
  ttlMs?: number;
  staleMs?: number;
  tags?: string[];
}

export interface SwrStats {
  hits: number;
  staleHits: number;
  misses: number;
  revalidations: number;
  errors: number;
  size: number;
}

const DEFAULT_TTL_MS = 60_000;
const DEFAULT_STALE_MS = 24 * 60 * 60_000;
const MAX_ENTRIES = 500;

class SwrCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private stats = { hits: 0, staleHits: 0, misses: 0, revalidations: 0, errors: 0 };

  async get<T>(key: string, loader: () => Promise<T>, options: SwrOptions = {}): Promise<T> {
    const ttl = options.ttlMs ?? DEFAULT_TTL_MS;
    const stale = options.staleMs ?? DEFAULT_STALE_MS;
    const tags = options.tags ?? [];
    const entry = this.store.get(key) as CacheEntry<T> | undefined;
    const age = entry ? Date.now() - entry.fetchedAt : Infinity;

    if (entry && entry.value !== undefined && age < ttl) {
      this.stats.hits++;
      this.touch(key, entry);
      return entry.value;
    }

    if (entry && entry.value !== undefined && age < ttl + stale) {
      this.stats.staleHits++;
      if (!entry.inflight) this.revalidate(key, loader, tags).catch(() => undefined);
      return entry.value;
    }

    if (entry?.inflight) return entry.inflight;

    this.stats.misses++;
    return this.revalidate(key, loader, tags);
  }

  invalidate(...tags: string[]) {
    for (const [key, entry] of this.store) {
      if (entry.tags.some((t) => tags.includes(t))) this.store.delete(key);
    }
  }

  clear() {
    this.store.clear();
  }

  snapshot(): SwrStats {
    return { ...this.stats, size: this.store.size };
  }

  private revalidate<T>(key: string, loader: () => Promise<T>, tags: string[]): Promise<T> {
    const existing = this.store.get(key) as CacheEntry<T> | undefined;
    const entry: CacheEntry<T> = existing ?? { fetchedAt: 0, tags };
    entry.tags = tags;
    this.stats.revalidations++;
    const inflight = loader()
      .then((value) => {
        entry.value = value;
        entry.fetchedAt = Date.now();
        return value;
      })
      .catch((err) => {
        this.stats.errors++;
        if (entry.value === undefined) this.store.delete(key);
        throw err;
      })
      .finally(() => {
        entry.inflight = undefined;
      });
    entry.inflight = inflight;
    this.store.set(key, entry);
    this.evict();
    return entry.value !== undefined ? Promise.resolve(entry.value) : inflight;
  }

  private touch(key: string, entry: CacheEntry<unknown>) {
    this.store.delete(key);
    this.store.set(key, entry);
  }

  private evict() {
    while (this.store.size > MAX_ENTRIES) {
      const oldest = this.store.keys().next().value;
      if (oldest === undefined) break;
      this.store.delete(oldest);
    }
  }
}

const globalForSwr = globalThis as unknown as { appSwr?: SwrCache };

export const swrCache = globalForSwr.appSwr ?? new SwrCache();

globalForSwr.appSwr = swrCache;
