import type { PaletteSwatch } from "@/lib/types";

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HslColor {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function hexToRgb(hex: string): RgbColor {
  const normalized = hex.trim().replace(/^#/, "");
  const expanded =
    normalized.length === 3
      ? normalized
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : normalized;

  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
    return { r: 24, g: 24, b: 27 };
  }

  return {
    r: parseInt(expanded.slice(0, 2), 16),
    g: parseInt(expanded.slice(2, 4), 16),
    b: parseInt(expanded.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const toByte = (v: number) =>
    clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`.toUpperCase();
}

export function rgbToHsl({ r, g, b }: RgbColor): HslColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case rn:
        h = ((gn - bn) / delta + (gn < bn ? 6 : 0)) * 60;
        break;
      case gn:
        h = ((bn - rn) / delta + 2) * 60;
        break;
      default:
        h = ((rn - gn) / delta + 4) * 60;
        break;
    }
  }

  return {
    h: (h + 360) % 360,
    s: clamp(s * 100, 0, 100),
    l: clamp(l * 100, 0, 100),
  };
}

export function hslToRgb({ h, s, l }: HslColor): RgbColor {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let rn = 0;
  let gn = 0;
  let bn = 0;

  if (hn < 60) [rn, gn, bn] = [c, x, 0];
  else if (hn < 120) [rn, gn, bn] = [x, c, 0];
  else if (hn < 180) [rn, gn, bn] = [0, c, x];
  else if (hn < 240) [rn, gn, bn] = [0, x, c];
  else if (hn < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];

  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255),
  };
}

function srgbChannelToLinear(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/**
 * Computes WCAG 2.1 relative luminance (0..1).
 */
export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const rl = srgbChannelToLinear(r);
  const gl = srgbChannelToLinear(g);
  const bl = srgbChannelToLinear(b);
  return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
}

/**
 * Computes WCAG 2.1 contrast ratio between two hex colors (1..21).
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Selects high-contrast foreground colors (light or dark) against any card background.
 */
export function getContrastingTextColors(bgHex: string): {
  text: string;
  mutedText: string;
} {
  const whiteContrast = getContrastRatio(bgHex, "#FFFFFF");
  const darkContrast = getContrastRatio(bgHex, "#121212");

  if (darkContrast > whiteContrast) {
    return {
      text: "#121212",
      mutedText: "rgba(18, 18, 18, 0.68)",
    };
  }

  return {
    text: "#FFFFFF",
    mutedText: "rgba(255, 255, 255, 0.76)",
  };
}

/**
 * Derives a harmonious secondary gradient stop from the primary card background color.
 */
export function deriveGradientStop(bgHex: string): string {
  const hsl = rgbToHsl(hexToRgb(bgHex));
  const usesDarkText = getContrastingTextColors(bgHex).text === "#121212";

  const shifted: HslColor = {
    h: (hsl.h + 22) % 360,
    s: clamp(hsl.s + (usesDarkText ? 4 : 6), 8, 82),
    l: usesDarkText ? clamp(hsl.l - 8, 52, 86) : clamp(hsl.l - 16, 7, 42),
  };

  let candidate = rgbToHex(hslToRgb(shifted));
  if (usesDarkText) {
    while (shifted.l < 92 && getContrastRatio(candidate, "#121212") < 4.5) {
      shifted.l = clamp(shifted.l + 4, 0, 92);
      candidate = rgbToHex(hslToRgb(shifted));
    }
  }

  return candidate;
}

function makeSwatch(id: string, label: string, bg: string): PaletteSwatch {
  const { text, mutedText } = getContrastingTextColors(bg);
  return {
    id,
    label,
    bg: bg.toUpperCase(),
    secondaryBg: deriveGradientStop(bg),
    text,
    mutedText,
  };
}

export const DEFAULT_SWATCHES: PaletteSwatch[] = [
  makeSwatch("vibrant", "Spotify Green", "#1A7348"),
  makeSwatch("deep", "Midnight Blue", "#1D2A44"),
  makeSwatch("accent", "Warm Plum", "#5B2B4B"),
  makeSwatch("pastel", "Soft Mist", "#DDE6E1"),
  makeSwatch("dark-neutral", "Studio Dark", "#18181B"),
  makeSwatch("light-minimal", "Paper Light", "#F4F4F5"),
];

function hueDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

/**
 * Extracts 6 curated card palette swatches from raw RGBA pixel data.
 * Pure function so it can be unit-tested in Node without DOM APIs.
 */
export function extractPaletteFromImageData(
  data: Uint8ClampedArray | number[],
  width: number,
  height: number
): PaletteSwatch[] {
  const totalPixels = Math.min(Math.floor(data.length / 4), width * height);
  if (totalPixels === 0) {
    return DEFAULT_SWATCHES;
  }

  interface Bucket {
    count: number;
    rSum: number;
    gSum: number;
    bSum: number;
    satScore: number;
  }

  const buckets = new Map<number, Bucket>();

  for (let i = 0; i < totalPixels; i += 1) {
    const offset = i * 4;
    const r = data[offset];
    const g = data[offset + 1];
    const b = data[offset + 2];
    const a = data[offset + 3];

    if (a < 180) continue;

    // 4-bit per channel quantization (4096 buckets max).
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const hsl = rgbToHsl({ r, g, b });
    const existing = buckets.get(key);
    const weight =
      0.5 +
      (hsl.s / 100) * 1.4 +
      (hsl.l > 12 && hsl.l < 88 ? 0.6 : 0);

    if (existing) {
      existing.count += 1;
      existing.rSum += r;
      existing.gSum += g;
      existing.bSum += b;
      existing.satScore += weight;
    } else {
      buckets.set(key, {
        count: 1,
        rSum: r,
        gSum: g,
        bSum: b,
        satScore: weight,
      });
    }
  }

  const ranked = [...buckets.values()]
    .map((bucket) => {
      const avgRgb = {
        r: bucket.rSum / bucket.count,
        g: bucket.gSum / bucket.count,
        b: bucket.bSum / bucket.count,
      };
      const hsl = rgbToHsl(avgRgb);
      return {
        rgb: avgRgb,
        hsl,
        count: bucket.count,
        score: bucket.satScore,
      };
    })
    .sort((a, b) => b.score - a.score);

  if (ranked.length === 0) {
    return DEFAULT_SWATCHES;
  }

  // Pick a vibrant primary candidate, avoiding pure black/white if chromatic options exist.
  const chromatic = ranked.filter((item) => item.hsl.s >= 14 && item.hsl.l >= 10 && item.hsl.l <= 88);
  const primary = chromatic[0] ?? ranked[0];

  // Pick a secondary accent with meaningful hue separation.
  const secondary =
    chromatic.find((item) => hueDistance(item.hsl.h, primary.hsl.h) >= 35) ??
    ranked.find((item) => hueDistance(item.hsl.h, primary.hsl.h) >= 25) ??
    {
      ...primary,
      hsl: {
        h: (primary.hsl.h + 150) % 360,
        s: clamp(primary.hsl.s, 28, 62),
        l: 36,
      },
    };

  // Tune primary swatch into the Spotify card sweet spot (rich, readable, never neon).
  const vibrantBg = rgbToHex(
    hslToRgb({
      h: primary.hsl.h,
      s: primary.hsl.s < 12 ? primary.hsl.s : clamp(primary.hsl.s, 32, 68),
      l: clamp(primary.hsl.l, 28, 44),
    })
  );

  // Deep moody variant derived from primary hue.
  const deepBg = rgbToHex(
    hslToRgb({
      h: primary.hsl.h,
      s: primary.hsl.s < 10 ? 8 : clamp(primary.hsl.s * 0.72, 20, 48),
      l: 16,
    })
  );

  // Secondary accent tuned for balanced contrast.
  const accentBg = rgbToHex(
    hslToRgb({
      h: secondary.hsl.h,
      s: secondary.hsl.s < 12 ? 12 : clamp(secondary.hsl.s, 26, 62),
      l: clamp(secondary.hsl.l, 26, 46),
    })
  );

  // Soft pastel tint so users can flip to a light card with dark typography.
  const pastelBg = rgbToHex(
    hslToRgb({
      h: primary.hsl.h,
      s: primary.hsl.s < 10 ? 8 : clamp(primary.hsl.s * 0.45, 16, 36),
      l: 87,
    })
  );

  return [
    makeSwatch("vibrant", "Cover Vibrant", vibrantBg),
    makeSwatch("deep", "Deep Moody", deepBg),
    makeSwatch("accent", "Cover Accent", accentBg),
    makeSwatch("pastel", "Soft Pastel", pastelBg),
    makeSwatch("dark-neutral", "Studio Dark", "#18181B"),
    makeSwatch("light-minimal", "Paper Light", "#F4F4F5"),
  ];
}

/**
 * Draws an HTMLImageElement to a small 64x64 offscreen canvas and extracts its palette.
 */
export function extractPaletteFromImage(img: HTMLImageElement): PaletteSwatch[] {
  try {
    const sampleSize = 64;
    const canvas = document.createElement("canvas");
    canvas.width = sampleSize;
    canvas.height = sampleSize;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return DEFAULT_SWATCHES;

    ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
    const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);
    return extractPaletteFromImageData(data, sampleSize, sampleSize);
  } catch {
    return DEFAULT_SWATCHES;
  }
}
