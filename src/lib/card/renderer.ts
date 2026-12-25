import type { CardConfig, TrackMetadata } from "@/lib/types";
import { isSpotifyMetadataTrack } from "@/lib/spotify-url";
import { getContrastingTextColors } from "@/lib/card/colors";
import { computeCardLayout, type ComputedCardLayout } from "@/lib/card/layout";

const SPOTIFY_ICON_PATH_D =
  "M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.72 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z";

export interface RenderLyricsCardParams {
  track: TrackMetadata;
  coverImage: HTMLImageElement | null;
  lines: string[];
  config: CardConfig;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function truncateTextWithEllipsis(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (maxWidth <= 0) return "";
  if (ctx.measureText(text).width <= maxWidth) return text;

  let truncated = text;
  while (truncated.length > 0 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return truncated ? `${truncated.trimEnd()}…` : "";
}

/**
 * Resolves the active computed font family from document.body so hashed
 * next/font/google family names work reliably inside HTML5 Canvas.
 */
async function resolveCanvasFontFamily(): Promise<string> {
  if (typeof document === "undefined") {
    return "sans-serif";
  }
  try {
    await document.fonts.ready;
    const computed = window.getComputedStyle(document.body).fontFamily;
    return computed || "sans-serif";
  } catch {
    return "sans-serif";
  }
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  coverImage: HTMLImageElement | null,
  x: number,
  y: number,
  size: number,
  radius: number,
  fallbackColor: string
) {
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.34)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.fillStyle = fallbackColor;
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.clip();

  if (coverImage && coverImage.complete && coverImage.naturalWidth > 0) {
    const imgW = coverImage.naturalWidth;
    const imgH = coverImage.naturalHeight;
    const scale = Math.max(size / imgW, size / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    const offsetX = x + (size - drawW) / 2;
    const offsetY = y + (size - drawH) / 2;
    ctx.drawImage(coverImage, offsetX, offsetY, drawW, drawH);
  } else {
    // Minimal disc placeholder while artwork loads.
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size * 0.24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size * 0.06, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fill();
  }

  ctx.restore();
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  layout: ComputedCardLayout,
  color: string,
  fontFamily: string
) {
  const { paddingX, footerY, footerFontSize } = layout;

  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.85;

  // Minimal equalizer waveform icon (3 rounded vertical bars).
  const barWidth = 5;
  const barGap = 4;
  const heights = [12, 22, 16];
  const baseY = footerY;

  heights.forEach((h, idx) => {
    const bx = paddingX + idx * (barWidth + barGap);
    const by = baseY - h / 2 - 4;
    drawRoundedRect(ctx, bx, by, barWidth, h, 3);
    ctx.fill();
  });

  ctx.font = `700 ${footerFontSize}px ${fontFamily}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Lyrics Card", paddingX + 36, baseY - 3);
  ctx.restore();
}

/**
 * Renders the monochrome Spotify icon + wordmark watermark in the card footer,
 * matching Spotify Design Guidelines for attributing Spotify metadata.
 */
function drawSpotifyFooter(
  ctx: CanvasRenderingContext2D,
  layout: ComputedCardLayout,
  color: string,
  fontFamily: string
) {
  const { paddingX, footerY } = layout;
  const iconSize = 42;
  const centerY = footerY - 4;

  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.94;

  ctx.save();
  ctx.translate(paddingX, centerY - iconSize / 2);
  ctx.scale(iconSize / 24, iconSize / 24);
  ctx.fill(new Path2D(SPOTIFY_ICON_PATH_D));
  ctx.restore();

  ctx.font = `800 32px ${fontFamily}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Spotify", paddingX + iconSize + 14, centerY + 1);
  ctx.restore();
}

/**
 * Deterministic WYSIWYG HTML5 Canvas 2D renderer shared by both live preview and PNG export.
 */
export async function renderLyricsCard(
  canvas: HTMLCanvasElement,
  { track, coverImage, lines, config }: RenderLyricsCardParams
): Promise<ComputedCardLayout> {
  const fontFamily = await resolveCanvasFontFamily();
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize Canvas 2D context.");
  }

  const isSpotifySource = isSpotifyMetadataTrack(track);
  const effectiveShowFooter = isSpotifySource ? true : config.showFooter;

  const measureText = (text: string, fontSizePx: number) => {
    ctx.font = `700 ${fontSizePx}px ${fontFamily}`;
    return ctx.measureText(text).width;
  };

  const layout = computeCardLayout({
    aspectRatio: config.aspectRatio,
    lines,
    fontSizePreset: config.fontSize,
    showFooter: effectiveShowFooter,
    measureText,
  });

  canvas.width = layout.width;
  canvas.height = layout.height;

  ctx.save();
  ctx.clearRect(0, 0, layout.width, layout.height);

  // Apply rounded card silhouette for auto-height mode when enabled.
  const radius =
    config.aspectRatio === "auto" && config.roundedCorners ? layout.cardRadius : 0;
  if (radius > 0) {
    drawRoundedRect(ctx, 0, 0, layout.width, layout.height, radius);
    ctx.clip();
  }

  // Background fill (solid or smooth diagonal gradient + subtle radial glow).
  if (config.backgroundStyle === "gradient") {
    const gradient = ctx.createLinearGradient(0, 0, layout.width, layout.height);
    gradient.addColorStop(0, config.bgColor);
    gradient.addColorStop(1, config.secondaryBgColor);
    ctx.fillStyle = gradient;
  } else {
    ctx.fillStyle = config.bgColor;
  }
  ctx.fillRect(0, 0, layout.width, layout.height);

  const glow = ctx.createRadialGradient(
    layout.width * 0.16,
    layout.height * 0.08,
    0,
    layout.width * 0.16,
    layout.height * 0.08,
    layout.width * 0.72
  );
  glow.addColorStop(0, "rgba(255, 255, 255, 0.10)");
  glow.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, layout.width, layout.height);

  const { text, mutedText } = getContrastingTextColors(config.bgColor);

  // Header: cover artwork + title + artist.
  drawCoverImage(
    ctx,
    coverImage,
    layout.paddingX,
    layout.contentStartY,
    layout.coverSize,
    layout.coverRadius,
    config.secondaryBgColor
  );

  const metaX = layout.paddingX + layout.coverSize + layout.headerGap;
  const maxMetaWidth = layout.width - metaX - layout.paddingX;
  const centerY = layout.contentStartY + layout.coverSize / 2;

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  ctx.font = `800 ${layout.titleFontSize}px ${fontFamily}`;
  ctx.fillStyle = text;
  const displayTitle = truncateTextWithEllipsis(ctx, track.title, maxMetaWidth);
  ctx.fillText(displayTitle, metaX, centerY - 6);

  ctx.font = `600 ${layout.artistFontSize}px ${fontFamily}`;
  ctx.fillStyle = mutedText;
  const displayArtist = truncateTextWithEllipsis(
    ctx,
    track.artists.join(", "),
    maxMetaWidth
  );
  ctx.fillText(displayArtist, metaX, centerY + layout.artistFontSize + 10);

  // Lyrics block.
  ctx.font = `800 ${layout.lyricsFontSize}px ${fontFamily}`;
  ctx.fillStyle = lines.length > 0 ? text : mutedText;
  ctx.textBaseline = "top";
  ctx.textAlign = config.alignment;

  const textAnchorX =
    config.alignment === "center" ? layout.width / 2 : layout.paddingX;

  layout.wrappedLines.forEach((line, index) => {
    const y = layout.lyricsStartY + index * layout.lineHeight;
    ctx.fillText(line, textAnchorX, y);
  });

  if (isSpotifySource) {
    drawSpotifyFooter(ctx, layout, text, fontFamily);
  } else if (config.showFooter) {
    drawFooter(ctx, layout, mutedText, fontFamily);
  }

  ctx.restore();
  return layout;
}

/**
 * Exports the rendered canvas to a PNG Blob.
 */
export function exportCardToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Failed to export canvas to PNG."));
      }
    }, "image/png");
  });
}
