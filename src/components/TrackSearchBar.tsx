"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, Loader2, Link2, Music2, Search, X } from "lucide-react";
import type { TrackMetadata, TrackSearchResponse } from "@/lib/types";
import { getProxiedImageUrl, isSpotifyInput } from "@/lib/spotify-url";

interface TrackSearchBarProps {
  selectedTrack: TrackMetadata | null;
  onSelectTrack: (track: TrackMetadata) => void;
  onModeChange?: (mode: "spotify" | "fallback") => void;
}

function formatDuration(durationSec: number): string {
  if (!durationSec || durationSec <= 0) return "";
  const mins = Math.floor(durationSec / 60);
  const secs = durationSec % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function TrackSearchBar({
  selectedTrack,
  onSelectTrack,
  onModeChange,
}: TrackSearchBarProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TrackMetadata[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [providerMode, setProviderMode] = useState<"spotify" | "fallback" | null>(
    null
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const onSelectTrackRef = useRef(onSelectTrack);
  const onModeChangeRef = useRef(onModeChange);

  useEffect(() => {
    onSelectTrackRef.current = onSelectTrack;
    onModeChangeRef.current = onModeChange;
  }, [onSelectTrack, onModeChange]);

  const runSearch = useCallback(async (rawQuery: string, autoSelectSingle = false) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      abortRef.current?.abort();
      setResults([]);
      setError(null);
      setIsLoading(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);
    setIsOpen(true);

    try {
      const response = await fetch(
        `/api/tracks/search?q=${encodeURIComponent(trimmed)}`,
        { signal: controller.signal }
      );
      const data = (await response.json()) as TrackSearchResponse;

      if (requestId !== requestIdRef.current) return;

      setProviderMode(data.mode);
      onModeChangeRef.current?.(data.mode);

      if (!response.ok || data.error) {
        setResults([]);
        setError(data.error ?? "Could not find matching tracks.");
        return;
      }

      setResults(data.tracks);

      if (autoSelectSingle && data.tracks.length === 1) {
        onSelectTrackRef.current(data.tracks[0]);
        setIsOpen(false);
      } else if (data.tracks.length === 0) {
        setError("No tracks found. Try another query or paste a Spotify link.");
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      if (requestId !== requestIdRef.current) return;
      setResults([]);
      setError("Network error while searching for tracks.");
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }

    // Spotify links resolve immediately; text queries debounce to avoid spamming APIs.
    const delay = isSpotifyInput(trimmed) ? 0 : 350;
    const timer = window.setTimeout(() => {
      void runSearch(trimmed, isSpotifyInput(trimmed));
    }, delay);

    return () => window.clearTimeout(timer);
  }, [query, runSearch]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleSelect = (track: TrackMetadata) => {
    onSelectTrack(track);
    setIsOpen(false);
    setError(null);
  };

  const handleClear = () => {
    abortRef.current?.abort();
    setQuery("");
    setResults([]);
    setError(null);
    setIsOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setIsOpen(false);
    } else if (event.key === "Enter" && query.trim()) {
      event.preventDefault();
      void runSearch(query, isSpotifyInput(query.trim()));
    }
  };

  const looksLikeLink = isSpotifyInput(query);

  return (
    <div ref={containerRef} className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="track-search-input"
          className="text-xs font-semibold uppercase tracking-wider text-zinc-400"
        >
          1. Find a Track
        </label>
        {providerMode && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              providerMode === "spotify"
                ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                : "bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/25"
            }`}
          >
            {providerMode === "spotify" ? "Spotify API" : "Fallback (iTunes / oEmbed)"}
          </span>
        )}
      </div>

      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-zinc-400">
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
          ) : looksLikeLink ? (
            <Link2 className="h-4 w-4 text-emerald-400" />
          ) : (
            <Search className="h-4 w-4" />
          )}
        </div>

        <input
          id="track-search-input"
          type="text"
          value={query}
          onChange={(e) => {
            const nextValue = e.target.value;
            setQuery(nextValue);
            if (!nextValue.trim()) {
              abortRef.current?.abort();
              setResults([]);
              setError(null);
              setIsLoading(false);
              setIsOpen(false);
            }
          }}
          onFocus={() => {
            if (results.length > 0 || error) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search song or artist, or paste a Spotify link..."
          autoComplete="off"
          className="w-full rounded-xl border border-zinc-700/80 bg-zinc-950/90 py-3 pl-10 pr-10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/70 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
        />

        {query && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute inset-y-0 right-2.5 flex items-center rounded-lg px-1.5 text-zinc-500 transition hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {isOpen && (results.length > 0 || error || isLoading) && (
          <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 max-h-80 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950/95 p-1.5 shadow-2xl backdrop-blur-lg">
            {isLoading && results.length === 0 && (
              <div className="flex items-center gap-2 px-3 py-4 text-sm text-zinc-400">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                <span>
                  {looksLikeLink ? "Resolving Spotify link..." : "Searching tracks..."}
                </span>
              </div>
            )}

            {error && !isLoading && (
              <div className="px-3 py-3 text-sm text-zinc-400">{error}</div>
            )}

            {results.map((track) => {
              const duration = formatDuration(track.durationSec);
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => handleSelect(track)}
                  className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-zinc-800/80"
                >
                  {track.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={getProxiedImageUrl(track.coverUrl)}
                      alt={`${track.title} cover`}
                      className="h-11 w-11 shrink-0 rounded-md object-cover bg-zinc-800"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-zinc-800 text-zinc-500">
                      <Music2 className="h-5 w-5" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-zinc-100">
                      {track.title}
                    </p>
                    <p className="truncate text-xs text-zinc-400">
                      {track.artists.join(", ")}
                      {track.album ? ` · ${track.album}` : ""}
                    </p>
                  </div>

                  {duration && (
                    <span className="shrink-0 text-xs tabular-nums text-zinc-500">
                      {duration}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selectedTrack && (
        <div className="flex items-center gap-3.5 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
          {selectedTrack.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={getProxiedImageUrl(selectedTrack.coverUrl)}
              alt={`${selectedTrack.title} album cover`}
              className="h-14 w-14 shrink-0 rounded-lg object-cover shadow-md bg-zinc-800"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-400">
              <Music2 className="h-6 w-6" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-zinc-100">
              {selectedTrack.title}
            </p>
            <p className="truncate text-xs text-zinc-400">
              {selectedTrack.artists.join(", ")}
            </p>
            <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-500">
              {selectedTrack.album && (
                <span className="truncate">{selectedTrack.album}</span>
              )}
              {selectedTrack.durationSec > 0 && (
                <span className="shrink-0 tabular-nums">
                  {formatDuration(selectedTrack.durationSec)}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <span className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              {selectedTrack.source}
            </span>
            {selectedTrack.spotifyUrl && (
              <a
                href={selectedTrack.spotifyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 transition hover:text-emerald-300"
              >
                <span>Open on Spotify</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
