import { NextRequest, NextResponse } from "next/server";
import type { TrackSearchResponse } from "@/lib/types";
import {
  extractSpotifyTrackId,
  isSpotifyInput,
  isSpotifyShortUrl,
} from "@/lib/spotify-url";
import { isSpotifyConfigured } from "@/lib/server/spotify";
import { CACHE_CONTROL } from "@/lib/server/cache-policy";
import {
  getSpotifyTrackByIdCached,
  resolveSpotifyShortLinkCached,
  resolveSpotifyTrackViaOembedCached,
  searchItunesTracksCached,
  searchSpotifyTracksCached,
} from "@/lib/server/cached-api";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const spotifyEnabled = isSpotifyConfigured();

  if (!query) {
    return NextResponse.json<TrackSearchResponse>(
      { tracks: [], mode: spotifyEnabled ? "spotify" : "fallback" },
      {
        status: 200,
        headers: { "Cache-Control": CACHE_CONTROL.noStore },
      }
    );
  }

  try {
    if (isSpotifyInput(query)) {
      let trackId = extractSpotifyTrackId(query);
      if (!trackId && isSpotifyShortUrl(query)) {
        trackId = await resolveSpotifyShortLinkCached(query);
      }

      if (!trackId) {
        return NextResponse.json<TrackSearchResponse>(
          {
            tracks: [],
            mode: spotifyEnabled ? "spotify" : "fallback",
            error: "Could not resolve a valid Spotify track from that link.",
            errorCode: "invalid_spotify_link",
          },
          {
            status: 404,
            headers: { "Cache-Control": CACHE_CONTROL.negativeLookup },
          }
        );
      }

      const track = spotifyEnabled
        ? await getSpotifyTrackByIdCached(trackId)
        : await resolveSpotifyTrackViaOembedCached(trackId);

      return NextResponse.json<TrackSearchResponse>(
        {
          tracks: track ? [track] : [],
          mode: spotifyEnabled ? "spotify" : "fallback",
          ...(track
            ? {}
            : { error: "Track not found.", errorCode: "track_not_found" }),
        },
        {
          headers: {
            "Cache-Control": track
              ? CACHE_CONTROL.trackMetadata
              : CACHE_CONTROL.negativeLookup,
          },
        }
      );
    }

    const tracks = spotifyEnabled
      ? await searchSpotifyTracksCached(query)
      : await searchItunesTracksCached(query);

    return NextResponse.json<TrackSearchResponse>(
      {
        tracks,
        mode: spotifyEnabled ? "spotify" : "fallback",
      },
      {
        headers: {
          "Cache-Control":
            tracks.length > 0
              ? CACHE_CONTROL.trackSearch
              : CACHE_CONTROL.negativeLookup,
        },
      }
    );
  } catch (error) {
    console.error("Track search error:", error);
    return NextResponse.json<TrackSearchResponse>(
      {
        tracks: [],
        mode: spotifyEnabled ? "spotify" : "fallback",
        error: "Failed to fetch tracks right now. Please try again.",
        errorCode: "tracks_fetch_failed",
      },
      {
        status: 502,
        headers: { "Cache-Control": CACHE_CONTROL.noStore },
      }
    );
  }
}
