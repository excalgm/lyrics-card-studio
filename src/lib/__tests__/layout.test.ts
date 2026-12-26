import { describe, expect, it } from "vitest";
import { computeCardLayout, wrapTextLines } from "@/lib/card/layout";

// Deterministic character-width estimator for unit tests.
const mockMeasure = (text: string, fontSizePx = 16) =>
  text.length * fontSizePx * 0.56;

describe("wrapTextLines", () => {
  it("wraps English and Cyrillic lines onto word boundaries", () => {
    const wrapped = wrapTextLines(
      [
        "We will never be alone again because it doesn't happen every day",
        "Звезда по имени Солнце освещает наш долгий путь",
      ],
      280,
      (text) => mockMeasure(text, 20)
    );

    expect(wrapped.length).toBeGreaterThan(2);
    expect(wrapped.every((line) => mockMeasure(line, 20) <= 280)).toBe(true);
  });

  it("splits very long unbroken words cleanly without losing characters", () => {
    const longWord = "supercalifragilisticexpialidocious";
    const wrapped = wrapTextLines([longWord], 160, (text) =>
      mockMeasure(text, 20)
    );

    expect(wrapped.length).toBeGreaterThan(1);
    expect(wrapped.join("")).toBe(longWord);
  });
});

describe("computeCardLayout", () => {
  it("expands canvas height dynamically in auto mode for many lines", () => {
    const shortLayout = computeCardLayout({
      aspectRatio: "auto",
      lines: ["Line 1", "Line 2"],
      fontSizePreset: "auto",
      showFooter: true,
      measureText: mockMeasure,
    });

    const longLayout = computeCardLayout({
      aspectRatio: "auto",
      lines: Array.from({ length: 14 }, (_, i) => `Lyrics line number ${i + 1}`),
      fontSizePreset: "auto",
      showFooter: true,
      measureText: mockMeasure,
    });

    expect(shortLayout.width).toBe(1080);
    expect(longLayout.height).toBeGreaterThan(shortLayout.height);
  });

  it("auto-scales font size down for 16 lines in 1:1 and 9:16 without overflowing", () => {
    const manyLines = Array.from(
      { length: 16 },
      (_, i) => `This is line ${i + 1} of a very long lyrics card`
    );

    const square = computeCardLayout({
      aspectRatio: "1:1",
      lines: manyLines,
      fontSizePreset: "auto",
      showFooter: true,
      measureText: mockMeasure,
    });

    const story = computeCardLayout({
      aspectRatio: "9:16",
      lines: manyLines,
      fontSizePreset: "auto",
      showFooter: true,
      measureText: mockMeasure,
    });

    expect(square.width).toBe(1080);
    expect(square.height).toBe(1080);
    expect(square.lyricsFontSize).toBeLessThan(54);

    const lastSquareLine = square.renderedLines[square.renderedLines.length - 1];
    const squareLyricsBottom =
      square.lyricsStartY + lastSquareLine.yOffset + square.lineHeight;
    expect(squareLyricsBottom).toBeLessThanOrEqual(square.height - square.paddingY);

    expect(story.width).toBe(1080);
    expect(story.height).toBe(1920);
    const lastStoryLine = story.renderedLines[story.renderedLines.length - 1];
    const storyLyricsBottom =
      story.lyricsStartY + lastStoryLine.yOffset + story.lineHeight;
    expect(storyLyricsBottom).toBeLessThanOrEqual(story.height - story.paddingY);
  });

  it("groups wrapped continuation rows tighter than the gap to the next lyric line", () => {
    const layout = computeCardLayout({
      aspectRatio: "auto",
      lines: [
        "I didn't want to be the one to forget everything tonight",
        "Short next line",
      ],
      fontSizePreset: "md",
      showFooter: true,
      measureText: mockMeasure,
    });

    expect(layout.renderedLines.length).toBeGreaterThan(2);
    expect(layout.paragraphGap).toBeGreaterThan(0);

    const wrappedDelta =
      layout.renderedLines[1].yOffset - layout.renderedLines[0].yOffset;
    const nextParagraphDelta =
      layout.renderedLines[layout.renderedLines.length - 1].yOffset -
      layout.renderedLines[layout.renderedLines.length - 2].yOffset;

    expect(wrappedDelta).toBe(layout.lineHeight);
    expect(nextParagraphDelta).toBe(layout.lineHeight + layout.paragraphGap);
  });

  it("uses 1920x1080 dimensions for 16:9 widescreen cards", () => {
    const wide = computeCardLayout({
      aspectRatio: "16:9",
      lines: ["Line one", "Line two", "Line three"],
      fontSizePreset: "auto",
      showFooter: false,
      measureText: mockMeasure,
    });

    expect(wide.width).toBe(1920);
    expect(wide.height).toBe(1080);
    expect(wide.cardRadius).toBe(0);
  });

  it("truncates overflowing lyrics with ellipsis in 1:1 without overlapping the footer", () => {
    const manyLines = Array.from(
      { length: 45 },
      (_, i) => `Lyrics line number ${i + 1} that takes up space`
    );

    const square = computeCardLayout({
      aspectRatio: "1:1",
      lines: manyLines,
      fontSizePreset: "auto",
      showFooter: true,
      measureText: mockMeasure,
    });

    expect(square.truncated).toBe(true);
    const lastLine = square.renderedLines[square.renderedLines.length - 1];
    expect(lastLine.text.endsWith("…")).toBe(true);
    const lastLineBottom =
      square.lyricsStartY + lastLine.yOffset + square.lineHeight;
    expect(lastLineBottom).toBeLessThan(square.footerY - 30);
  });
});
