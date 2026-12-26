import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/image-proxy/route";

function makeRequest(artworkUrl: string): NextRequest {
  return new NextRequest(
    `http://localhost:3000/api/image-proxy?url=${encodeURIComponent(artworkUrl)}`
  );
}

describe("GET /api/image-proxy", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects image/svg+xml responses with 415", async () => {
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response("<svg onload=alert(1)></svg>", {
        status: 200,
        headers: { "content-type": "image/svg+xml; charset=utf-8" },
      })
    );

    const res = await GET(makeRequest("https://i.scdn.co/image/svg-test"));
    expect(res.status).toBe(415);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("serves raster images with CSP sandbox header and deduplicates #hash cache keys", async () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(bytes, {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      })
    );

    const first = await GET(makeRequest("https://i.scdn.co/image/cache-hash-test#v1"));
    expect(first.status).toBe(200);
    expect(first.headers.get("Content-Type")).toBe("image/jpeg");
    expect(first.headers.get("Content-Security-Policy")).toBe(
      "default-src 'none'; sandbox"
    );
    expect(first.headers.get("X-Image-Cache")).toBe("MISS");
    expect(new Uint8Array(await first.arrayBuffer())).toEqual(bytes);

    const second = await GET(makeRequest("https://i.scdn.co/image/cache-hash-test#v2"));
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Image-Cache")).toBe("HIT");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("blocks redirects to unsupported hosts before following them", async () => {
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: "http://169.254.169.254/latest/meta-data/" },
      })
    );

    const res = await GET(makeRequest("https://i.scdn.co/image/ssrf-redirect"));
    expect(res.status).toBe(400);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]?.redirect).toBe("manual");
  });

  it("follows valid allowlisted 302 redirects", async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    const fetchMock = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: "https://image-cdn-ak.spotifycdn.com/image/final.png" },
        })
      )
      .mockResolvedValueOnce(
        new Response(pngBytes, {
          status: 200,
          headers: { "content-type": "image/png" },
        })
      );

    const res = await GET(makeRequest("https://i.scdn.co/image/valid-redirect"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/png");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe(
      "https://image-cdn-ak.spotifycdn.com/image/final.png"
    );
  });

  it("aborts streaming responses that exceed the 5 MB limit with 413", async () => {
    const chunkSize = 2 * 1024 * 1024;
    let pulled = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(new Uint8Array(chunkSize));
        if (pulled >= 5) {
          controller.close();
        }
      },
    });

    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(stream, {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      })
    );

    const res = await GET(makeRequest("https://i.scdn.co/image/oversized-stream"));
    expect(res.status).toBe(413);
  });
});
