"use client";

import { useCallback, useRef, useState } from "react";
import { Disc3, Sparkles } from "lucide-react";
import type { CardConfig, PaletteSwatch, TrackMetadata } from "@/lib/types";
import { DEFAULT_SWATCHES } from "@/lib/card/colors";
import { TrackSearchBar } from "@/components/TrackSearchBar";
import { LyricsSelector } from "@/components/LyricsSelector";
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

export function StudioWorkspace() {
  const [selectedTrack, setSelectedTrack] = useState<TrackMetadata | null>(null);
  const [selectedLines, setSelectedLines] = useState<string[]>([]);
  const [providerMode, setProviderMode] = useState<"spotify" | "fallback" | null>(
    null
  );
  const [, setSwatches] = useState<PaletteSwatch[]>(DEFAULT_SWATCHES);
  const [cardConfig, setCardConfig] = useState<CardConfig>(INITIAL_CONFIG);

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

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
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

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <section className="space-y-6 lg:col-span-6">
            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 sm:p-6">
              <TrackSearchBar
                selectedTrack={selectedTrack}
                onSelectTrack={handleSelectTrack}
                onModeChange={setProviderMode}
              />
            </div>

            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 sm:p-6">
              <LyricsSelector
                key={selectedTrack?.id ?? "empty"}
                track={selectedTrack}
                selectedLines={selectedLines}
                onSelectedLinesChange={setSelectedLines}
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
    </div>
  );
}
