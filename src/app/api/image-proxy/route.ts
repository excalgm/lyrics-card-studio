import { NextRequest, NextResponse } from "next/server";
import { isSupportedArtworkUrl } from "@/lib/spotify-url";
import { CACHE_CONTROL } from "@/lib/server/cache-policy";
import { artworkImageCache } from "@/lib/server/image-cache";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const FETCH_TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 3;
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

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

  const parsedInitial = new URL(rawUrl);
  parsedInitial.hash = "";
  const normalizedUrl = parsedInitial.toString();

  try {
    const result = await artworkImageCache.getOrFetch(normalizedUrl, async () => {
      let currentUrl = normalizedUrl;
      let upstream: Response | null = null;

      for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
        const res = await fetch(currentUrl, {
          redirect: "manual",
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          headers: {
            Accept: "image/*",
          },
        });

        if (res.status >= 300 && res.status < 400) {
          await res.body?.cancel();
          const location = res.headers.get("location");
          if (!location || hop === MAX_REDIRECTS) {
            throw new ArtworkProxyError(502, "Failed to follow artwork redirect.");
          }
          const next = new URL(location, currentUrl);
          next.hash = "";
          if (!isSupportedArtworkUrl(next.toString())) {
            throw new ArtworkProxyError(
              400,
              "Artwork redirected to an unsupported host."
            );
          }
          currentUrl = next.toString();
          continue;
        }

        upstream = res;
        break;
      }

      if (!upstream || !upstream.ok) {
        await upstream?.body?.cancel();
        throw new ArtworkProxyError(502, "Failed to fetch artwork image.");
      }

      const contentType = upstream.headers.get("content-type") ?? "";
      const mimeType = contentType.split(";")[0].trim().toLowerCase();
      if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
        await upstream.body?.cancel();
        throw new ArtworkProxyError(
          415,
          "Upstream response is not a supported image."
        );
      }

      const contentLengthHeader = upstream.headers.get("content-length");
      if (contentLengthHeader) {
        const declaredSize = Number(contentLengthHeader);
        if (Number.isFinite(declaredSize) && declaredSize > MAX_IMAGE_BYTES) {
          await upstream.body?.cancel();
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
        bytes: new Uint8Array(
          buffer.buffer as ArrayBuffer,
          buffer.byteOffset,
          buffer.byteLength
        ),
        contentType: mimeType,
      };
    });

    const responseBody = new Uint8Array(
      result.bytes.buffer as ArrayBuffer,
      result.bytes.byteOffset,
      result.bytes.byteLength
    );

    return new NextResponse(responseBody, {
      status: 200,
      headers: {
        "Content-Type": result.contentType,
        "Cache-Control": CACHE_CONTROL.artwork,
        "X-Image-Cache": result.cacheStatus,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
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
