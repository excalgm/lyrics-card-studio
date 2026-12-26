import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getSpotifyTrackById,
  resolveSpotifyShortLink,
} from "@/lib/server/spotify";

describe("Spotify server helpers", () => {
  const originalClientId = process.env.SPOTIFY_CLIENT_ID;
  const originalClientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  beforeEach(() => {
    process.env.SPOTIFY_CLIENT_ID = "test-client-id";
    process.env.SPOTIFY_CLIENT_SECRET = "test-client-secret";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalClientId === undefined) {
      delete process.env.SPOTIFY_CLIENT_ID;
    } else {
      process.env.SPOTIFY_CLIENT_ID = originalClientId;
    }
    if (originalClientSecret === undefined) {
      delete process.env.SPOTIFY_CLIENT_SECRET;
    } else {
      process.env.SPOTIFY_CLIENT_SECRET = originalClientSecret;
    }
  });

  it("extracts track ID from short link redirect Location in one fetch", async () => {
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: {
          location: "https://open.spotify.com/track/2cGxRwrMyEAp8dEbuZaVv6?si=abc",
        },
      })
    );

    const trackId = await resolveSpotifyShortLink("https://spotify.link/abc123");
    expect(trackId).toBe("2cGxRwrMyEAp8dEbuZaVv6");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]?.redirect).toBe("manual");
  });

  it("refuses short link redirect to a non-Spotify host without fetching it", async () => {
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: "http://127.0.0.1/admin" },
      })
    );

    const trackId = await resolveSpotifyShortLink("https://spotify.link/evil");
    expect(trackId).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refreshes the cached access token and retries once on 401", async () => {
    const fetchMock = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ access_token: "stale-token", expires_in: 3600 }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ access_token: "fresh-token", expires_in: 3600 }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "2cGxRwrMyEAp8dEbuZaVv6",
            name: "Instant Crush",
            duration_ms: 337560,
            artists: [{ name: "Daft Punk" }],
            album: {
              name: "Random Access Memories",
              images: [{ url: "https://i.scdn.co/image/cover", width: 640, height: 640 }],
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );

    const track = await getSpotifyTrackById("2cGxRwrMyEAp8dEbuZaVv6");
    expect(track?.title).toBe("Instant Crush");
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls[1][1]?.headers).toEqual({
      Authorization: "Bearer stale-token",
    });
    expect(fetchMock.mock.calls[3][1]?.headers).toEqual({
      Authorization: "Bearer fresh-token",
    });
  });
});
