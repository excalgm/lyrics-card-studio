import type { TrackMetadata } from "@/lib/types";

const SPOTIFY_TRACK_ID_RE = /^[A-Za-z0-9]{22}$/;
const SPOTIFY_URI_RE = /^spotify:track:([A-Za-z0-9]{22})$/i;
const SPOTIFY_HOSTS = new Set(["open.spotify.com", "play.spotify.com"]);
const SPOTIFY_SHORT_HOSTS = new Set(["spotify.link", "spoti.fi"]);
const SPOTIFY_PATH_RE = /^(?:\/intl-[a-z]{2}(?:-[a-z0-9]+)?)?\/track\/([A-Za-z0-9]{22})(?:\/)?$/i;

const ALLOWED_ARTWORK_HOST_SUFFIXES = [
  ".scdn.co",
  ".spotifycdn.com",
  ".mzstatic.com",
];

/**
 * Extracts a 22-character Spotify track ID from a Spotify URL or URI.
 * Supports open.spotify.com, localized /intl-xx/ paths, play.spotify.com, and spotify:track: URIs.
 */
export function extractSpotifyTrackId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const uriMatch = trimmed.match(SPOTIFY_URI_RE);
  if (uriMatch) {
    return uriMatch[1];
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }
  if (!SPOTIFY_HOSTS.has(parsed.hostname.toLowerCase())) {
    return null;
  }

  const pathMatch = parsed.pathname.match(SPOTIFY_PATH_RE);
  if (!pathMatch || !SPOTIFY_TRACK_ID_RE.test(pathMatch[1])) {
    return null;
  }

  return pathMatch[1];
}

/**
 * Returns true if the input is a short Spotify share link (e.g. spotify.link or spoti.fi).
 */
export function isSpotifyShortUrl(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }
  if (parsed.username || parsed.password || parsed.port) {
    return false;
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!SPOTIFY_SHORT_HOSTS.has(hostname)) {
    return false;
  }

  return parsed.pathname.length > 1;
}

/**
 * Returns true when user input looks like a Spotify track link, short link, or URI.
 */
export function isSpotifyInput(input: string): boolean {
  return extractSpotifyTrackId(input) !== null || isSpotifyShortUrl(input);
}

/**
 * Strict SSRF guard for /api/image-proxy.
 * Allows only https:// URLs without credentials or explicit ports on allowlisted artwork CDN hosts.
 */
export function isSupportedArtworkUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") return false;
  if (parsed.username || parsed.password || parsed.port) return false;

  const hostname = parsed.hostname.toLowerCase();
  return ALLOWED_ARTWORK_HOST_SUFFIXES.some(
    (suffix) => hostname.endsWith(suffix) && hostname.length > suffix.length
  );
}

/**
 * Builds a canonical open.spotify.com URL for a valid track ID.
 */
export function buildCanonicalSpotifyTrackUrl(trackId: string): string {
  return `https://open.spotify.com/track/${trackId}`;
}

/**
 * Builds a same-origin proxied image URL for safe Canvas rendering and palette extraction.
 */
export function getProxiedImageUrl(coverUrl: string): string {
  return `/api/image-proxy?url=${encodeURIComponent(coverUrl)}`;
}

/**
 * Returns true when track metadata originated from Spotify (Web API or oEmbed)
 * and therefore requires Spotify brand attribution per Spotify Design Guidelines.
 */
export function isSpotifyMetadataTrack(
  track: Pick<TrackMetadata, "source">
): boolean {
  return track.source === "spotify" || track.source === "oembed";
}
