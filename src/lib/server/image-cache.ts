export type ImageCacheStatus = "HIT" | "MISS" | "BYPASS";

export interface CachedImagePayload {
  bytes: Uint8Array;
  contentType: string;
}

export interface ImageCacheResult extends CachedImagePayload {
  cacheStatus: ImageCacheStatus;
}

export interface BoundedImageCacheOptions {
  maxTotalBytes?: number;
  maxEntryBytes?: number;
  ttlMs?: number;
  now?: () => number;
}

interface StoredImageEntry extends CachedImagePayload {
  expiresAtMs: number;
}

const DEFAULT_MAX_TOTAL_BYTES = 20 * 1024 * 1024; // 20 MB
const DEFAULT_MAX_ENTRY_BYTES = 1 * 1024 * 1024; // 1 MB
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Byte-bounded in-memory LRU cache with TTL expiration and in-flight request
 * deduplication for proxied cover artwork.
 */
export class BoundedImageCache {
  private readonly maxTotalBytes: number;
  private readonly maxEntryBytes: number;
  private readonly ttlMs: number;
  private readonly now: () => number;
  private readonly entries = new Map<string, StoredImageEntry>();
  private readonly inFlight = new Map<string, Promise<ImageCacheResult>>();
  private totalBytes = 0;

  constructor(options: BoundedImageCacheOptions = {}) {
    this.maxTotalBytes = options.maxTotalBytes ?? DEFAULT_MAX_TOTAL_BYTES;
    this.maxEntryBytes = options.maxEntryBytes ?? DEFAULT_MAX_ENTRY_BYTES;
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.now = options.now ?? (() => Date.now());
  }

  get size(): number {
    return this.entries.size;
  }

  get byteSize(): number {
    return this.totalBytes;
  }

  clear(): void {
    this.entries.clear();
    this.totalBytes = 0;
  }

  get(key: string): CachedImagePayload | null {
    const entry = this.entries.get(key);
    if (!entry) return null;

    if (this.now() >= entry.expiresAtMs) {
      this.entries.delete(key);
      this.totalBytes -= entry.bytes.byteLength;
      return null;
    }

    // Refresh LRU recency by moving the entry to the end of insertion order.
    this.entries.delete(key);
    this.entries.set(key, entry);

    return {
      bytes: entry.bytes,
      contentType: entry.contentType,
    };
  }

  set(key: string, payload: CachedImagePayload): boolean {
    const size = payload.bytes.byteLength;
    if (size > this.maxEntryBytes || size > this.maxTotalBytes) {
      return false;
    }

    const existing = this.entries.get(key);
    if (existing) {
      this.entries.delete(key);
      this.totalBytes -= existing.bytes.byteLength;
    }

    while (this.totalBytes + size > this.maxTotalBytes && this.entries.size > 0) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      const oldestEntry = this.entries.get(oldestKey);
      this.entries.delete(oldestKey);
      if (oldestEntry) {
        this.totalBytes -= oldestEntry.bytes.byteLength;
      }
    }

    this.entries.set(key, {
      bytes: payload.bytes,
      contentType: payload.contentType,
      expiresAtMs: this.now() + this.ttlMs,
    });
    this.totalBytes += size;
    return true;
  }

  async getOrFetch(
    key: string,
    fetcher: () => Promise<CachedImagePayload>
  ): Promise<ImageCacheResult> {
    const cached = this.get(key);
    if (cached) {
      return { ...cached, cacheStatus: "HIT" };
    }

    const existingPromise = this.inFlight.get(key);
    if (existingPromise) {
      return existingPromise;
    }

    const fetchPromise = (async (): Promise<ImageCacheResult> => {
      try {
        const payload = await fetcher();
        const stored = this.set(key, payload);
        return {
          ...payload,
          cacheStatus: stored ? "MISS" : "BYPASS",
        };
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, fetchPromise);
    return fetchPromise;
  }
}

export const artworkImageCache = new BoundedImageCache();
