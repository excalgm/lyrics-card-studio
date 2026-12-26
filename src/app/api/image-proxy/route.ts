import { NextRequest, NextResponse } from "next/server";
import { isSupportedArtworkUrl } from "@/lib/spotify-url";
import { CACHE_CONTROL } from "@/lib/server/cache-policy";
import { artworkImageCache } from "@/lib/server/image-cache";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const FETCH_TIMEOUT_MS = 8_000;

class ArtworkProxyError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url")?.trim() ?? "";

  if (!rawUrl || !isSupportedArtworkUrl(rawUrl)) {
    return NextResponse.json(
      { error: "Invalid or unsupported artwork URL." },
      {
        status: 400,
        headers: { "Cache-Control": CACHE_CONTROL.noStore },
      }
    );
  }

  try {
    const result = await artworkImageCache.getOrFetch(rawUrl, async () => {
      const upstream = await fetch(rawUrl, {
        redirect: "follow",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          Accept: "image/*",
        },
      });

      if (!upstream.ok) {
        throw new ArtworkProxyError(502, "Failed to fetch artwork image.");
      }

      // Re-check final URL after redirects to avoid open-redirect SSRF bypasses.
      if (upstream.url && !isSupportedArtworkUrl(upstream.url)) {
        throw new ArtworkProxyError(
          400,
          "Artwork redirected to an unsupported host."
        );
      }

      const contentType = upstream.headers.get("content-type") ?? "";
      if (!contentType.toLowerCase().startsWith("image/")) {
        throw new ArtworkProxyError(415, "Upstream response is not an image.");
      }

      const contentLengthHeader = upstream.headers.get("content-length");
      if (contentLengthHeader) {
        const declaredSize = Number(contentLengthHeader);
        if (Number.isFinite(declaredSize) && declaredSize > MAX_IMAGE_BYTES) {
          throw new ArtworkProxyError(
            413,
            "Artwork image exceeds the 5 MB limit."
          );
        }
      }

      const reader = upstream.body?.getReader();
      if (!reader) {
        throw new ArtworkProxyError(502, "Empty artwork response body.");
      }

      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_IMAGE_BYTES) {
          await reader.cancel();
          throw new ArtworkProxyError(
            413,
            "Artwork image exceeds the 5 MB limit."
          );
        }
        chunks.push(value);
      }

      const buffer = Buffer.concat(chunks, totalBytes);
      return {
        bytes: new Uint8Array(buffer),
        contentType: contentType.split(";")[0].trim(),
      };
    });

    return new NextResponse(Buffer.from(result.bytes), {
      status: 200,
      headers: {
        "Content-Type": result.contentType,
        "Cache-Control": CACHE_CONTROL.artwork,
        "X-Image-Cache": result.cacheStatus,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof ArtworkProxyError) {
      return NextResponse.json(
        { error: error.message },
        {
          status: error.status,
          headers: { "Cache-Control": CACHE_CONTROL.noStore },
        }
      );
    }

    console.error("Image proxy error:", error);
    return NextResponse.json(
      { error: "Timed out or failed while fetching artwork." },
      {
        status: 502,
        headers: { "Cache-Control": CACHE_CONTROL.noStore },
      }
    );
  }
}
