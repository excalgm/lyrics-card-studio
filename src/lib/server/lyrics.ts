import type { LyricsResult } from "@/lib/types";
import {
  cleanTrackTitleForSearch,
  parseLyricsToLines,
} from "@/lib/lyrics-parser";

interface LrclibRecord {
  id?: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

const LRCLIB_USER_AGENT =
  "SpotifyLyricsVisualizer/1.0 (https://github.com/local/spotify-lyrics-visualizer)";
const REQUEST_TIMEOUT_MS = 8_000;

async function fetchExactLyrics(params: {
  artist: string;
  track: string;
  album?: string;
  duration?: number;
}): Promise<LrclibRecord | null> {
  const url = new URL("https://lrclib.net/api/get");
  url.searchParams.set("artist_name", params.artist);
  url.searchParams.set("track_name", params.track);
  if (params.album) {
    url.searchParams.set("album_name", params.album);
  }
  if (params.duration && params.duration > 0) {
    url.searchParams.set("duration", String(Math.round(params.duration)));
  }

  const response = await fetch(url, {
    headers: {
      "User-Agent": LRCLIB_USER_AGENT,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`LRCLIB exact lookup failed (${response.status})`);
  }

  return (await response.json()) as LrclibRecord;
}

async function searchLrclibCandidates(query: string): Promise<LrclibRecord[]> {
  const url = new URL("https://lrclib.net/api/search");
  url.searchParams.set("q", query);

  const response = await fetch(url, {
    headers: {
      "User-Agent": LRCLIB_USER_AGENT,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`LRCLIB search failed (${response.status})`);
  }

  const data = (await response.json()) as unknown;
  return Array.isArray(data) ? (data as LrclibRecord[]) : [];
}

function toLyricsResult(record: LrclibRecord | null): LyricsResult | null {
  if (!record) return null;

  if (record.instrumental) {
    return {
      lines: [],
      instrumental: true,
      found: true,
      source: "lrclib",
    };
  }

  const lines = parseLyricsToLines(record.plainLyrics, record.syncedLyrics);
  if (lines.length === 0) {
    return null;
  }

  return {
    lines,
    instrumental: false,
    found: true,
    source: "lrclib",
  };
}

function pickBestCandidate(
  candidates: LrclibRecord[],
  targetDuration?: number
): LrclibRecord | null {
  const withLyrics = candidates.filter(
    (item) =>
      Boolean(item.plainLyrics?.trim()) ||
      Boolean(item.syncedLyrics?.trim()) ||
      item.instrumental
  );

  if (withLyrics.length === 0) return null;

  const nonInstrumental = withLyrics.filter((item) => !item.instrumental);
  const pool = nonInstrumental.length > 0 ? nonInstrumental : withLyrics;

  if (!targetDuration || targetDuration <= 0) {
    return pool.find((item) => item.plainLyrics?.trim()) ?? pool[0];
  }

  return [...pool].sort((a, b) => {
    const aHasPlain = a.plainLyrics?.trim() ? 0 : 1;
    const bHasPlain = b.plainLyrics?.trim() ? 0 : 1;
    const aDiff =
      a.duration != null
        ? Math.abs(a.duration - targetDuration)
        : Number.POSITIVE_INFINITY;
    const bDiff =
      b.duration != null
        ? Math.abs(b.duration - targetDuration)
        : Number.POSITIVE_INFINITY;

    // Strongly prefer tracks within 5s duration match, then prefer plain lyrics.
    if (
      aDiff !== bDiff &&
      (!Number.isFinite(aDiff) ||
        !Number.isFinite(bDiff) ||
        Math.abs(aDiff - bDiff) > 5)
    ) {
      return aDiff - bDiff;
    }
    return aHasPlain - bHasPlain || (aDiff === bDiff ? 0 : aDiff - bDiff);
  })[0];
}

/**
 * Fetches lyrics from LRCLIB via exact metadata match, with cleaned-title
 * and full-text search fallbacks.
 */
export async function fetchLyricsFromLrclib(params: {
  artist: string;
  primaryArtist?: string;
  track: string;
  album?: string;
  duration?: number;
}): Promise<LyricsResult> {
  const artist = params.artist.trim();
  const track = params.track.trim();
  const cleanedTitle = cleanTrackTitleForSearch(track);
  const primaryArtist = params.primaryArtist?.trim() || artist;

  // 1. Exact lookup with original metadata (throws on 5xx/429/timeout to fail fast).
  const exact = await fetchExactLyrics({
    artist,
    track,
    album: params.album,
    duration: params.duration,
  });
  const exactResult = toLyricsResult(exact);
  if (exactResult) return exactResult;

  // 2. Exact lookup with primary artist & cleaned title if different.
  if (cleanedTitle && (cleanedTitle !== track || primaryArtist !== artist)) {
    const cleanedExact = await fetchExactLyrics({
      artist: primaryArtist,
      track: cleanedTitle,
      duration: params.duration,
    });
    const cleanedResult = toLyricsResult(cleanedExact);
    if (cleanedResult) return cleanedResult;
  }

  // 3. Fallback search query.
  const searchQuery = `${primaryArtist} ${cleanedTitle || track}`.trim();
  const candidates = await searchLrclibCandidates(searchQuery);
  const best = pickBestCandidate(candidates, params.duration);
  const bestResult = toLyricsResult(best);
  if (bestResult) return bestResult;

  return {
    lines: [],
    instrumental: false,
    found: false,
    source: "lrclib",
  };
}
