const LRC_TIMESTAMP_RE = /\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]/g;
const LRC_METADATA_RE = /^\[(ar|ti|al|by|offset|re|ve|length):.*\]$/i;

/**
 * Strips LRC time tags (e.g. [01:23.45]) and metadata headers from synced lyrics.
 */
export function stripLrcTimestamps(syncedLyrics: string): string {
  return syncedLyrics
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .filter((line) => !LRC_METADATA_RE.test(line.trim()))
    .map((line) => line.replace(LRC_TIMESTAMP_RE, "").trim())
    .join("\n");
}

/**
 * Normalizes raw manual or fetched text into clean, non-empty selectable lines.
 */
export function normalizeLyricsLines(rawText: string): string[] {
  return rawText
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/**
 * Extracts selectable lines from LRCLIB plainLyrics or syncedLyrics.
 * Prefers plainLyrics when available; falls back to timestamp-stripped syncedLyrics.
 */
export function parseLyricsToLines(
  plainLyrics?: string | null,
  syncedLyrics?: string | null
): string[] {
  const trimmedPlain = plainLyrics?.replace(/\r\n?/g, "\n").trim() ?? "";
  if (trimmedPlain) {
    const lines = normalizeLyricsLines(trimmedPlain);
    if (lines.length > 0) {
      return lines;
    }
  }

  const trimmedSynced = syncedLyrics?.trim() ?? "";
  if (trimmedSynced) {
    const stripped = stripLrcTimestamps(trimmedSynced);
    const lines = normalizeLyricsLines(stripped);
    if (lines.length > 0) {
      return lines;
    }
  }

  return [];
}

/**
 * Removes common "(feat. ...)" / "[...]" suffixes to improve fuzzy lyrics matching.
 */
export function cleanTrackTitleForSearch(title: string): string {
  return title
    .replace(/\s*[\(\[](?:feat\.?|ft\.?|with|remaster(?:ed)?|radio edit|bonus track|drumless edition|single version|deluxe)[^\)\]]*[\)\]]/gi, "")
    .replace(/\s*-\s*(?:remaster(?:ed)?\s*\d*|radio edit|single version).*$/i, "")
    .trim();
}

/**
 * Builds a Genius web search URL for a track using the primary artist and
 * cleaned track title (stripping feat./remastered suffixes for cleaner hits).
 */
export function buildGeniusSearchUrl(params: {
  artist?: string;
  title: string;
}): string | null {
  const artist = params.artist?.trim() ?? "";
  const rawTitle = params.title.trim();
  const cleanedTitle = cleanTrackTitleForSearch(rawTitle) || rawTitle;
  const query = [artist, cleanedTitle].filter(Boolean).join(" ").trim();

  if (!query) {
    return null;
  }

  const url = new URL("https://genius.com/search");
  url.searchParams.set("q", query);
  return url.toString();
}
