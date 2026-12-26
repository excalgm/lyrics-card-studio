import { describe, expect, it } from "vitest";
import {
  deriveGradientStop,
  extractPaletteFromImageData,
  getContrastingTextColors,
  getContrastRatio,
  hexToRgb,
  rgbToHex,
} from "@/lib/card/colors";

describe("color conversion and WCAG contrast helpers", () => {
  it("converts hex to rgb and back cleanly", () => {
    const rgb = hexToRgb("#1A7348");
    expect(rgb).toEqual({ r: 26, g: 115, b: 72 });
    expect(rgbToHex(rgb)).toBe("#1A7348");
  });

  it("picks white text for dark backgrounds and dark text for light backgrounds", () => {
    expect(getContrastingTextColors("#18181B").text).toBe("#FFFFFF");
    expect(getContrastingTextColors("#1D2A44").text).toBe("#FFFFFF");
    expect(getContrastingTextColors("#F4F4F5").text).toBe("#121212");
    expect(getContrastingTextColors("#E6D8C5").text).toBe("#121212");
  });

  it("computes expected contrast ratios", () => {
    expect(getContrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 1);
    expect(getContrastRatio("#121212", "#121212")).toBeCloseTo(1, 5);
  });

  it("derives a distinct gradient stop hex color", () => {
    const stop = deriveGradientStop("#1A7348");
    expect(stop).toMatch(/^#[0-9A-F]{6}$/);
    expect(stop).not.toBe("#1A7348");
  });

  it("preserves WCAG AA contrast for dark text on bright yellow and lime gradient stops", () => {
    expect(getContrastRatio(deriveGradientStop("#CCCC18"), "#121212")).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(deriveGradientStop("#00FF00"), "#121212")).toBeGreaterThanOrEqual(4.5);
  });
});

describe("extractPaletteFromImageData", () => {
  it("extracts 6 curated swatches from a synthetic blue & orange pixel buffer", () => {
    const width = 4;
    const height = 4;
    const data = new Uint8ClampedArray(width * height * 4);

    for (let i = 0; i < width * height; i += 1) {
      const offset = i * 4;
      if (i < 10) {
        // Dominant deep blue
        data[offset] = 35;
        data[offset + 1] = 95;
        data[offset + 2] = 210;
        data[offset + 3] = 255;
      } else {
        // Secondary warm orange
        data[offset] = 230;
        data[offset + 1] = 120;
        data[offset + 2] = 40;
        data[offset + 3] = 255;
      }
    }

    const swatches = extractPaletteFromImageData(data, width, height);
    expect(swatches).toHaveLength(6);
    expect(swatches[0].id).toBe("vibrant");
    expect(swatches[3].id).toBe("pastel");
    expect(swatches[3].text).toBe("#121212");
    expect(swatches[4].bg).toBe("#18181B");
    expect(swatches[5].bg).toBe("#F4F4F5");
  });
});
