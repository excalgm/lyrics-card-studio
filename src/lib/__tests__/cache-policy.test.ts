import { describe, expect, it } from "vitest";
import {
  CACHE_CONTROL,
  CACHE_LIFE,
  normalizeLyricsLookup,
  normalizeSearchQuery,
  normalizeShortUrl,
} from "@/lib/server/cache-policy";

describe("normalizeSearchQuery", () => {
  it("trims, collapses whitespace, and lowercases queries", () => {
    expect(normalizeSearchQuery("  Daft   Punk\tInstant  Crush  ")).toBe(
      "daft punk instant crush"
    );
  });

  it("handles Cyrillic and Unicode case folding cleanly", () => {
    expect(normalizeSearchQuery("  КИНО   Группа   Крови ")).toBe(
      "кино группа крови"
    );
  });

  it("returns empty string for blank input", () => {
    expect(normalizeSearchQuery("   \n\t  ")).toBe("");
  });
});

describe("normalizeShortUrl", () => {
  it("normalizes protocol, host case, hash, and trailing slash", () => {
    expect(normalizeShortUrl("  http://SPOTIFY.LINK/AbCdEf/#section ")).toBe(
      "https://spotify.link/AbCdEf"
    );
  });

  it("preserves query parameters", () => {
    expect(normalizeShortUrl("https://spoti.fi/3abcXYZ/?si=123#top")).toBe(
      "https://spoti.fi/3abcXYZ?si=123"
    );
  });

  it("falls back to trimmed string for invalid URLs", () => {
    expect(normalizeShortUrl("  not a url  ")).toBe("not a url");
    expect(normalizeShortUrl("")).toBe("");
  });
});

describe("normalizeLyricsLookup", () => {
  it("normalizes text fields and rounds positive durations", () => {
    expect(
      normalizeLyricsLookup({
        artist: "  Daft  Punk ",
        primaryArtist: "  Daft Punk ",
        track: "Instant  Crush",
        album: " Random  Access Memories ",
        duration: 337.6,
      })
    ).toEqual({
      artist: "daft punk",
      primaryArtist: "daft punk",
      track: "instant crush",
      album: "random access memories",
      duration: 338,
    });
  });

  it("coerces missing, zero, negative, and non-finite durations to 0", () => {
    expect(normalizeLyricsLookup({ artist: "A", track: "B" }).duration).toBe(0);
    expect(
      normalizeLyricsLookup({ artist: "A", track: "B", duration: 0 }).duration
    ).toBe(0);
    expect(
      normalizeLyricsLookup({ artist: "A", track: "B", duration: -10 }).duration
    ).toBe(0);
    expect(
      normalizeLyricsLookup({ artist: "A", track: "B", duration: Number.NaN })
        .duration
    ).toBe(0);
  });
});

describe("CACHE_LIFE and CACHE_CONTROL invariants", () => {
  it("uses positive durations with expire > revalidate for every profile", () => {
    for (const profile of Object.values(CACHE_LIFE)) {
      expect(profile.stale).toBeGreaterThan(0);
      expect(profile.revalidate).toBeGreaterThan(0);
      expect(profile.expire).toBeGreaterThan(profile.revalidate);
    }
  });

  it("defines non-empty Cache-Control headers with no-store for errors", () => {
    expect(CACHE_CONTROL.noStore).toBe("no-store");
    expect(CACHE_CONTROL.artwork).toContain("immutable");
    expect(CACHE_CONTROL.artwork).toContain("s-maxage=604800");
    expect(CACHE_CONTROL.trackSearch).toContain("s-maxage=3600");
    expect(CACHE_CONTROL.lyrics).toContain("s-maxage=86400");
    expect(CACHE_CONTROL.negativeLookup).toContain("s-maxage=300");
  });
});
