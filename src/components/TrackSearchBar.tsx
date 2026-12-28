"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, Loader2, Link2, Music2, Search, X } from "lucide-react";
import type {
  TrackMetadata,
  TrackSearchErrorCode,
  TrackSearchResponse,
} from "@/lib/types";
import {
  getProxiedImageUrl,
  isSpotifyInput,
  isSpotifyMetadataTrack,
} from "@/lib/spotify-url";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/registry";

const SEARCH_ERROR_KEYS: Record<TrackSearchErrorCode, MessageKey> = {
  invalid_spotify_link: "search.invalidSpotifyLink",
  track_not_found: "search.trackNotFound",
  tracks_fetch_failed: "search.fetchFailed",
};

interface TrackSearchBarProps {
  selectedTrack: TrackMetadata | null;
  onSelectTrack: (track: TrackMetadata) => void;
  onClearTrack?: () => void;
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
  onClearTrack,
}: TrackSearchBarProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TrackMetadata[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<MessageKey | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const onSelectTrackRef = useRef(onSelectTrack);

  useEffect(() => {
    onSelectTrackRef.current = onSelectTrack;
  }, [onSelectTrack]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      abortRef.current?.abort();
    };
  }, []);

  const resetSearchState = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    requestIdRef.current += 1;
    abortRef.current?.abort();
    setResults([]);
    setErrorKey(null);
    setIsLoading(false);
    setIsOpen(false);
    setHighlightedIndex(-1);
  }, []);

  const runSearch = useCallback(
    async (rawQuery: string, autoSelectSingle = false) => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      const trimmed = rawQuery.trim();
      if (!trimmed) {
        resetSearchState();
        return;
      }

      const requestId = ++requestIdRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setErrorKey(null);
      setIsOpen(true);

      try {
        const response = await fetch(
          `/api/tracks/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        const data = (await response.json()) as TrackSearchResponse;

        if (requestId !== requestIdRef.current) return;

        if (!response.ok || data.error) {
          setResults([]);
          setHighlightedIndex(-1);
          setErrorKey(
            data.errorCode
              ? SEARCH_ERROR_KEYS[data.errorCode]
              : "search.notFound"
          );
          return;
        }

        setResults(data.tracks);
        setHighlightedIndex(data.tracks.length > 0 ? 0 : -1);

        if (autoSelectSingle && data.tracks.length === 1) {
          onSelectTrackRef.current(data.tracks[0]);
          setIsOpen(false);
          setHighlightedIndex(-1);
        } else if (data.tracks.length === 0) {
          setErrorKey("search.noMatches");
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        if (requestId !== requestIdRef.current) return;
        setResults([]);
        setHighlightedIndex(-1);
        setErrorKey("search.networkError");
      } finally {
        if (requestId === requestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [resetSearchState]
  );

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }

    // Spotify links resolve immediately; text queries debounce to avoid spamming APIs.
    const delay = isSpotifyInput(trimmed) ? 0 : 350;
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void runSearch(trimmed, isSpotifyInput(trimmed));
    }, delay);

    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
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
    setErrorKey(null);
    setHighlightedIndex(-1);
  };

  const handleClear = () => {
    setQuery("");
    resetSearchState();
  };

  const isDropdownVisible =
    isOpen && (results.length > 0 || Boolean(errorKey) || isLoading);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setIsOpen(false);
      setHighlightedIndex(-1);
      return;
    }

    if (event.key === "ArrowDown" && results.length > 0) {
      event.preventDefault();
      if (!isOpen) setIsOpen(true);
      setHighlightedIndex((prev) => (prev + 1) % results.length);
      return;
    }

    if (event.key === "ArrowUp" && results.length > 0) {
      event.preventDefault();
      if (!isOpen) setIsOpen(true);
      setHighlightedIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
      return;
    }

    if (event.key === "Enter") {
      if (isOpen && highlightedIndex >= 0 && results[highlightedIndex]) {
        event.preventDefault();
        handleSelect(results[highlightedIndex]);
      } else if (query.trim()) {
        event.preventDefault();
        void runSearch(query, isSpotifyInput(query.trim()));
      }
    }
  };

  const looksLikeLink = isSpotifyInput(query);
  const activeOptionId =
    isDropdownVisible && highlightedIndex >= 0 && results[highlightedIndex]
      ? `track-option-${results[highlightedIndex].id}`
      : undefined;

  return (
    <div ref={containerRef} className="space-y-4">
      <label
        htmlFor="track-search-input"
        className="block text-xs font-semibold uppercase tracking-wider text-zinc-400"
      >
        {t("search.label")}
      </label>

      <div className="relative">
        <div
          className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-zinc-400"
          aria-hidden="true"
        >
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
          name="track-query"
          type="search"
          role="combobox"
          aria-expanded={isDropdownVisible}
          aria-controls="track-search-listbox"
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId}
          spellCheck={false}
          value={query}
          onChange={(e) => {
            const nextValue = e.target.value;
            setQuery(nextValue);
            if (!nextValue.trim()) {
              resetSearchState();
            } else {
              // Drop stale results immediately so pressing Enter before debounce searches the new query.
              requestIdRef.current += 1;
              abortRef.current?.abort();
              setResults([]);
              setErrorKey(null);
              setIsLoading(false);
              setHighlightedIndex(-1);
            }
          }}
          onFocus={() => {
            if (results.length > 0 || errorKey) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={t("search.placeholder")}
          autoComplete="off"
          className="w-full rounded-xl border border-zinc-700/80 bg-zinc-950/90 py-3 pl-10 pr-10 text-sm text-zinc-100 placeholder:text-zinc-500 transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:border-emerald-500/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/25 [&::-webkit-search-cancel-button]:hidden"
        />

        {query && (
          <button
            type="button"
            data-pressable
            onClick={handleClear}
            aria-label={t("search.clearAriaLabel")}
            className="absolute inset-y-0 right-2.5 flex items-center rounded-lg px-1.5 text-zinc-500 transition-[transform,color] duration-150 ease-[var(--ease-out)] hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.94]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {isDropdownVisible && (
          <div
            id="track-search-listbox"
            role="listbox"
            aria-label={t("search.resultsAriaLabel")}
            className="dropdown-popover overscroll-contain absolute left-0 right-0 top-[calc(100%+8px)] z-40 max-h-80 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950/95 p-1.5 shadow-2xl backdrop-blur-lg"
          >
            {isLoading && results.length === 0 && (
              <div className="flex items-center gap-2 px-3 py-4 text-sm text-zinc-400">
                <Loader2
                  className="h-4 w-4 animate-spin text-emerald-400"
                  aria-hidden="true"
                />
                <span>
                  {looksLikeLink ? t("search.resolvingLink") : t("search.searching")}
                </span>
              </div>
            )}

            {errorKey && !isLoading && (
              <div role="status" className="px-3 py-3 text-sm text-zinc-400">
                {t(errorKey)}
              </div>
            )}

            {results.map((track, idx) => {
              const duration = formatDuration(track.durationSec);
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={track.id}
                  id={`track-option-${track.id}`}
                  role="option"
                  aria-selected={isHighlighted}
                  type="button"
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => handleSelect(track)}
                  className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-[background-color,color] duration-120 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 ${
                    isHighlighted ? "bg-zinc-800/90" : "hover:bg-zinc-800/70"
                  }`}
                >
                  {track.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={getProxiedImageUrl(track.coverUrl)}
                      alt=""
                      width={44}
                      height={44}
                      className="h-11 w-11 shrink-0 rounded-md bg-zinc-800 object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-zinc-800 text-zinc-500"
                      aria-hidden="true"
                    >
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
              alt={t("search.coverAlt", { title: selectedTrack.title })}
              width={56}
              height={56}
              className="h-14 w-14 shrink-0 rounded-lg bg-zinc-800 object-cover shadow-md"
            />
          ) : (
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-400"
              aria-hidden="true"
            >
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
            <div className="flex items-center gap-1.5">
              <span
                translate="no"
                className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] font-medium tracking-wide text-zinc-300"
              >
                {isSpotifyMetadataTrack(selectedTrack) ? "Spotify" : "iTunes"}
              </span>
              {onClearTrack && (
                <button
                  type="button"
                  data-pressable
                  onClick={onClearTrack}
                  aria-label={t("search.clearSelectedAriaLabel")}
                  className="rounded-md p-1 text-zinc-500 transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] hover:bg-zinc-800 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 active:scale-[0.94]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            {selectedTrack.spotifyUrl && (
              <a
                href={selectedTrack.spotifyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded text-[11px] font-medium text-emerald-400 transition-colors duration-150 ease-[var(--ease-out)] hover:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80"
              >
                <span>{t("search.openOnSpotify")}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
