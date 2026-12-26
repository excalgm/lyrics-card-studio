import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchLyricsFromLrclib } from "@/lib/server/lyrics";

describe("fetchLyricsFromLrclib", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("prefers a 1s-off candidate over a candidate missing duration", async () => {
    vi.spyOn(global, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              plainLyrics: "Cover without duration",
            },
            {
              duration: 201,
              plainLyrics: "Original track line",
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );

    const result = await fetchLyricsFromLrclib({
      artist: "Some Artist",
      track: "Some Song",
      duration: 200,
    });

    expect(result.found).toBe(true);
    expect(result.lines).toEqual(["Original track line"]);
  });

  it("tie-breaks two candidates missing duration cleanly without NaN", async () => {
    vi.spyOn(global, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            { syncedLyrics: "[00:01.00] Synced only line" },
            { plainLyrics: "Plain lyrics line" },
          ]),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );

    const result = await fetchLyricsFromLrclib({
      artist: "Some Artist",
      track: "Some Song",
      duration: 200,
    });

    expect(result.found).toBe(true);
    expect(result.lines).toEqual(["Plain lyrics line"]);
  });

  it("keeps commas and ampersands intact for single artist names", async () => {
    const fetchMock = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );

    await fetchLyricsFromLrclib({
      artist: "Tyler, The Creator",
      track: "EARFQUAKE",
    });

    const searchUrl = new URL(String(fetchMock.mock.calls[1][0]));
    expect(searchUrl.searchParams.get("q")).toBe("Tyler, The Creator EARFQUAKE");

    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );

    await fetchLyricsFromLrclib({
      artist: "Simon & Garfunkel",
      track: "The Sound of Silence",
    });

    const secondSearchUrl = new URL(String(fetchMock.mock.calls[1][0]));
    expect(secondSearchUrl.searchParams.get("q")).toBe(
      "Simon & Garfunkel The Sound of Silence"
    );
  });

  it("uses explicit primaryArtist on fallback when multiple artists are present", async () => {
    const fetchMock = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([{ plainLyrics: "Matched via primary artist" }]),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );

    const result = await fetchLyricsFromLrclib({
      artist: "Daft Punk, Julian Casablancas",
      primaryArtist: "Daft Punk",
      track: "Instant Crush",
    });

    expect(result.lines).toEqual(["Matched via primary artist"]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const cleanedExactUrl = new URL(String(fetchMock.mock.calls[1][0]));
    expect(cleanedExactUrl.searchParams.get("artist_name")).toBe("Daft Punk");
    const searchUrl = new URL(String(fetchMock.mock.calls[2][0]));
    expect(searchUrl.searchParams.get("q")).toBe("Daft Punk Instant Crush");
  });

  it("fails fast on 503 during step 1 instead of firing fallback requests", async () => {
    const fetchMock = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(new Response("Service Unavailable", { status: 503 }));

    await expect(
      fetchLyricsFromLrclib({
        artist: "Daft Punk",
        track: "Instant Crush (feat. Julian Casablancas)",
      })
    ).rejects.toThrow("LRCLIB exact lookup failed (503)");

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
