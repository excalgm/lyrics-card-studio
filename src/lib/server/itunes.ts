import type { TrackMetadata } from "@/lib/types";
import {
  buildCanonicalSpotifyTrackUrl,
  extractSpotifyTrackId,
} from "@/lib/spotify-url";

interface ItunesTrackPayload {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  trackTimeMillis?: number;
  artworkUrl100?: string;
}

interface SpotifyOembedPayload {
  title?: string;
  thumbnail_url?: string;
}

const REQUEST_TIMEOUT_MS = 8_000;

function upgradeItunesArtwork(url?: string): string {
  if (!url) return "";
  return url.replace(/\/\d+x\d+bb\./i, "/600x600bb.");
}

function mapItunesTrack(item: ItunesTrackPayload): TrackMetadata | null {
  if (!item.trackName || !item.artistName) {
    return null;
  }

  return {
    id: `itunes-${item.trackId ?? `${item.artistName}-${item.trackName}`}`,
    title: item.trackName,
    artists: [item.artistName],
    album: item.collectionName ?? "",
    durationSec: Math.round((item.trackTimeMillis ?? 0) / 1000),
    coverUrl: upgradeItunesArtwork(item.artworkUrl100),
    source: "itunes",
  };
}

/**
 * Fallback track search using the public iTunes Search API.
 * Requires no API key and provides high-resolution album covers.
 */
export async function searchItunesTracks(query: string): Promise<TrackMetadata[]> {
  const url = new URL("https://itunes.apple.com/search");
  url.searchParams.set("term", query);
  url.searchParams.set("entity", "song");
  url.searchParams.set("limit", "10");

  const response = await fetch(url, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`iTunes search failed with status ${response.status}`);
  }

  const data = (await response.json()) as { results?: ItunesTrackPayload[] };
  return (data.results ?? [])
    .map(mapItunesTrack)
    .filter((track): track is TrackMetadata => track !== null);
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

/**
 * Best-effort artist extraction from a Spotify public track page's OpenGraph metadata.
 */
async function extractArtistFromSpotifyPage(canonicalUrl: string): Promise<string | null> {
  try {
    const response = await fetch(canonicalUrl, {
      headers: {
        "User-Agent": "SpotifyLyricsVisualizer/1.0",
        Accept: "text/html",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) return null;
    const html = await response.text();

    // Common format: <meta property="og:description" content="Artist · Song · Album · Year" />
    const ogDescMatch = html.match(
      /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i
    );
    if (ogDescMatch) {
      const desc = decodeHtmlEntities(ogDescMatch[1]);
      const parts = desc.split("·").map((part) => part.trim());
      if (parts[0]) return parts[0];
    }

    // Fallback format: <title>Song Title - song and lyrics by Artist | Spotify</title>
    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    if (titleMatch) {
      const titleText = decodeHtmlEntities(titleMatch[1]);
      const byMatch = titleText.match(/by\s+([^|]+)\|/i);
      if (byMatch?.[1]) {
        return byMatch[1].trim();
      }
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Resolves a Spotify track URL in fallback mode (without Spotify API keys)
 * via Spotify oEmbed, optionally enriched with artist/album/duration from iTunes.
 */
export async function resolveSpotifyUrlViaOembed(
  trackUrl: string
): Promise<TrackMetadata | null> {
  const trackId = extractSpotifyTrackId(trackUrl);
  if (!trackId) {
    return null;
  }

  const canonicalUrl = buildCanonicalSpotifyTrackUrl(trackId);
  const oembedUrl = new URL("https://open.spotify.com/oembed");
  oembedUrl.searchParams.set("url", canonicalUrl);

  const response = await fetch(oembedUrl, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (response.status >= 500 || response.status === 429) {
    throw new Error(`Spotify oEmbed request failed with status ${response.status}`);
  }

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as SpotifyOembedPayload;
  if (!data.title) {
    return null;
  }

  const artistFromPage = await extractArtistFromSpotifyPage(canonicalUrl);
  const searchQuery = artistFromPage
    ? `${artistFromPage} ${data.title}`
    : data.title;

  let enriched: TrackMetadata | undefined;
  try {
    const candidates = await searchItunesTracks(searchQuery);
    const normalizedTitle = data.title.toLowerCase();
    enriched =
      candidates.find((item) => item.title.toLowerCase() === normalizedTitle) ??
      candidates[0];
  } catch {
    enriched = undefined;
  }

  return {
    id: trackId,
    title: data.title,
    artists: artistFromPage
      ? [artistFromPage]
      : (enriched?.artists ?? ["Unknown Artist"]),
    album: enriched?.album ?? "",
    durationSec: enriched?.durationSec ?? 0,
    coverUrl: data.thumbnail_url || enriched?.coverUrl || "",
    spotifyUrl: canonicalUrl,
    source: "oembed",
  };
}
