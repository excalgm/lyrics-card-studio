import type { TrackMetadata } from "@/lib/types";
import {
  buildCanonicalSpotifyTrackUrl,
  extractSpotifyTrackId,
  isSpotifyShortUrl,
} from "@/lib/spotify-url";

interface SpotifyTokenCache {
  accessToken: string;
  expiresAtMs: number;
}

interface SpotifyImage {
  url: string;
  height: number | null;
  width: number | null;
}

interface SpotifyTrackPayload {
  id: string;
  name: string;
  duration_ms: number;
  artists: Array<{ name: string }>;
  album: {
    name: string;
    images: SpotifyImage[];
  };
  external_urls?: {
    spotify?: string;
  };
}

let cachedToken: SpotifyTokenCache | null = null;
let pendingTokenPromise: Promise<string> | null = null;

const TOKEN_EXPIRY_BUFFER_MS = 60_000;
const REQUEST_TIMEOUT_MS = 8_000;
const MAX_SHORT_LINK_REDIRECTS = 5;
const SPOTIFY_REDIRECT_HOSTS = new Set([
  "spotify.link",
  "spoti.fi",
  "open.spotify.com",
  "play.spotify.com",
  "spotify.app.link",
  "link.tospotify.com",
]);

export function isSpotifyConfigured(): boolean {
  return Boolean(
    process.env.SPOTIFY_CLIENT_ID?.trim() &&
      process.env.SPOTIFY_CLIENT_SECRET?.trim()
  );
}

/**
 * Obtains a Spotify access token using the Client Credentials flow with
 * in-memory caching and deduplicated concurrent refreshes.
 */
export async function getSpotifyAccessToken(): Promise<string> {
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    throw new Error("Spotify API credentials are not configured.");
  }

  if (cachedToken && Date.now() < cachedToken.expiresAtMs - TOKEN_EXPIRY_BUFFER_MS) {
    return cachedToken.accessToken;
  }

  if (pendingTokenPromise) {
    return pendingTokenPromise;
  }

  pendingTokenPromise = (async () => {
    try {
      const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
      const response = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: "grant_type=client_credentials",
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new Error(
          `Spotify token request failed (${response.status}): ${body.slice(0, 200)}`
        );
      }

      const data = (await response.json()) as {
        access_token: string;
        expires_in: number;
      };

      cachedToken = {
        accessToken: data.access_token,
        expiresAtMs: Date.now() + data.expires_in * 1000,
      };
      return data.access_token;
    } finally {
      pendingTokenPromise = null;
    }
  })();

  return pendingTokenPromise;
}

function mapSpotifyTrack(track: SpotifyTrackPayload): TrackMetadata {
  const sortedImages = [...(track.album?.images ?? [])].sort(
    (a, b) => (b.width ?? 0) - (a.width ?? 0)
  );

  return {
    id: track.id,
    title: track.name,
    artists: track.artists.map((artist) => artist.name),
    album: track.album?.name ?? "",
    durationSec: Math.round((track.duration_ms ?? 0) / 1000),
    coverUrl: sortedImages[0]?.url ?? "",
    spotifyUrl: track.external_urls?.spotify ?? buildCanonicalSpotifyTrackUrl(track.id),
    source: "spotify",
  };
}

async function fetchSpotifyApi(url: string | URL): Promise<Response> {
  const token = await getSpotifyAccessToken();
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (response.status === 401) {
    await response.body?.cancel();
    cachedToken = null;
    const freshToken = await getSpotifyAccessToken();
    return fetch(url, {
      headers: {
        Authorization: `Bearer ${freshToken}`,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  }

  return response;
}

export async function searchSpotifyTracks(query: string): Promise<TrackMetadata[]> {
  const url = new URL("https://api.spotify.com/v1/search");
  url.searchParams.set("q", query);
  url.searchParams.set("type", "track");
  url.searchParams.set("limit", "10");

  const response = await fetchSpotifyApi(url);

  if (!response.ok) {
    throw new Error(`Spotify search failed with status ${response.status}`);
  }

  const data = (await response.json()) as {
    tracks?: { items?: SpotifyTrackPayload[] };
  };

  return (data.tracks?.items ?? []).map(mapSpotifyTrack);
}

export async function getSpotifyTrackById(trackId: string): Promise<TrackMetadata | null> {
  const response = await fetchSpotifyApi(
    `https://api.spotify.com/v1/tracks/${encodeURIComponent(trackId)}`
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Spotify track lookup failed with status ${response.status}`);
  }

  const data = (await response.json()) as SpotifyTrackPayload;
  return mapSpotifyTrack(data);
}

function isAllowedSpotifyRedirectUrl(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    if (parsed.username || parsed.password || parsed.port) {
      return false;
    }
    return SPOTIFY_REDIRECT_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Resolves a short Spotify link (spotify.link / spoti.fi) to a canonical track ID
 * by validating each redirect hop before fetching it.
 */
export async function resolveSpotifyShortLink(shortUrl: string): Promise<string | null> {
  if (!isSpotifyShortUrl(shortUrl)) {
    return null;
  }

  let currentUrl = shortUrl;

  for (let hop = 0; hop < MAX_SHORT_LINK_REDIRECTS; hop += 1) {
    const response = await fetch(currentUrl, {
      method: "GET",
      redirect: "manual",
      headers: {
        "User-Agent": "SpotifyLyricsVisualizer/1.0",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    await response.body?.cancel();

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        return null;
      }

      let nextUrl: string;
      try {
        nextUrl = new URL(location, currentUrl).toString();
      } catch {
        return null;
      }

      const trackId = extractSpotifyTrackId(nextUrl);
      if (trackId) {
        return trackId;
      }

      if (!isAllowedSpotifyRedirectUrl(nextUrl)) {
        return null;
      }

      currentUrl = nextUrl;
      continue;
    }

    if (response.status >= 500 || response.status === 429) {
      throw new Error(
        `Spotify short link resolution failed with status ${response.status}`
      );
    }

    return null;
  }

  return null;
}
