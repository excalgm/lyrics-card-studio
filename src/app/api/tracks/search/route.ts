import { NextRequest, NextResponse } from "next/server";
import type { TrackSearchResponse } from "@/lib/types";
import {
  buildCanonicalSpotifyTrackUrl,
  extractSpotifyTrackId,
  isSpotifyInput,
  isSpotifyShortUrl,
} from "@/lib/spotify-url";
import {
  getSpotifyTrackById,
  isSpotifyConfigured,
  resolveSpotifyShortLink,
  searchSpotifyTracks,
} from "@/lib/server/spotify";
import {
  resolveSpotifyUrlViaOembed,
  searchItunesTracks,
} from "@/lib/server/itunes";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  if (!query) {
    return NextResponse.json<TrackSearchResponse>(
      { tracks: [], mode: isSpotifyConfigured() ? "spotify" : "fallback" },
      { status: 200 }
    );
  }

  const spotifyEnabled = isSpotifyConfigured();

  try {
    if (isSpotifyInput(query)) {
      let trackId = extractSpotifyTrackId(query);
      if (!trackId && isSpotifyShortUrl(query)) {
        trackId = await resolveSpotifyShortLink(query);
      }

      if (!trackId) {
        return NextResponse.json<TrackSearchResponse>(
          {
            tracks: [],
            mode: spotifyEnabled ? "spotify" : "fallback",
            error: "Could not resolve a valid Spotify track from that link.",
          },
          { status: 404 }
        );
      }

      const track = spotifyEnabled
        ? await getSpotifyTrackById(trackId)
        : await resolveSpotifyUrlViaOembed(buildCanonicalSpotifyTrackUrl(trackId));

      return NextResponse.json<TrackSearchResponse>({
        tracks: track ? [track] : [],
        mode: spotifyEnabled ? "spotify" : "fallback",
        ...(track ? {} : { error: "Track not found." }),
      });
    }

    const tracks = spotifyEnabled
      ? await searchSpotifyTracks(query)
      : await searchItunesTracks(query);

    return NextResponse.json<TrackSearchResponse>({
      tracks,
      mode: spotifyEnabled ? "spotify" : "fallback",
    });
  } catch (error) {
    console.error("Track search error:", error);
    return NextResponse.json<TrackSearchResponse>(
      {
        tracks: [],
        mode: spotifyEnabled ? "spotify" : "fallback",
        error: "Failed to fetch tracks right now. Please try again.",
      },
      { status: 502 }
    );
  }
}
