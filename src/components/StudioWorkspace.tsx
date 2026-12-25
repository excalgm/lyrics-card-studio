"use client";

import { useCallback, useRef, useState } from "react";
import { Disc3, Loader2, Sparkles } from "lucide-react";
import type {
  CardConfig,
  PaletteSwatch,
  TrackMetadata,
  TrackSearchResponse,
} from "@/lib/types";
import { DEFAULT_SWATCHES } from "@/lib/card/colors";
import { isSpotifyMetadataTrack } from "@/lib/spotify-url";
import { TrackSearchBar } from "@/components/TrackSearchBar";
import { LyricsSelector } from "@/components/LyricsSelector";
import { StyleControls } from "@/components/StyleControls";
import { CardPreview } from "@/components/CardPreview";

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
  const [selectedTrack, setSelectedTrack] = useState<TrackMetadata | null>(null);
  const [selectedLines, setSelectedLines] = useState<string[]>([]);
  const [providerMode, setProviderMode] = useState<"spotify" | "fallback" | null>(
    null
  );
  const [swatches, setSwatches] = useState<PaletteSwatch[]>(DEFAULT_SWATCHES);
  const [cardConfig, setCardConfig] = useState<CardConfig>(INITIAL_CONFIG);
  const [loadingSample, setLoadingSample] = useState<string | null>(null);

  const selectedTrackIdRef = useRef<string | null>(null);

  const handleSelectTrack = useCallback((track: TrackMetadata) => {
    if (selectedTrackIdRef.current !== track.id) {
      selectedTrackIdRef.current = track.id;
      setSelectedLines([]);
    }
    setSelectedTrack(track);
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
    try {
      const response = await fetch(
        `/api/tracks/search?q=${encodeURIComponent(query)}`
      );
      const data = (await response.json()) as TrackSearchResponse;
      setProviderMode(data.mode);
      if (response.ok && data.tracks.length > 0) {
        handleSelectTrack(data.tracks[0]);
      }
    } catch (error) {
      console.error("Sample track load error:", error);
    } finally {
      setLoadingSample(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#09090b] text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090b]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Disc3 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-zinc-100 sm:text-base">
                Lyrics Card Studio
              </h1>
              <p className="text-xs text-zinc-400">
                Spotify-style cards without the 5-line limit
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/90 px-3 py-1 text-xs font-medium text-zinc-300">
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
            <span>
              {providerMode === "spotify"
                ? "Spotify API"
                : providerMode === "fallback"
                  ? "Fallback Mode"
                  : "Studio Ready"}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <section className="space-y-6 lg:col-span-6">
            <div className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 sm:p-6">
              <TrackSearchBar
                selectedTrack={selectedTrack}
                onSelectTrack={handleSelectTrack}
                onModeChange={setProviderMode}
              />

              {!selectedTrack && (
                <div className="space-y-2 border-t border-zinc-800/70 pt-3">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                    Try a sample track
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SAMPLE_QUERIES.map((sample) => {
                      const isBusy = loadingSample === sample.query;
                      return (
                        <button
                          key={sample.query}
                          type="button"
                          disabled={loadingSample !== null}
                          onClick={() => handleLoadSample(sample.query)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950/80 px-3 py-1 text-xs text-zinc-300 transition hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-200 disabled:opacity-50"
                        >
                          {isBusy && (
                            <Loader2 className="h-3 w-3 animate-spin text-emerald-400" />
                          )}
                          <span>{sample.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 sm:p-6">
              <LyricsSelector
                key={selectedTrack?.id ?? "empty"}
                track={selectedTrack}
                selectedLines={selectedLines}
                onSelectedLinesChange={setSelectedLines}
              />
            </div>

            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 sm:p-6">
              <StyleControls
                swatches={swatches}
                config={cardConfig}
                onChange={setCardConfig}
                isSpotifyMetadata={
                  selectedTrack ? isSpotifyMetadataTrack(selectedTrack) : false
                }
              />
            </div>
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
          <p>
            Spotify and the Spotify logo are registered trademarks of Spotify AB. All rights to the Spotify watermark belong to Spotify AB. This project is an independent tool and is not affiliated with Spotify.
          </p>
          <p className="shrink-0">Lyrics are provided by LRCLIB.</p>
        </div>
      </footer>
    </div>
  );
}
