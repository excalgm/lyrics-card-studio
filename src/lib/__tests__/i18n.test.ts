import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOCALE,
  LOCALE_REGISTRY,
  resolveLocale,
  translate,
} from "@/lib/i18n/registry";

function collectLeafEntries(
  node: unknown,
  prefix = ""
): Array<[string, string]> {
  if (typeof node === "string") {
    return [[prefix, node]];
  }
  if (typeof node !== "object" || node === null) {
    return [];
  }

  return Object.entries(node).flatMap(([key, value]) =>
    collectLeafEntries(value, prefix ? `${prefix}.${key}` : key)
  );
}

function extractPlaceholders(value: string): string[] {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

describe("LOCALE_REGISTRY parity", () => {
  const defaultEntry = LOCALE_REGISTRY.find(
    (entry) => entry.code === DEFAULT_LOCALE
  );

  it("includes the default locale", () => {
    expect(defaultEntry).toBeDefined();
  });

  it("keeps exact key parity, non-empty strings, and matching placeholders across all locales", () => {
    const baseEntries = collectLeafEntries(defaultEntry?.messages);
    const baseMap = new Map(baseEntries);
    const baseKeys = [...baseMap.keys()].sort();

    for (const entry of LOCALE_REGISTRY) {
      const localeEntries = collectLeafEntries(entry.messages);
      const localeMap = new Map(localeEntries);
      const localeKeys = [...localeMap.keys()].sort();

      expect(localeKeys, `keys mismatch for ${entry.code}`).toEqual(baseKeys);

      for (const [key, value] of localeEntries) {
        expect(value.trim().length, `empty value for ${entry.code}:${key}`).toBeGreaterThan(0);
        const baseValue = baseMap.get(key) ?? "";
        expect(
          extractPlaceholders(value),
          `placeholder mismatch for ${entry.code}:${key}`
        ).toEqual(extractPlaceholders(baseValue));
      }
    }
  });
});

describe("resolveLocale", () => {
  it("matches exact codes and normalizes case and underscores", () => {
    expect(resolveLocale(["en-US"])).toBe("en-US");
    expect(resolveLocale(["en_us"])).toBe("en-US");
    expect(resolveLocale(["RU"])).toBe("ru");
  });

  it("falls back to base language subtags", () => {
    expect(resolveLocale(["ru-RU"])).toBe("ru");
    expect(resolveLocale(["en-GB"])).toBe("en-US");
  });

  it("respects candidate priority order and defaults to en-US", () => {
    expect(resolveLocale([null, "", "fr-FR", "ru-RU", "en-US"])).toBe("ru");
    expect(resolveLocale(["de-DE", "ja-JP"])).toBe(DEFAULT_LOCALE);
    expect(resolveLocale([])).toBe(DEFAULT_LOCALE);
  });
});

describe("translate", () => {
  it("resolves nested keys and interpolates parameters in en-US and ru", () => {
    expect(translate("en-US", "lyrics.selectedCount", { count: 7 })).toBe(
      "7 selected"
    );
    expect(translate("ru", "lyrics.selectedCount", { count: 7 })).toBe(
      "Выбрано: 7"
    );
    expect(
      translate("ru", "preview.truncatedWarning", { ratio: "1:1" })
    ).toContain("1:1");
  });
});
