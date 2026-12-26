import { NextRequest, NextResponse } from "next/server";
import {
  extractSpotifyTrackId,
  isSpotifyShortUrl,
} from "@/lib/spotify-url";
import { isSpotifyConfigured } from "@/lib/server/spotify";
import { CACHE_CONTROL } from "@/lib/server/cache-policy";
import {
  getSpotifyTrackByIdCached,
  resolveSpotifyShortLinkCached,
  resolveSpotifyTrackViaOembedCached,
} from "@/lib/server/cached-api";

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url")?.trim() ?? "";

  if (!rawUrl) {
    return NextResponse.json(
      { error: "Missing required 'url' query parameter." },
      {
        status: 400,
        headers: { "Cache-Control": CACHE_CONTROL.noStore },
      }
    );
  }

  const spotifyEnabled = isSpotifyConfigured();

  try {
    let trackId = extractSpotifyTrackId(rawUrl);

    if (!trackId && isSpotifyShortUrl(rawUrl)) {
      trackId = await resolveSpotifyShortLinkCached(rawUrl);
    }

    if (!trackId) {
      return NextResponse.json(
        { error: "Unsupported or invalid Spotify track URL." },
        {
          status: 400,
          headers: { "Cache-Control": CACHE_CONTROL.noStore },
        }
      );
    }

    const track = spotifyEnabled
      ? await getSpotifyTrackByIdCached(trackId)
      : await resolveSpotifyTrackViaOembedCached(trackId);

    if (!track) {
      return NextResponse.json(
        { error: "Track not found." },
        {
          status: 404,
          headers: { "Cache-Control": CACHE_CONTROL.negativeLookup },
        }
      );
    }

    return NextResponse.json(
      {
        track,
        mode: spotifyEnabled ? "spotify" : "fallback",
      },
      {
        headers: { "Cache-Control": CACHE_CONTROL.trackMetadata },
      }
    );
  } catch (error) {
    console.error("Track resolve error:", error);
    return NextResponse.json(
      { error: "Failed to resolve Spotify track URL." },
      {
        status: 502,
        headers: { "Cache-Control": CACHE_CONTROL.noStore },
      }
    );
  }
}
