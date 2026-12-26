import { describe, expect, it } from "vitest";
import {
  buildGeniusSearchUrl,
  cleanTrackTitleForSearch,
  normalizeLyricsLines,
  parseLyricsToLines,
  stripLrcTimestamps,
} from "@/lib/lyrics-parser";

describe("stripLrcTimestamps", () => {
  it("strips [mm:ss.xx] timestamps and LRC metadata tags", () => {
    const input = [
      "[ar:Daft Punk]",
      "[ti:Instant Crush]",
      "[00:12.34] I didn't want to be the one to forget",
      "[00:16.789] I thought of everything I'd never regret",
      "[01:02.05]   ",
    ].join("\n");

    expect(stripLrcTimestamps(input)).toBe(
      "I didn't want to be the one to forget\nI thought of everything I'd never regret\n"
    );
  });
});

describe("normalizeLyricsLines", () => {
  it("normalizes CRLF line endings, trims whitespace, and removes empty rows", () => {
    const lines = normalizeLyricsLines("  Первая строка \r\n\r\n  Вторая строка\n   \n");
    expect(lines).toEqual(["Первая строка", "Вторая строка"]);
  });
});

describe("parseLyricsToLines", () => {
  it("prefers plainLyrics over syncedLyrics", () => {
    const result = parseLyricsToLines(
      "Line one\nLine two",
      "[00:01.00] Synced one\n[00:02.00] Synced two"
    );

    expect(result).toEqual(["Line one", "Line two"]);
  });

  it("falls back to timestamp-stripped syncedLyrics when plainLyrics is absent", () => {
    const result = parseLyricsToLines(
      "",
      "[00:01.00] Synced one\n[00:04.25] Synced two"
    );

    expect(result).toEqual(["Synced one", "Synced two"]);
  });

  it("returns empty array when neither source is available", () => {
    expect(parseLyricsToLines(null, null)).toEqual([]);
  });
});

describe("cleanTrackTitleForSearch", () => {
  it("strips featured artist and edition suffixes", () => {
    expect(
      cleanTrackTitleForSearch("Instant Crush (feat. Julian Casablancas)")
    ).toBe("Instant Crush");
    expect(
      cleanTrackTitleForSearch("Группа крови (Remastered 2019)")
    ).toBe("Группа крови");
    expect(
      cleanTrackTitleForSearch("Midnight City - Radio Edit")
    ).toBe("Midnight City");
  });
});

describe("buildGeniusSearchUrl", () => {
  it("builds a search URL with primary artist and cleaned title", () => {
    const result = buildGeniusSearchUrl({
      artist: "Daft Punk",
      title: "Instant Crush (feat. Julian Casablancas)",
    });

    expect(result).not.toBeNull();
    const url = new URL(result!);
    expect(url.origin).toBe("https://genius.com");
    expect(url.pathname).toBe("/search");
    expect(url.searchParams.get("q")).toBe("Daft Punk Instant Crush");
  });

  it("handles Cyrillic artist and title cleanly", () => {
    const result = buildGeniusSearchUrl({
      artist: "Кино",
      title: "Группа крови (Remastered 2019)",
    });

    expect(result).not.toBeNull();
    const url = new URL(result!);
    expect(url.origin).toBe("https://genius.com");
    expect(url.pathname).toBe("/search");
    expect(url.searchParams.get("q")).toBe("Кино Группа крови");
  });

  it("falls back to title only when artist is missing or blank", () => {
    const missing = buildGeniusSearchUrl({ title: "Club 2027" });
    const blank = buildGeniusSearchUrl({ artist: "   ", title: "Club 2027" });

    expect(new URL(missing!).searchParams.get("q")).toBe("Club 2027");
    expect(new URL(blank!).searchParams.get("q")).toBe("Club 2027");
  });

  it("falls back to raw trimmed title if cleaning strips everything", () => {
    const result = buildGeniusSearchUrl({
      artist: "Artist",
      title: "  (Remastered 2020)  ",
    });

    expect(new URL(result!).searchParams.get("q")).toBe(
      "Artist (Remastered 2020)"
    );
  });

  it("returns null when both artist and title are blank", () => {
    expect(buildGeniusSearchUrl({ artist: "   ", title: "   " })).toBeNull();
    expect(buildGeniusSearchUrl({ title: "" })).toBeNull();
  });
});
