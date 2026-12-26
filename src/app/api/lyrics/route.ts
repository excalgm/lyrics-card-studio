import { NextRequest, NextResponse } from "next/server";
import type { LyricsResult } from "@/lib/types";
import { CACHE_CONTROL } from "@/lib/server/cache-policy";
import { fetchLyricsCached } from "@/lib/server/cached-api";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const artist = searchParams.get("artist")?.trim() ?? "";
  const primaryArtist = searchParams.get("primaryArtist")?.trim() ?? "";
  const track = searchParams.get("track")?.trim() ?? "";
  const album = searchParams.get("album")?.trim() ?? "";
  const durationRaw = searchParams.get("duration");
  const duration = durationRaw ? Number(durationRaw) : undefined;

  if (!artist || !track) {
    return NextResponse.json(
      { error: "Both 'artist' and 'track' query parameters are required." },
      {
        status: 400,
        headers: { "Cache-Control": CACHE_CONTROL.noStore },
      }
    );
  }

  try {
    const result = await fetchLyricsCached({
      artist,
      primaryArtist: primaryArtist || undefined,
      track,
      album: album || undefined,
      duration: Number.isFinite(duration) ? duration : undefined,
    });

    return NextResponse.json<LyricsResult>(result, {
      headers: {
        "Cache-Control": result.found
          ? CACHE_CONTROL.lyrics
          : CACHE_CONTROL.negativeLookup,
      },
    });
  } catch (error) {
    console.error("Lyrics lookup error:", error);
    return NextResponse.json(
      {
        lines: [],
        instrumental: false,
        found: false,
        source: "lrclib",
        error: "Failed to reach lyrics provider. You can still paste lyrics manually.",
      },
      {
        status: 502,
        headers: { "Cache-Control": CACHE_CONTROL.noStore },
      }
    );
  }
}
