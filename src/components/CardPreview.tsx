"use client";

import { useEffect, useRef, useState } from "react";
import { Disc3 } from "lucide-react";
import type { CardConfig, PaletteSwatch, TrackMetadata } from "@/lib/types";
import { getProxiedImageUrl } from "@/lib/spotify-url";
import { extractPaletteFromImage } from "@/lib/card/colors";
import { renderLyricsCard } from "@/lib/card/renderer";

interface CardPreviewProps {
  track: TrackMetadata | null;
  lines: string[];
  config: CardConfig;
  onPaletteExtracted: (swatches: PaletteSwatch[]) => void;
}

export function CardPreview({
  track,
  lines,
  config,
  onPaletteExtracted,
}: CardPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coverImageRef = useRef<HTMLImageElement | null>(null);
  const onPaletteRef = useRef(onPaletteExtracted);
  const [loadedCoverUrl, setLoadedCoverUrl] = useState<string>("");
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(
    null
  );

  useEffect(() => {
    onPaletteRef.current = onPaletteExtracted;
  }, [onPaletteExtracted]);

  // Load cover image through our same-origin proxy so Canvas stays untainted.
  useEffect(() => {
    if (!track?.coverUrl) {
      coverImageRef.current = null;
      return;
    }

    let cancelled = false;
    const proxiedUrl = getProxiedImageUrl(track.coverUrl);
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      if (cancelled) return;
      coverImageRef.current = img;
      setLoadedCoverUrl(track.coverUrl);
      const swatches = extractPaletteFromImage(img);
      onPaletteRef.current(swatches);
    };

    img.onerror = () => {
      if (cancelled) return;
      coverImageRef.current = null;
      setLoadedCoverUrl("");
    };

    img.src = proxiedUrl;

    return () => {
      cancelled = true;
    };
  }, [track?.coverUrl]);

  // Re-render card deterministically whenever track, artwork, lines, or style change.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!track || !canvas) return;

    let cancelled = false;
    const activeCover =
      loadedCoverUrl === track.coverUrl ? coverImageRef.current : null;

    renderLyricsCard(canvas, {
      track,
      coverImage: activeCover,
      lines,
      config,
    })
      .then((layout) => {
        if (!cancelled) {
          setDimensions({ width: layout.width, height: layout.height });
        }
      })
      .catch((error) => {
        console.error("Canvas render error:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [track, loadedCoverUrl, lines, config]);

  if (!track) {
    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 p-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-800/80 text-zinc-400">
          <Disc3 className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-zinc-200">
          Live Canvas Preview
        </h2>
        <p className="mt-1 max-w-sm text-sm text-zinc-400">
          Search for a song or paste a Spotify link to generate a high-resolution lyrics card.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Live Preview
        </h2>
        {dimensions && (
          <span className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[11px] font-medium tabular-nums text-zinc-400">
            {dimensions.width} × {dimensions.height} px
          </span>
        )}
      </div>

      <div className="flex min-h-[360px] items-center justify-center rounded-xl bg-[#09090b]/80 p-4 ring-1 ring-inset ring-zinc-800/70">
        <canvas
          ref={canvasRef}
          className="h-auto max-h-[68vh] w-auto max-w-full shadow-2xl"
        />
      </div>
    </div>
  );
}
