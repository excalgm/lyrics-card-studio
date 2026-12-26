import { cacheLife } from "next/cache";
import type { LyricsResult, TrackMetadata } from "@/lib/types";
import { buildCanonicalSpotifyTrackUrl } from "@/lib/spotify-url";
import {
  CACHE_LIFE,
  normalizeLyricsLookup,
  normalizeSearchQuery,
  normalizeShortUrl,
} from "@/lib/server/cache-policy";
import {
  getSpotifyTrackById,
  resolveSpotifyShortLink,
  searchSpotifyTracks,
} from "@/lib/server/spotify";
import {
  resolveSpotifyUrlViaOembed,
  searchItunesTracks,
} from "@/lib/server/itunes";
import { fetchLyricsFromLrclib } from "@/lib/server/lyrics";

async function searchSpotifyTracksRemote(
  normalizedQuery: string
): Promise<TrackMetadata[]> {
  "use cache: remote";
  const tracks = await searchSpotifyTracks(normalizedQuery);
  if (tracks.length > 0) {
    cacheLife(CACHE_LIFE.trackSearch);
  } else {
    cacheLife(CACHE_LIFE.negativeLookup);
  }
  return tracks;
}

export async function searchSpotifyTracksCached(
  query: string
): Promise<TrackMetadata[]> {
  const normalized = normalizeSearchQuery(query);
  if (!normalized) return [];
  return searchSpotifyTracksRemote(normalized);
}

export async function getSpotifyTrackByIdCached(
  trackId: string
): Promise<TrackMetadata | null> {
  "use cache: remote";
  const track = await getSpotifyTrackById(trackId);
  if (track) {
    cacheLife(CACHE_LIFE.trackMetadata);
  } else {
    cacheLife(CACHE_LIFE.negativeLookup);
  }
  return track;
}

async function resolveSpotifyShortLinkRemote(
  normalizedUrl: string
): Promise<string | null> {
  "use cache: remote";
  const trackId = await resolveSpotifyShortLink(normalizedUrl);
  if (trackId) {
    cacheLife(CACHE_LIFE.trackMetadata);
  } else {
    cacheLife(CACHE_LIFE.negativeLookup);
  }
  return trackId;
}

export async function resolveSpotifyShortLinkCached(
  shortUrl: string
): Promise<string | null> {
  const normalized = normalizeShortUrl(shortUrl);
  if (!normalized) return null;
  return resolveSpotifyShortLinkRemote(normalized);
}

async function searchItunesTracksRemote(
  normalizedQuery: string
): Promise<TrackMetadata[]> {
  "use cache: remote";
  const tracks = await searchItunesTracks(normalizedQuery);
  if (tracks.length > 0) {
    cacheLife(CACHE_LIFE.trackSearch);
  } else {
    cacheLife(CACHE_LIFE.negativeLookup);
  }
  return tracks;
}

export async function searchItunesTracksCached(
  query: string
): Promise<TrackMetadata[]> {
  const normalized = normalizeSearchQuery(query);
  if (!normalized) return [];
  return searchItunesTracksRemote(normalized);
}

export async function resolveSpotifyTrackViaOembedCached(
  trackId: string
): Promise<TrackMetadata | null> {
  "use cache: remote";
  const track = await resolveSpotifyUrlViaOembed(
    buildCanonicalSpotifyTrackUrl(trackId)
  );
  if (track) {
    cacheLife(CACHE_LIFE.trackMetadata);
  } else {
    cacheLife(CACHE_LIFE.negativeLookup);
  }
  return track;
}

async function fetchLyricsRemote(
  artist: string,
  primaryArtist: string,
  track: string,
  album: string,
  duration: number
): Promise<LyricsResult> {
  "use cache: remote";
  const result = await fetchLyricsFromLrclib({
    artist,
    primaryArtist: primaryArtist || undefined,
    track,
    album: album || undefined,
    duration: duration > 0 ? duration : undefined,
  });
  if (result.found) {
    cacheLife(CACHE_LIFE.lyrics);
  } else {
    cacheLife(CACHE_LIFE.negativeLookup);
  }
  return result;
}

export async function fetchLyricsCached(params: {
  artist: string;
  primaryArtist?: string;
  track: string;
  album?: string;
  duration?: number;
}): Promise<LyricsResult> {
  const normalized = normalizeLyricsLookup(params);
  return fetchLyricsRemote(
    normalized.artist,
    normalized.primaryArtist,
    normalized.track,
    normalized.album,
    normalized.duration
  );
}
