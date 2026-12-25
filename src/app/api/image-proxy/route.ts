import { NextRequest, NextResponse } from "next/server";
import { isSupportedArtworkUrl } from "@/lib/spotify-url";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const FETCH_TIMEOUT_MS = 8_000;

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url")?.trim() ?? "";

  if (!rawUrl || !isSupportedArtworkUrl(rawUrl)) {
    return NextResponse.json(
      { error: "Invalid or unsupported artwork URL." },
      { status: 400 }
    );
  }

  try {
    const upstream = await fetch(rawUrl, {
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        Accept: "image/*",
      },
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Failed to fetch artwork image." },
        { status: 502 }
      );
    }

    // Re-check final URL after redirects to avoid open-redirect SSRF bypasses.
    if (upstream.url && !isSupportedArtworkUrl(upstream.url)) {
      return NextResponse.json(
        { error: "Artwork redirected to an unsupported host." },
        { status: 400 }
      );
    }

    const contentType = upstream.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("image/")) {
      return NextResponse.json(
        { error: "Upstream response is not an image." },
        { status: 415 }
      );
    }

    const contentLengthHeader = upstream.headers.get("content-length");
    if (contentLengthHeader) {
      const declaredSize = Number(contentLengthHeader);
      if (Number.isFinite(declaredSize) && declaredSize > MAX_IMAGE_BYTES) {
        return NextResponse.json(
          { error: "Artwork image exceeds the 5 MB limit." },
          { status: 413 }
        );
      }
    }

    const reader = upstream.body?.getReader();
    if (!reader) {
      return NextResponse.json(
        { error: "Empty artwork response body." },
        { status: 502 }
      );
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_IMAGE_BYTES) {
        await reader.cancel();
        return NextResponse.json(
          { error: "Artwork image exceeds the 5 MB limit." },
          { status: 413 }
        );
      }
      chunks.push(value);
    }

    const buffer = Buffer.concat(chunks, totalBytes);

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType.split(";")[0].trim(),
        "Cache-Control": "public, max-age=86400, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Image proxy error:", error);
    return NextResponse.json(
      { error: "Timed out or failed while fetching artwork." },
      { status: 502 }
    );
  }
}
