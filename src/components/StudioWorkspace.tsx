"use client";

import { useCallback, useRef, useState } from "react";
import { Disc3, Loader2 } from "lucide-react";
import type {
  CardConfig,
  PaletteSwatch,
  TrackMetadata,
  TrackSearchErrorCode,
  TrackSearchResponse,
} from "@/lib/types";
import { DEFAULT_SWATCHES } from "@/lib/card/colors";
import { isSpotifyMetadataTrack } from "@/lib/spotify-url";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/registry";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { TrackSearchBar } from "@/components/TrackSearchBar";
import { LyricsSelector } from "@/components/LyricsSelector";
import { StyleControls } from "@/components/StyleControls";
import { CardPreview } from "@/components/CardPreview";

const GITHUB_REPO_URL = "https://github.com/excalgm/lyrics-card-studio";

const SEARCH_ERROR_KEYS: Record<TrackSearchErrorCode, MessageKey> = {
  invalid_spotify_link: "search.invalidSpotifyLink",
  track_not_found: "search.trackNotFound",
  tracks_fetch_failed: "search.fetchFailed",
};

const INITIAL_CONFIG: CardConfig = {
  aspectRatio: "auto",
  backgroundStyle: "gradient",
  bgColor: DEFAULT_SWATCHES[0].bg,
  secondaryBgColor: DEFAULT_SWATCHES[0].secondaryBg,
  fontSize: "auto",
  alignment: "left",
  roundedCorners: true,
  showFooter: true,
};

const SAMPLE_QUERIES = [
  { label: "Daft Punk – Instant Crush", query: "Daft Punk Instant Crush" },
  { label: "The Weeknd – Blinding Lights", query: "The Weeknd Blinding Lights" },
  { label: "Кино – Группа крови", query: "Кино Группа крови" },
  { label: "Radiohead – Creep", query: "Radiohead Creep" },
];

export function StudioWorkspace() {
  const { t } = useI18n();
  const [selectedTrack, setSelectedTrack] = useState<TrackMetadata | null>(null);
  const [selectedLines, setSelectedLines] = useState<string[]>([]);
  const [swatches, setSwatches] = useState<PaletteSwatch[]>(DEFAULT_SWATCHES);
  const [cardConfig, setCardConfig] = useState<CardConfig>(INITIAL_CONFIG);
  const [loadingSample, setLoadingSample] = useState<string | null>(null);
  const [sampleErrorKey, setSampleErrorKey] = useState<MessageKey | null>(null);

  const selectedTrackIdRef = useRef<string | null>(null);

  const handleSelectTrack = useCallback((track: TrackMetadata) => {
    setSampleErrorKey(null);
    if (selectedTrackIdRef.current !== track.id) {
      selectedTrackIdRef.current = track.id;
      setSelectedLines([]);
    }
    if (!track.coverUrl) {
      setSwatches(DEFAULT_SWATCHES);
      setCardConfig((prev) => ({
        ...prev,
        bgColor: DEFAULT_SWATCHES[0].bg,
        secondaryBgColor: DEFAULT_SWATCHES[0].secondaryBg,
      }));
    }
    setSelectedTrack(track);
  }, []);

  const handleClearTrack = useCallback(() => {
    selectedTrackIdRef.current = null;
    setSelectedTrack(null);
    setSelectedLines([]);
    setSampleErrorKey(null);
  }, []);

  const handlePaletteExtracted = useCallback((nextSwatches: PaletteSwatch[]) => {
    setSwatches(nextSwatches);
    const primary = nextSwatches[0];
    if (primary) {
      setCardConfig((prev) => ({
        ...prev,
        bgColor: primary.bg,
        secondaryBgColor: primary.secondaryBg,
      }));
    }
  }, []);

  const handleLoadSample = async (query: string) => {
    setLoadingSample(query);
    setSampleErrorKey(null);
    try {
      const response = await fetch(
        `/api/tracks/search?q=${encodeURIComponent(query)}`
      );
      const data = (await response.json()) as TrackSearchResponse;
      if (!response.ok || data.error || data.tracks.length === 0) {
        setSampleErrorKey(
          data.errorCode
            ? SEARCH_ERROR_KEYS[data.errorCode]
            : "samples.loadError"
        );
        return;
      }
      handleSelectTrack(data.tracks[0]);
    } catch (error) {
      console.error("Sample track load error:", error);
      setSampleErrorKey("samples.networkError");
    } finally {
      setLoadingSample(null);
    }
  };

  const activeSourceLabel = selectedTrack
    ? isSpotifyMetadataTrack(selectedTrack)
      ? "Spotify"
      : "iTunes"
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#09090b] text-zinc-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-emerald-500 focus:px-3.5 focus:py-2 focus:text-sm focus:font-semibold focus:text-zinc-950 focus:outline-none focus:ring-2 focus:ring-emerald-300"
      >
        {t("a11y.skipToMain")}
      </a>

      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090b]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Disc3 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1
                translate="no"
                className="truncate text-sm font-bold tracking-tight text-zinc-100 sm:text-base"
              >
                {t("header.title")}
              </h1>
              <p className="truncate text-xs text-zinc-400">
                {t("header.subtitle")}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {activeSourceLabel && (
              <span
                translate="no"
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/90 px-3 py-1 text-xs font-medium text-zinc-300"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    activeSourceLabel === "Spotify" ? "bg-emerald-400" : "bg-sky-400"
                  }`}
                  aria-hidden="true"
                />
                {activeSourceLabel}
              </span>
            )}
            <LanguageSwitcher />
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("header.githubAriaLabel")}
              data-pressable
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/90 px-2.5 py-1 text-xs font-medium text-zinc-300 transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] hover:border-zinc-700 hover:bg-zinc-800/90 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.97] sm:px-3"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              >
                <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
              </svg>
              <span className="hidden sm:inline" translate="no">
                GitHub
              </span>
            </a>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8"
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <section className="space-y-6 lg:col-span-6">
            <div className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 sm:p-6">
              <TrackSearchBar
                selectedTrack={selectedTrack}
                onSelectTrack={handleSelectTrack}
                onClearTrack={handleClearTrack}
              />

              {!selectedTrack && (
                <div className="space-y-2.5 border-t border-zinc-800/70 pt-3.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                    {t("samples.heading")}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SAMPLE_QUERIES.map((sample) => {
                      const isBusy = loadingSample === sample.query;
                      return (
                        <button
                          key={sample.query}
                          type="button"
                          data-pressable
                          disabled={loadingSample !== null}
                          onClick={() => handleLoadSample(sample.query)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950/80 px-3 py-1.5 text-xs text-zinc-300 transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.97] disabled:opacity-50"
                        >
                          {isBusy && (
                            <Loader2
                              className="h-3 w-3 animate-spin text-emerald-400"
                              aria-hidden="true"
                            />
                          )}
                          <span>{sample.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {sampleErrorKey && (
                    <p role="alert" className="text-xs text-amber-300">
                      {t(sampleErrorKey)}
                    </p>
                  )}
                </div>
              )}
            </div>

            {selectedTrack && (
              <>
                <div className="panel-reveal rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 sm:p-6">
                  <LyricsSelector
                    key={selectedTrack.id}
                    track={selectedTrack}
                    selectedLines={selectedLines}
                    onSelectedLinesChange={setSelectedLines}
                  />
                </div>

                <div className="panel-reveal rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 sm:p-6">
                  <StyleControls
                    swatches={swatches}
                    config={cardConfig}
                    onChange={setCardConfig}
                    isSpotifyMetadata={isSpotifyMetadataTrack(selectedTrack)}
                  />
                </div>
              </>
            )}
          </section>

          <aside className="lg:sticky lg:top-24 lg:col-span-6">
            <CardPreview
              track={selectedTrack}
              lines={selectedLines}
              config={cardConfig}
              onPaletteExtracted={handlePaletteExtracted}
            />
          </aside>
        </div>
      </main>

      <footer className="border-t border-zinc-800/70 bg-[#09090b]">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-5 text-center text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:text-left lg:px-8">
          <p>{t("footer.trademarkNotice")}</p>
          <p className="shrink-0">
            {t("footer.lyricsCredit")}{" · "}
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              translate="no"
              className="text-zinc-400 underline-offset-4 transition-colors hover:text-zinc-200 hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80"
            >
              GitHub
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
