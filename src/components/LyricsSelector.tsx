"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Edit3,
  Loader2,
  Music,
  RotateCcw,
  Save,
  X,
} from "lucide-react";
import type { LyricsResult, TrackMetadata } from "@/lib/types";
import { normalizeLyricsLines } from "@/lib/lyrics-parser";

interface LyricsSelectorProps {
  track: TrackMetadata | null;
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
  const [isLoading, setIsLoading] = useState(Boolean(track));
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isInstrumental, setIsInstrumental] = useState(false);
  const [lyricsSource, setLyricsSource] = useState<"lrclib" | "manual">("lrclib");
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState("");
  const lastClickedRef = useRef<number | null>(null);

  const applySelection = (nextIndices: number[], sourceLines: string[]) => {
    const uniqueSorted = [...new Set(nextIndices)]
      .filter((idx) => idx >= 0 && idx < sourceLines.length)
      .sort((a, b) => a - b);
    setSelectedIndices(uniqueSorted);
    onSelectedLinesChange(uniqueSorted.map((idx) => sourceLines[idx]));
  };

  useEffect(() => {
    if (!track) return;

    let cancelled = false;
    const controller = new AbortController();

    const loadLyrics = async () => {
      try {
        const params = new URLSearchParams({
          artist: track.artists.join(", "),
          track: track.title,
        });
        if (track.album) params.set("album", track.album);
        if (track.durationSec > 0) params.set("duration", String(track.durationSec));

        const response = await fetch(`/api/lyrics?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = (await response.json()) as LyricsResult & { error?: string };

        if (cancelled) return;

        setLyricsSource("lrclib");
        if (data.instrumental) {
          setIsInstrumental(true);
          setLines([]);
          setSelectedIndices([]);
          onSelectedLinesChange([]);
          setStatusMessage("This track is marked as instrumental. You can still add custom text.");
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
    };
    // Keyed by track.id in StudioWorkspace so this effect runs once per selected track.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id]);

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
    setDraftText(lines.join("\n"));
    setIsEditing(true);
  };

  const handleSaveManual = () => {
    const nextLines = normalizeLyricsLines(draftText);
    setLines(nextLines);
    setLyricsSource("manual");
    setIsInstrumental(false);
    setStatusMessage(
      nextLines.length === 0 ? "No lyrics entered yet. Click Edit lyrics to add lines." : null
    );
    setIsEditing(false);

    if (nextLines.length === 0) {
      applySelection([], []);
      return;
    }

    // Preserve previous selection if it still makes sense; otherwise select all up to 8 lines.
    const nextSelected =
      selectedIndices.length > 0 && selectedIndices.every((idx) => idx < nextLines.length)
        ? selectedIndices
        : nextLines.map((_, idx) => idx);
    applySelection(nextSelected, nextLines);
  };

  if (!track) {
    return (
      <div className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          2. Select Lyrics
        </h2>
        <p className="text-sm text-zinc-500">
          Search for a track or paste a Spotify link above to load lyrics. No 5-line limit!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            2. Select Lyrics
          </h2>
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-300 ring-1 ring-emerald-500/25">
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
                onClick={handleSelectAll}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={handleClearSelection}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-400 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-200"
              >
                <RotateCcw className="h-3 w-3" />
                Clear
              </button>
            </>
          )}

          {!isEditing ? (
            <button
              type="button"
              onClick={handleStartEditing}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800/80 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
            >
              <Edit3 className="h-3 w-3" />
              Edit lyrics
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-200"
              >
                <X className="h-3 w-3" />
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveManual}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
              >
                <Save className="h-3 w-3" />
                Save lyrics
              </button>
            </>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-zinc-800/80 bg-zinc-950/60 px-4 py-8 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
          <span>Fetching lyrics from LRCLIB...</span>
        </div>
      ) : isEditing ? (
        <div className="space-y-2">
          <textarea
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            rows={10}
            placeholder="Paste or edit lyrics here (one line per row)..."
            aria-label="Manual lyrics editor"
            className="w-full resize-y rounded-xl border border-zinc-700 bg-zinc-950/90 p-3.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/70 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
          <p className="text-xs text-zinc-500">
            One line per row. You can fix typos, paste missing lyrics, or write your own translation.
          </p>
        </div>
      ) : lines.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-5">
          <div className="flex items-center gap-2 text-sm text-zinc-300">
            <Music className="h-4 w-4 text-zinc-500" />
            <span>
              {isInstrumental
                ? "Instrumental track"
                : (statusMessage ?? "No lyrics available yet.")}
            </span>
          </div>
          <button
            type="button"
            onClick={handleStartEditing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30 transition hover:bg-emerald-500/25"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Paste lyrics manually
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="max-h-80 space-y-1 overflow-y-auto rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-2 pr-1.5">
            {lines.map((line, index) => {
              const isSelected = selectedIndices.includes(index);
              return (
                <button
                  key={`${index}-${line.slice(0, 12)}`}
                  type="button"
                  onClick={(e) => handleToggleLine(index, e.shiftKey)}
                  className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition ${
                    isSelected
                      ? "bg-emerald-500/15 text-emerald-100 ring-1 ring-emerald-500/35"
                      : "text-zinc-300 hover:bg-zinc-800/70 hover:text-zinc-100"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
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
            Click lines to toggle (no 5-line limit). Hold <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1 py-0.5 font-mono text-[10px] text-zinc-300">Shift</kbd> + click to select a range.
          </p>
        </div>
      )}
    </div>
  );
}
