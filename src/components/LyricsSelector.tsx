"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Edit3, ExternalLink, Loader2, Music, RotateCcw, Save, X } from "lucide-react";
import type { LyricsResult, TrackMetadata } from "@/lib/types";
import { buildGeniusSearchUrl, normalizeLyricsLines } from "@/lib/lyrics-parser";

interface LyricsSelectorProps {
  track: TrackMetadata;
  selectedLines: string[];
  onSelectedLinesChange: (lines: string[]) => void;
}

export function LyricsSelector({
  track,
  selectedLines,
  onSelectedLinesChange,
}: LyricsSelectorProps) {
  const [lines, setLines] = useState<string[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isInstrumental, setIsInstrumental] = useState(false);
  const [lyricsSource, setLyricsSource] = useState<"lrclib" | "manual">("lrclib");
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState("");
  const lastClickedRef = useRef<number | null>(null);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const geniusSearchUrl = buildGeniusSearchUrl({
    artist: track.artists[0],
    title: track.title,
  });

  const applySelection = (nextIndices: number[], sourceLines: string[]) => {
    const uniqueSorted = [...new Set(nextIndices)]
      .filter((idx) => idx >= 0 && idx < sourceLines.length)
      .sort((a, b) => a - b);
    setSelectedIndices(uniqueSorted);
    onSelectedLinesChange(uniqueSorted.map((idx) => sourceLines[idx]));
  };

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    const loadLyrics = async () => {
      try {
        const params = new URLSearchParams({
          artist: track.artists.join(", "),
          track: track.title,
        });
        if (track.artists.length > 1 && track.artists[0]) {
          params.set("primaryArtist", track.artists[0]);
        }
        if (track.album) params.set("album", track.album);
        if (track.durationSec > 0) params.set("duration", String(track.durationSec));

        const response = await fetch(`/api/lyrics?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = (await response.json()) as LyricsResult & { error?: string };

        if (cancelled || controller.signal.aborted) return;

        setLyricsSource("lrclib");
        if (data.instrumental) {
          setIsInstrumental(true);
          setLines([]);
          setSelectedIndices([]);
          onSelectedLinesChange([]);
          setStatusMessage(
            "This track is marked as instrumental. You can still add custom text."
          );
          return;
        }

        if (!response.ok || !data.found || data.lines.length === 0) {
          setIsInstrumental(false);
          setLines([]);
          setSelectedIndices([]);
          onSelectedLinesChange([]);
          setStatusMessage(
            data.error ?? "Lyrics were not found in LRCLIB. Paste or type them manually."
          );
          return;
        }

        setIsInstrumental(false);
        setStatusMessage(null);
        setLines(data.lines);
        setDraftText(data.lines.join("\n"));

        const initialCount = Math.min(4, data.lines.length);
        const initialIndices = Array.from({ length: initialCount }, (_, i) => i);
        setSelectedIndices(initialIndices);
        onSelectedLinesChange(initialIndices.map((idx) => data.lines[idx]));
      } catch (err) {
        if ((err as Error).name === "AbortError" || cancelled) return;
        setLines([]);
        setSelectedIndices([]);
        onSelectedLinesChange([]);
        setStatusMessage("Could not load lyrics. Paste or type them manually.");
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadLyrics();

    return () => {
      cancelled = true;
      controller.abort();
      if (fetchAbortRef.current === controller) {
        fetchAbortRef.current = null;
      }
    };
    // Keyed by track.id in StudioWorkspace so this effect runs once per selected track.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track.id]);

  const handleToggleLine = (index: number, shiftKey: boolean) => {
    const selectedSet = new Set(selectedIndices);

    if (shiftKey && lastClickedRef.current !== null) {
      const start = Math.min(lastClickedRef.current, index);
      const end = Math.max(lastClickedRef.current, index);
      const shouldSelect = !selectedSet.has(index);

      for (let i = start; i <= end; i += 1) {
        if (shouldSelect) {
          selectedSet.add(i);
        } else {
          selectedSet.delete(i);
        }
      }
    } else if (selectedSet.has(index)) {
      selectedSet.delete(index);
    } else {
      selectedSet.add(index);
    }

    lastClickedRef.current = index;
    applySelection([...selectedSet], lines);
  };

  const handleSelectAll = () => {
    applySelection(
      lines.map((_, index) => index),
      lines
    );
  };

  const handleClearSelection = () => {
    lastClickedRef.current = null;
    applySelection([], lines);
  };

  const handleStartEditing = () => {
    fetchAbortRef.current?.abort();
    setIsLoading(false);
    setDraftText(lines.join("\n"));
    setIsEditing(true);
  };

  const handleSaveManual = () => {
    const nextLines = normalizeLyricsLines(draftText);
    lastClickedRef.current = null;
    setLines(nextLines);
    setLyricsSource("manual");
    setIsInstrumental(false);
    setStatusMessage(
      nextLines.length === 0
        ? "No lyrics entered yet. Click Edit lyrics to add lines."
        : null
    );
    setIsEditing(false);

    if (nextLines.length === 0) {
      applySelection([], []);
      return;
    }

    const nextSelected =
      selectedIndices.length > 0 &&
      selectedIndices.every((idx) => idx < nextLines.length)
        ? selectedIndices
        : nextLines.map((_, idx) => idx);
    applySelection(nextSelected, nextLines);
  };

  const handleEditorKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      handleSaveManual();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setIsEditing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Lyrics
          </h2>
          <span
            aria-live="polite"
            className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-300 ring-1 ring-emerald-500/25"
          >
            {selectedLines.length} selected
          </span>
          {lyricsSource === "manual" && (
            <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-300">
              Edited
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isEditing && lines.length > 0 && (
            <>
              <button
                type="button"
                data-pressable
                onClick={handleSelectAll}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-300 transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.97]"
              >
                Select all
              </button>
              <button
                type="button"
                data-pressable
                onClick={handleClearSelection}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-400 transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.97]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Clear
              </button>
            </>
          )}

          {!isEditing ? (
            <button
              type="button"
              data-pressable
              onClick={handleStartEditing}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800/80 px-2.5 py-1 text-xs font-medium text-zinc-200 transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.97]"
            >
              <Edit3 className="h-3 w-3" aria-hidden="true" />
              Edit lyrics
            </button>
          ) : (
            <>
              <button
                type="button"
                data-pressable
                onClick={() => setIsEditing(false)}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-400 transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] hover:bg-zinc-800 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.97]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                Cancel
              </button>
              <button
                type="button"
                data-pressable
                onClick={handleSaveManual}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-zinc-950 transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 active:scale-[0.97]"
              >
                <Save className="h-3 w-3" aria-hidden="true" />
                Save lyrics
              </button>
            </>
          )}
        </div>
      </div>

      {isLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-xl border border-zinc-800/80 bg-zinc-950/60 px-4 py-8 text-sm text-zinc-400"
        >
          <Loader2
            className="h-4 w-4 animate-spin text-emerald-400"
            aria-hidden="true"
          />
          <span>
            Fetching lyrics from <span translate="no">LRCLIB</span>…
          </span>
        </div>
      ) : isEditing ? (
        <div className="space-y-2">
          <textarea
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onKeyDown={handleEditorKeyDown}
            rows={10}
            placeholder="Paste or edit lyrics here (one line per row)…"
            aria-label="Manual lyrics editor"
            className="w-full resize-y rounded-xl border border-zinc-700 bg-zinc-950/90 p-3.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:border-emerald-500/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/25"
          />
          <p className="text-xs text-zinc-500">
            One line per row. Press{" "}
            <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1 py-0.5 font-mono text-[10px] text-zinc-300">
              ⌘/Ctrl + Enter
            </kbd>{" "}
            to save, or{" "}
            <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1 py-0.5 font-mono text-[10px] text-zinc-300">
              Esc
            </kbd>{" "}
            to cancel.
          </p>
        </div>
      ) : lines.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-5">
          <div role="status" className="flex items-center gap-2 text-sm text-zinc-300">
            <Music className="h-4 w-4 text-zinc-500" aria-hidden="true" />
            <span>
              {isInstrumental
                ? "Instrumental track"
                : (statusMessage ?? "No lyrics available yet.")}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-pressable
              onClick={handleStartEditing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30 transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-emerald-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.97]"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              Paste lyrics manually
            </button>
            {geniusSearchUrl && (
              <a
                href={geniusSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-pressable
                aria-label={`Find "${track.title}" on Genius (opens in a new tab)`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.97]"
              >
                <span>
                  Find on <span translate="no">Genius</span>
                </span>
                <ExternalLink
                  className="h-3.5 w-3.5 text-zinc-400"
                  aria-hidden="true"
                />
              </a>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="overscroll-contain max-h-80 space-y-1 overflow-y-auto rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-2 pr-1.5">
            {lines.map((line, index) => {
              const isSelected = selectedIndices.includes(index);
              return (
                <button
                  key={`${index}-${line.slice(0, 12)}`}
                  type="button"
                  data-pressable
                  aria-pressed={isSelected}
                  onClick={(e) => handleToggleLine(index, e.shiftKey)}
                  className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-[transform,background-color,color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.99] ${
                    isSelected
                      ? "bg-emerald-500/15 text-emerald-100 ring-1 ring-emerald-500/35"
                      : "text-zinc-300 hover:bg-zinc-800/70 hover:text-zinc-100"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-[background-color,border-color] duration-150 ease-[var(--ease-out)] ${
                      isSelected
                        ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                        : "border-zinc-700 bg-zinc-900"
                    }`}
                  >
                    {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                  <span className="flex-1 leading-snug">{line}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-zinc-500">
            Click lines to toggle (no 5-line limit). Hold{" "}
            <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1 py-0.5 font-mono text-[10px] text-zinc-300">
              Shift
            </kbd>{" "}
            + click to select a range.
          </p>
        </div>
      )}
    </div>
  );
}
