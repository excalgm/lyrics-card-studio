"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  DEFAULT_LOCALE,
  LOCALE_REGISTRY,
  resolveLocale,
  translate,
  type LocaleCode,
  type MessageKey,
} from "@/lib/i18n/registry";

const STORAGE_KEY = "lyrics-card-studio:locale";

type Listener = () => void;

const listeners = new Set<Listener>();
let cachedLocale: LocaleCode | null = null;

function readInitialClientLocale(): LocaleCode {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return resolveLocale([stored]);
    }
  } catch {
    // Ignore storage access errors (e.g. private browsing restrictions).
  }

  const browserLanguages =
    navigator.languages && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];
  return resolveLocale(browserLanguages);
}

function getClientSnapshot(): LocaleCode {
  if (cachedLocale === null) {
    cachedLocale = readInitialClientLocale();
  }
  return cachedLocale;
}

function getServerSnapshot(): LocaleCode {
  return DEFAULT_LOCALE;
}

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    cachedLocale = readInitialClientLocale();
    emitChange();
  };

  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function setStoredLocale(next: LocaleCode) {
  cachedLocale = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage write errors.
  }
  emitChange();
}

export type Translator = (
  key: MessageKey,
  params?: Record<string, string | number>
) => string;

interface I18nContextValue {
  locale: LocaleCode;
  setLocale: (next: LocaleCode) => void;
  t: Translator;
  locales: typeof LOCALE_REGISTRY;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const setLocale = useCallback((next: LocaleCode) => {
    setStoredLocale(next);
  }, []);

  const t = useCallback<Translator>(
    (key, params) => translate(locale, key, params),
    [locale]
  );

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = translate(locale, "meta.title");
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t,
      locales: LOCALE_REGISTRY,
    }),
    [locale, setLocale, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return context;
}
