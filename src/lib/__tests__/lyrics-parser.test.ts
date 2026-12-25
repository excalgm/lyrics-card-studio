import { describe, expect, it } from "vitest";
import {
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

    expect(result).toEqual({
      lines: ["Line one", "Line two"],
      plainLyrics: "Line one\nLine two",
      synced: false,
    });
  });

  it("falls back to timestamp-stripped syncedLyrics when plainLyrics is absent", () => {
    const result = parseLyricsToLines(
      "",
      "[00:01.00] Synced one\n[00:04.25] Synced two"
    );

    expect(result).toEqual({
      lines: ["Synced one", "Synced two"],
      plainLyrics: "Synced one\nSynced two",
      synced: true,
    });
  });

  it("returns empty lines when neither source is available", () => {
    expect(parseLyricsToLines(null, null)).toEqual({
      lines: [],
      plainLyrics: "",
      synced: false,
    });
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
