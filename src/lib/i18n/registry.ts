import enUS from "@/lib/i18n/locales/en-US.json";
import ru from "@/lib/i18n/locales/ru.json";

export type Messages = typeof enUS;

export interface LocaleDefinition {
  code: string;
  label: string;
  shortLabel: string;
  messages: Messages;
}

export const LOCALE_REGISTRY = [
  {
    code: "en-US",
    label: "English (US)",
    shortLabel: "EN",
    messages: enUS,
  },
  {
    code: "ru",
    label: "Русский",
    shortLabel: "RU",
    messages: ru,
  },
] as const satisfies readonly LocaleDefinition[];

export type LocaleCode = (typeof LOCALE_REGISTRY)[number]["code"];

export const DEFAULT_LOCALE: LocaleCode = "en-US";

type LeafPaths<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? `${Prefix}${K}`
    : LeafPaths<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

export type MessageKey = LeafPaths<Messages>;

const MESSAGES_BY_LOCALE = Object.fromEntries(
  LOCALE_REGISTRY.map((entry) => [entry.code, entry.messages])
) as Record<LocaleCode, Messages>;

function normalizeTag(tag: string): string {
  return tag.trim().replace(/_/g, "-").toLowerCase();
}

/**
 * Resolves the best registered locale from a prioritized list of BCP 47 tags.
 * Checks exact match first, then base language subtag (e.g. ru-RU -> ru, en-GB -> en-US).
 */
export function resolveLocale(
  candidates: readonly (string | null | undefined)[]
): LocaleCode {
  for (const raw of candidates) {
    if (!raw) continue;
    const normalized = normalizeTag(raw);
    if (!normalized) continue;

    const exact = LOCALE_REGISTRY.find(
      (entry) => normalizeTag(entry.code) === normalized
    );
    if (exact) return exact.code;

    const base = normalized.split("-")[0];
    const byBase = LOCALE_REGISTRY.find(
      (entry) => normalizeTag(entry.code).split("-")[0] === base
    );
    if (byBase) return byBase.code;
  }

  return DEFAULT_LOCALE;
}

function getNestedValue(obj: unknown, path: string): string | undefined {
  let current: unknown = obj;
  for (const segment of path.split(".")) {
    if (typeof current !== "object" || current === null || !(segment in current)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }
  return typeof current === "string" ? current : undefined;
}

export function translate(
  locale: LocaleCode,
  key: MessageKey,
  params?: Record<string, string | number>
): string {
  const template =
    getNestedValue(MESSAGES_BY_LOCALE[locale], key) ??
    getNestedValue(MESSAGES_BY_LOCALE[DEFAULT_LOCALE], key) ??
    key;

  if (!params) return template;

  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name)
      ? String(params[name])
      : match
  );
}
