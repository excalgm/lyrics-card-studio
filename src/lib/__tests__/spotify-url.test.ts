import { describe, expect, it } from "vitest";
import {
  extractSpotifyTrackId,
  isSpotifyInput,
  isSpotifyMetadataTrack,
  isSpotifyShortUrl,
  isSupportedArtworkUrl,
} from "@/lib/spotify-url";

describe("extractSpotifyTrackId", () => {
  it("parses standard open.spotify.com track URLs with query params", () => {
    expect(
      extractSpotifyTrackId(
        "https://open.spotify.com/track/2cGxRwrMyEAp8dEbuZaVv6?si=abc123def456"
      )
    ).toBe("2cGxRwrMyEAp8dEbuZaVv6");
  });

  it("parses localized /intl-ru/ track URLs", () => {
    expect(
      extractSpotifyTrackId(
        "https://open.spotify.com/intl-ru/track/2cGxRwrMyEAp8dEbuZaVv6"
      )
    ).toBe("2cGxRwrMyEAp8dEbuZaVv6");
  });

  it("parses play.spotify.com URLs", () => {
    expect(
      extractSpotifyTrackId(
        "https://play.spotify.com/track/2cGxRwrMyEAp8dEbuZaVv6/"
      )
    ).toBe("2cGxRwrMyEAp8dEbuZaVv6");
  });

  it("parses spotify:track: URIs", () => {
    expect(
      extractSpotifyTrackId("spotify:track:2cGxRwrMyEAp8dEbuZaVv6")
    ).toBe("2cGxRwrMyEAp8dEbuZaVv6");
  });

  it("rejects non-track Spotify URLs and plain search queries", () => {
    expect(
      extractSpotifyTrackId("https://open.spotify.com/album/2noRn2Aes5aoNVsU6iWThc")
    ).toBeNull();
    expect(extractSpotifyTrackId("Daft Punk Instant Crush")).toBeNull();
    expect(extractSpotifyTrackId("")).toBeNull();
  });
});

describe("isSpotifyShortUrl and isSpotifyInput", () => {
  it("recognizes spotify.link and spoti.fi short links", () => {
    expect(isSpotifyShortUrl("https://spotify.link/AbCdEfGhIjK")).toBe(true);
    expect(isSpotifyShortUrl("https://spoti.fi/3abcXYZ")).toBe(true);
    expect(isSpotifyInput("https://spotify.link/AbCdEfGhIjK")).toBe(true);
    expect(isSpotifyInput("spotify:track:2cGxRwrMyEAp8dEbuZaVv6")).toBe(true);
  });

  it("rejects root short URLs or spoofed domains", () => {
    expect(isSpotifyShortUrl("https://spotify.link/")).toBe(false);
    expect(isSpotifyShortUrl("https://evil.com/spotify.link/abc")).toBe(false);
    expect(isSpotifyShortUrl("https://user:pass@spotify.link/abc")).toBe(false);
    expect(isSpotifyShortUrl("https://spotify.link:8443/abc")).toBe(false);
    expect(isSpotifyInput("hello world")).toBe(false);
  });
});

describe("isSupportedArtworkUrl", () => {
  it("allows valid https artwork URLs on allowlisted hosts", () => {
    expect(
      isSupportedArtworkUrl(
        "https://i.scdn.co/image/ab67616d0000b273b33d46dfa2635a47eebf63b2"
      )
    ).toBe(true);
    expect(
      isSupportedArtworkUrl(
        "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02"
      )
    ).toBe(true);
    expect(
      isSupportedArtworkUrl(
        "https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/600x600bb.jpg"
      )
    ).toBe(true);
  });

  it("rejects non-HTTPS, credentials, ports, and SSRF targets", () => {
    expect(isSupportedArtworkUrl("http://i.scdn.co/image/abc")).toBe(false);
    expect(isSupportedArtworkUrl("https://localhost/image.png")).toBe(false);
    expect(isSupportedArtworkUrl("https://169.254.169.254/latest/meta-data/")).toBe(false);
    expect(isSupportedArtworkUrl("https://evil.com/i.scdn.co/image.png")).toBe(false);
    expect(isSupportedArtworkUrl("https://scdn.co/image.png")).toBe(false);
    expect(isSupportedArtworkUrl("https://i.scdn.co:8443/image.png")).toBe(false);
    expect(isSupportedArtworkUrl("https://user:pass@i.scdn.co/image.png")).toBe(false);
    expect(isSupportedArtworkUrl("javascript:alert(1)")).toBe(false);
  });
});

describe("isSpotifyMetadataTrack", () => {
  it("returns true for spotify and oembed sources, and false for itunes", () => {
    expect(isSpotifyMetadataTrack({ source: "spotify" })).toBe(true);
    expect(isSpotifyMetadataTrack({ source: "oembed" })).toBe(true);
    expect(isSpotifyMetadataTrack({ source: "itunes" })).toBe(false);
  });
});
