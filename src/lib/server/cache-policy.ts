export interface CacheLifeConfig {
  readonly stale: number;
  readonly revalidate: number;
  readonly expire: number;
}

/**
 * Shared server-side cache lifetime profiles (in seconds) for Next.js `use cache: remote`.
 * Inline objects are used so `npx tsc --noEmit` works on a clean checkout without `next typegen`.
 */
export const CACHE_LIFE = {
  trackSearch: { stale: 300, revalidate: 3600, expire: 86400 },
  trackMetadata: { stale: 3600, revalidate: 86400, expire: 604800 },
  lyrics: { stale: 3600, revalidate: 86400, expire: 604800 },
  negativeLookup: { stale: 60, revalidate: 300, expire: 1800 },
} as const satisfies Record<string, CacheLifeConfig>;

/**
 * HTTP `Cache-Control` headers for CDN / reverse-proxy (Vercel Edge, Nginx, Cloudflare) and browser caching.
 */
export const CACHE_CONTROL = {
  trackSearch: "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
  trackMetadata: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
  lyrics: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
  negativeLookup: "public, max-age=60, s-maxage=300, stale-while-revalidate=1800",
  artwork: "public, max-age=86400, s-maxage=604800, immutable",
  noStore: "no-store",
} as const;

export interface NormalizedLyricsLookup {
  artist: string;
  primaryArtist: string;
  track: string;
  album: string;
  duration: number;
}

/**
 * Normalizes a track search query to maximize server-side cache hit rates.
 */
export function normalizeSearchQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Normalizes a Spotify short share URL (host casing, https protocol, hash, trailing slash).
 */
export function normalizeShortUrl(shortUrl: string): string {
  const trimmed = shortUrl.trim();
  if (!trimmed) return "";

  try {
    const parsed = new URL(trimmed);
    parsed.protocol = "https:";
    parsed.hash = "";
    if (parsed.pathname.length > 1 && parsed.pathname.endsWith("/")) {
      parsed.pathname = parsed.pathname.replace(/\/+$/, "");
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

/**
 * Normalizes LRCLIB lookup parameters into deterministic primitive cache-key values.
 */
export function normalizeLyricsLookup(params: {
  artist: string;
  primaryArtist?: string;
  track: string;
  album?: string;
  duration?: number;
}): NormalizedLyricsLookup {
  const duration =
    params.duration !== undefined &&
    Number.isFinite(params.duration) &&
    params.duration > 0
      ? Math.round(params.duration)
      : 0;

  return {
    artist: normalizeSearchQuery(params.artist),
    primaryArtist: normalizeSearchQuery(params.primaryArtist ?? ""),
    track: normalizeSearchQuery(params.track),
    album: normalizeSearchQuery(params.album ?? ""),
    duration,
  };
}
