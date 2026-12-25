import { NextRequest, NextResponse } from "next/server";
import {
  buildCanonicalSpotifyTrackUrl,
  extractSpotifyTrackId,
  isSpotifyShortUrl,
} from "@/lib/spotify-url";
import {
  getSpotifyTrackById,
  isSpotifyConfigured,
  resolveSpotifyShortLink,
} from "@/lib/server/spotify";
import { resolveSpotifyUrlViaOembed } from "@/lib/server/itunes";

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url")?.trim() ?? "";

  if (!rawUrl) {
    return NextResponse.json(
      { error: "Missing required 'url' query parameter." },
      { status: 400 }
    );
  }

  const spotifyEnabled = isSpotifyConfigured();

  try {
    let trackId = extractSpotifyTrackId(rawUrl);

    if (!trackId && isSpotifyShortUrl(rawUrl)) {
      trackId = await resolveSpotifyShortLink(rawUrl);
    }

    if (!trackId) {
      return NextResponse.json(
        { error: "Unsupported or invalid Spotify track URL." },
        { status: 400 }
      );
    }

    const track = spotifyEnabled
      ? await getSpotifyTrackById(trackId)
      : await resolveSpotifyUrlViaOembed(buildCanonicalSpotifyTrackUrl(trackId));

    if (!track) {
      return NextResponse.json({ error: "Track not found." }, { status: 404 });
    }

    return NextResponse.json({
      track,
      mode: spotifyEnabled ? "spotify" : "fallback",
    });
  } catch (error) {
    console.error("Track resolve error:", error);
    return NextResponse.json(
      { error: "Failed to resolve Spotify track URL." },
      { status: 502 }
    );
  }
}
