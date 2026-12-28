"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Disc3, Download, Loader2 } from "lucide-react";
import type { CardConfig, PaletteSwatch, TrackMetadata } from "@/lib/types";
import { getProxiedImageUrl } from "@/lib/spotify-url";
import { DEFAULT_SWATCHES, extractPaletteFromImage } from "@/lib/card/colors";
import { exportCardToBlob, renderLyricsCard } from "@/lib/card/renderer";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/registry";

interface CardPreviewProps {
  track: TrackMetadata | null;
  lines: string[];
  config: CardConfig;
  onPaletteExtracted: (swatches: PaletteSwatch[]) => void;
}

function sanitizeFileName(value: string): string {
  return value
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function CardPreview({
  track,
  lines,
  config,
  onPaletteExtracted,
}: CardPreviewProps) {
  const { t } = useI18n();
  const emptyCardPlaceholder = t("preview.emptyCardPlaceholder");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onPaletteRef = useRef(onPaletteExtracted);
  const feedbackTimerRef = useRef<number | null>(null);
  const [loadedCover, setLoadedCover] = useState<{
    url: string;
    img: HTMLImageElement;
  } | null>(null);
  const [dimensions, setDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [isTruncated, setIsTruncated] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [copyStatus, setCopyStatus] = useState<
    "idle" | "copied" | "downloaded" | "error"
  >("idle");
  const [feedbackKey, setFeedbackKey] = useState<MessageKey | null>(null);

  useEffect(() => {
    onPaletteRef.current = onPaletteExtracted;
  }, [onPaletteExtracted]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  // Load cover image through our same-origin proxy so Canvas stays untainted.
  useEffect(() => {
    if (!track?.coverUrl) {
      return;
    }

    let cancelled = false;
    const coverUrl = track.coverUrl;
    const proxiedUrl = getProxiedImageUrl(coverUrl);
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      if (cancelled) return;
      setLoadedCover({ url: coverUrl, img });
      const swatches = extractPaletteFromImage(img);
      onPaletteRef.current(swatches);
    };

    img.onerror = () => {
      if (cancelled) return;
      setLoadedCover(null);
      onPaletteRef.current(DEFAULT_SWATCHES);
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
      loadedCover?.url === track.coverUrl ? loadedCover.img : null;

    renderLyricsCard(canvas, {
      track,
      coverImage: activeCover,
      lines,
      config,
      emptyPlaceholder: emptyCardPlaceholder,
    })
      .then((layout) => {
        if (!cancelled) {
          setDimensions({ width: layout.width, height: layout.height });
          setIsTruncated(layout.truncated);
        }
      })
      .catch((error) => {
        console.error("Canvas render error:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [track, loadedCover, lines, config, emptyCardPlaceholder]);

  const showTemporaryFeedback = (
    status: "copied" | "downloaded" | "error",
    key: MessageKey
  ) => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    setCopyStatus(status);
    setFeedbackKey(key);
    feedbackTimerRef.current = window.setTimeout(() => {
      setCopyStatus("idle");
      setFeedbackKey(null);
      feedbackTimerRef.current = null;
    }, 2600);
  };

  const handleDownloadPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !track) return;

    setIsExporting(true);
    try {
      const blob = await exportCardToBlob(canvas);
      const url = URL.createObjectURL(blob);
      const fileName = sanitizeFileName(
        `${track.artists.join(", ")} - ${track.title}`
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `${fileName || "lyrics-card"}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showTemporaryFeedback("downloaded", "preview.feedbackDownloaded");
    } catch (error) {
      console.error("PNG download failed:", error);
      showTemporaryFeedback("error", "preview.feedbackExportError");
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (
      typeof navigator === "undefined" ||
      !navigator.clipboard ||
      typeof ClipboardItem === "undefined"
    ) {
      showTemporaryFeedback("error", "preview.feedbackClipboardUnsupported");
      return;
    }

    setIsExporting(true);
    try {
      // Pass the blob promise directly so Safari keeps the user-gesture activation.
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": exportCardToBlob(canvas) }),
      ]);
      showTemporaryFeedback("copied", "preview.feedbackCopied");
    } catch (error) {
      console.error("Clipboard copy failed:", error);
      showTemporaryFeedback("error", "preview.feedbackClipboardDenied");
    } finally {
      setIsExporting(false);
    }
  };

  if (!track) {
    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 p-8 text-center">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-800/80 text-zinc-400"
          aria-hidden="true"
        >
          <Disc3 className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-balance text-base font-semibold text-zinc-200">
          {t("preview.emptyHeading")}
        </h2>
        <p className="mt-1 max-w-sm text-sm text-zinc-400">
          {t("preview.emptyDescription")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            {t("preview.heading")}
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
            role="img"
            aria-label={t("preview.canvasAriaLabel", {
              title: track.title,
              artists: track.artists.join(", "),
            })}
            className="h-auto max-h-[62vh] w-auto max-w-full shadow-2xl"
          />
        </div>

        {isTruncated && (
          <p
            role="status"
            className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-center text-xs text-amber-200"
          >
            {t("preview.truncatedWarning", { ratio: config.aspectRatio })}
          </p>
        )}

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            data-pressable
            onClick={handleDownloadPng}
            disabled={isExporting}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-zinc-950 transition-[transform,background-color,opacity] duration-150 ease-[var(--ease-out)] hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 active:scale-[0.97] disabled:opacity-60"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : copyStatus === "downloaded" ? (
              <Check className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            {copyStatus === "downloaded"
              ? t("preview.downloaded")
              : t("preview.downloadPng")}
          </button>

          <button
            type="button"
            data-pressable
            onClick={handleCopyImage}
            disabled={isExporting}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800/90 px-4 py-2.5 text-sm font-semibold text-zinc-100 transition-[transform,background-color,border-color,opacity] duration-150 ease-[var(--ease-out)] hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.97] disabled:opacity-60"
          >
            {copyStatus === "copied" ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                {t("preview.copied")}
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                {t("preview.copyImage")}
              </>
            )}
          </button>
        </div>
      </div>

      <p
        role="status"
        aria-live="polite"
        className={`min-h-5 text-center text-xs font-medium transition-opacity duration-150 ease-[var(--ease-out)] ${
          feedbackKey ? "opacity-100" : "opacity-0"
        } ${copyStatus === "error" ? "text-amber-300" : "text-emerald-300"}`}
      >
        {feedbackKey ? t(feedbackKey) : "\u00A0"}
      </p>
    </div>
  );
}
