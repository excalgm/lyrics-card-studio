import type { CardAspectRatio, FontSizePreset } from "@/lib/types";

export interface CardLayoutParams {
  aspectRatio: CardAspectRatio;
  lines: string[];
  fontSizePreset: FontSizePreset;
  showFooter: boolean;
  measureText: (text: string, fontSizePx: number) => number;
}

export interface RenderedLine {
  text: string;
  yOffset: number;
}

export interface ComputedCardLayout {
  width: number;
  height: number;
  paddingX: number;
  paddingY: number;
  coverSize: number;
  coverRadius: number;
  headerGap: number;
  titleFontSize: number;
  artistFontSize: number;
  headerToLyricsGap: number;
  lyricsFontSize: number;
  lineHeight: number;
  paragraphGap: number;
  wrappedLines: string[];
  renderedLines: RenderedLine[];
  contentStartY: number;
  lyricsStartY: number;
  footerFontSize: number;
  footerY: number;
  cardRadius: number;
  truncated: boolean;
}

/**
 * Wraps lyric lines onto word boundaries, breaking overly long unbroken words
 * cleanly so text never overflows the canvas width.
 */
export function wrapTextLines(
  lines: string[],
  maxWidth: number,
  measureText: (text: string) => number
): string[] {
  if (maxWidth <= 0) return lines;

  const result: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (measureText(trimmed) <= maxWidth) {
      result.push(trimmed);
      continue;
    }

    const words = trimmed.split(/\s+/);
    let currentLine = "";

    const pushBrokenWord = (word: string) => {
      let chunk = "";
      for (const char of word) {
        const candidate = chunk + char;
        if (chunk && measureText(candidate) > maxWidth) {
          result.push(chunk);
          chunk = char;
        } else {
          chunk = candidate;
        }
      }
      currentLine = chunk;
    };

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (measureText(candidate) <= maxWidth) {
        currentLine = candidate;
        continue;
      }

      if (currentLine) {
        result.push(currentLine);
        currentLine = "";
      }

      if (measureText(word) <= maxWidth) {
        currentLine = word;
      } else {
        pushBrokenWord(word);
      }
    }

    if (currentLine) {
      result.push(currentLine);
    }
  }

  return result;
}

function getBaseDimensions(aspectRatio: CardAspectRatio): {
  width: number;
  defaultHeight: number;
} {
  switch (aspectRatio) {
    case "1:1":
      return { width: 1080, defaultHeight: 1080 };
    case "9:16":
      return { width: 1080, defaultHeight: 1920 };
    case "16:9":
      return { width: 1920, defaultHeight: 1080 };
    case "auto":
    default:
      return { width: 1080, defaultHeight: 820 };
  }
}

function getPresetBaseFontSize(
  aspectRatio: CardAspectRatio,
  preset: FontSizePreset,
  lineCount: number
): number {
  const isWide = aspectRatio === "16:9";
  if (preset === "sm") return isWide ? 42 : 44;
  if (preset === "md") return isWide ? 54 : 58;
  if (preset === "lg") return isWide ? 68 : 74;

  // Auto sizing scales gently with line count.
  if (aspectRatio === "9:16") {
    if (lineCount <= 4) return 76;
    if (lineCount <= 8) return 64;
    if (lineCount <= 12) return 54;
    return 44;
  }

  if (aspectRatio === "16:9") {
    if (lineCount <= 3) return 66;
    if (lineCount <= 6) return 54;
    if (lineCount <= 10) return 44;
    return 36;
  }

  // Auto & 1:1
  if (lineCount <= 3) return 72;
  if (lineCount <= 5) return 62;
  if (lineCount <= 8) return 54;
  if (lineCount <= 12) return 46;
  return 40;
}

/**
 * Computes responsive card geometry, wrapped lines, and auto-scaled font size
 * for all four aspect ratios without clipping lyrics.
 */
export function computeCardLayout({
  aspectRatio,
  lines,
  fontSizePreset,
  showFooter,
  measureText,
}: CardLayoutParams): ComputedCardLayout {
  const { width, defaultHeight } = getBaseDimensions(aspectRatio);
  const effectiveLines =
    lines.length > 0 ? lines : ["Select lines to preview your card"];

  const isWide = aspectRatio === "16:9";
  const isStory = aspectRatio === "9:16";

  const paddingX = isWide ? 112 : 84;
  const paddingY = isWide ? 80 : isStory ? 120 : 84;
  const maxTextWidth = width - paddingX * 2;

  const coverSize = isWide ? 120 : 128;
  const coverRadius = 18;
  const headerGap = 28;
  const titleFontSize = isWide ? 36 : 38;
  const artistFontSize = isWide ? 26 : 27;
  const headerToLyricsGap = isWide ? 52 : isStory ? 76 : 64;
  const footerFontSize = 24;
  const footerSpace = showFooter ? (isWide ? 72 : 84) : 0;
  const cardRadius = aspectRatio === "auto" ? 44 : 0;

  const lineHeightRatio = 1.24;
  const paragraphGapRatio = 0.24;

  const buildRenderedLines = (fontSizePx: number) => {
    const lineHeightPx = Math.round(fontSizePx * lineHeightRatio);
    const gapPx = Math.round(fontSizePx * paragraphGapRatio);
    const rendered: RenderedLine[] = [];
    let currentY = 0;

    effectiveLines.forEach((rawLine, lineIdx) => {
      const wrapped = wrapTextLines([rawLine], maxTextWidth, (text) =>
        measureText(text, fontSizePx)
      );
      if (wrapped.length === 0) return;

      if (lineIdx > 0 && rendered.length > 0) {
        currentY += gapPx;
      }

      wrapped.forEach((segment) => {
        rendered.push({ text: segment, yOffset: currentY });
        currentY += lineHeightPx;
      });
    });

    return {
      renderedLines: rendered,
      lineHeight: lineHeightPx,
      paragraphGap: gapPx,
      totalHeight: currentY,
    };
  };

  let lyricsFontSize = getPresetBaseFontSize(
    aspectRatio,
    fontSizePreset,
    effectiveLines.length
  );
  let measured = buildRenderedLines(lyricsFontSize);

  // For fixed aspect ratios, shrink font size gracefully until all lines fit cleanly.
  let truncated = false;
  if (aspectRatio !== "auto") {
    const minFontSize = 22;
    const maxLyricsHeight =
      defaultHeight -
      paddingY * 2 -
      coverSize -
      headerToLyricsGap -
      footerSpace;

    while (lyricsFontSize > minFontSize && measured.totalHeight > maxLyricsHeight) {
      lyricsFontSize -= 2;
      measured = buildRenderedLines(lyricsFontSize);
    }

    if (measured.totalHeight > maxLyricsHeight) {
      truncated = true;
      const visible = measured.renderedLines.filter(
        (entry) => entry.yOffset + measured.lineHeight <= maxLyricsHeight
      );
      if (visible.length > 0) {
        const last = visible[visible.length - 1];
        let text = last.text.replace(/[\s,.;:!?]+$/, "");
        while (
          text.length > 0 &&
          measureText(`${text}…`, lyricsFontSize) > maxTextWidth
        ) {
          text = text.slice(0, -1).trimEnd();
        }
        last.text = `${text}…`;
        measured = {
          ...measured,
          renderedLines: visible,
          totalHeight: last.yOffset + measured.lineHeight,
        };
      } else {
        measured = {
          ...measured,
          renderedLines: [],
          totalHeight: 0,
        };
      }
    }
  }

  const { renderedLines, lineHeight, paragraphGap, totalHeight: lyricsBlockHeight } =
    measured;
  const wrappedLines = renderedLines.map((item) => item.text);
  const contentBlockHeight =
    coverSize + headerToLyricsGap + lyricsBlockHeight + footerSpace;

  if (aspectRatio === "auto") {
    const height = Math.max(640, paddingY * 2 + contentBlockHeight);
    const contentStartY = paddingY;
    const lyricsStartY = contentStartY + coverSize + headerToLyricsGap;
    const footerY = height - paddingY;

    return {
      width,
      height,
      paddingX,
      paddingY,
      coverSize,
      coverRadius,
      headerGap,
      titleFontSize,
      artistFontSize,
      headerToLyricsGap,
      lyricsFontSize,
      lineHeight,
      paragraphGap,
      wrappedLines,
      renderedLines,
      contentStartY,
      lyricsStartY,
      footerFontSize,
      footerY,
      cardRadius,
      truncated: false,
    };
  }

  // Center the vertical composition inside fixed aspect ratio canvases (1:1, 9:16, 16:9).
  const availableHeight = defaultHeight - paddingY * 2;
  const mainBlockHeight = coverSize + headerToLyricsGap + lyricsBlockHeight;
  const visualHeight = showFooter
    ? mainBlockHeight + footerSpace
    : mainBlockHeight;
  const contentStartY = Math.max(
    paddingY,
    paddingY + Math.round((availableHeight - visualHeight) / 2)
  );
  const lyricsStartY = contentStartY + coverSize + headerToLyricsGap;
  const footerY = defaultHeight - (isStory ? 96 : 64);

  return {
    width,
    height: defaultHeight,
    paddingX,
    paddingY,
    coverSize,
    coverRadius,
    headerGap,
    titleFontSize,
    artistFontSize,
    headerToLyricsGap,
    lyricsFontSize,
    lineHeight,
    paragraphGap,
    wrappedLines,
    renderedLines,
    contentStartY,
    lyricsStartY,
    footerFontSize,
    footerY,
    cardRadius,
    truncated,
  };
}
