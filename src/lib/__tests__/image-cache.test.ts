import { describe, expect, it, vi } from "vitest";
import {
  BoundedImageCache,
  type CachedImagePayload,
} from "@/lib/server/image-cache";

function makePayload(size: number, fill: number, contentType = "image/jpeg"): CachedImagePayload {
  return {
    bytes: new Uint8Array(size).fill(fill),
    contentType,
  };
}

describe("BoundedImageCache", () => {
  it("serves MISS on first fetch and HIT on subsequent fetch", async () => {
    const cache = new BoundedImageCache({ maxTotalBytes: 100, maxEntryBytes: 50 });
    const fetcher = vi.fn(async () => makePayload(10, 1));

    const first = await cache.getOrFetch("https://i.scdn.co/a", fetcher);
    const second = await cache.getOrFetch("https://i.scdn.co/a", fetcher);

    expect(first.cacheStatus).toBe("MISS");
    expect(second.cacheStatus).toBe("HIT");
    expect(second.contentType).toBe("image/jpeg");
    expect(second.bytes).toEqual(first.bytes);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(cache.size).toBe(1);
    expect(cache.byteSize).toBe(10);
  });

  it("evicts the least-recently-used entry when maxTotalBytes would be exceeded", async () => {
    const cache = new BoundedImageCache({ maxTotalBytes: 25, maxEntryBytes: 20 });

    cache.set("a", makePayload(10, 1));
    cache.set("b", makePayload(10, 2));
    // Touch "a" so "b" becomes least-recently-used.
    expect(cache.get("a")?.bytes[0]).toBe(1);

    cache.set("c", makePayload(10, 3));

    expect(cache.get("b")).toBeNull();
    expect(cache.get("a")?.bytes[0]).toBe(1);
    expect(cache.get("c")?.bytes[0]).toBe(3);
    expect(cache.byteSize).toBe(20);
  });

  it("returns BYPASS and does not evict existing entries when payload exceeds maxEntryBytes", async () => {
    const cache = new BoundedImageCache({ maxTotalBytes: 100, maxEntryBytes: 20 });
    cache.set("small", makePayload(10, 7));

    const large = await cache.getOrFetch("large", async () => makePayload(30, 9));

    expect(large.cacheStatus).toBe("BYPASS");
    expect(large.bytes.byteLength).toBe(30);
    expect(cache.get("small")?.bytes[0]).toBe(7);
    expect(cache.get("large")).toBeNull();
    expect(cache.byteSize).toBe(10);
  });

  it("expires entries after ttlMs using the provided clock", async () => {
    let nowMs = 1_000;
    const cache = new BoundedImageCache({
      maxTotalBytes: 100,
      maxEntryBytes: 50,
      ttlMs: 5_000,
      now: () => nowMs,
    });

    cache.set("a", makePayload(12, 4));
    expect(cache.get("a")).not.toBeNull();

    nowMs = 6_000;
    expect(cache.get("a")).toBeNull();
    expect(cache.size).toBe(0);
    expect(cache.byteSize).toBe(0);
  });

  it("coalesces concurrent in-flight requests for the same key", async () => {
    const cache = new BoundedImageCache({ maxTotalBytes: 100, maxEntryBytes: 50 });
    let resolveFetch!: (value: CachedImagePayload) => void;
    const fetcher = vi.fn(
      () =>
        new Promise<CachedImagePayload>((resolve) => {
          resolveFetch = resolve;
        })
    );

    const p1 = cache.getOrFetch("same", fetcher);
    const p2 = cache.getOrFetch("same", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);

    resolveFetch(makePayload(8, 5));
    const [r1, r2] = await Promise.all([p1, p2]);

    expect(r1.bytes[0]).toBe(5);
    expect(r2.bytes[0]).toBe(5);
    expect(r1.cacheStatus).toBe("MISS");
    expect(r2.cacheStatus).toBe("MISS");
    expect(cache.byteSize).toBe(8);
  });

  it("does not cache rejected fetches and allows subsequent retries", async () => {
    const cache = new BoundedImageCache({ maxTotalBytes: 100, maxEntryBytes: 50 });
    const fetcher = vi
      .fn<() => Promise<CachedImagePayload>>()
      .mockRejectedValueOnce(new Error("upstream down"))
      .mockResolvedValueOnce(makePayload(6, 2));

    await expect(cache.getOrFetch("flaky", fetcher)).rejects.toThrow("upstream down");
    expect(cache.size).toBe(0);

    const retry = await cache.getOrFetch("flaky", fetcher);
    expect(retry.cacheStatus).toBe("MISS");
    expect(retry.bytes[0]).toBe(2);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
