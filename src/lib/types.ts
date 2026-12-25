export type TrackSource = "spotify" | "itunes" | "oembed";

export interface TrackMetadata {
  id: string;
  title: string;
  artists: string[];
  album: string;
  durationSec: number;
  coverUrl: string;
  spotifyUrl?: string;
  source: TrackSource;
}

export interface TrackSearchResponse {
  tracks: TrackMetadata[];
  mode: "spotify" | "fallback";
  error?: string;
}

export interface LyricsResult {
  lines: string[];
  plainLyrics: string;
  instrumental: boolean;
  found: boolean;
  source: "lrclib" | "manual";
  synced: boolean;
}

export type CardAspectRatio = "auto" | "1:1" | "9:16" | "16:9";

export type FontSizePreset = "auto" | "sm" | "md" | "lg";

export type TextAlignment = "left" | "center";

export type BackgroundStyle = "solid" | "gradient";

export interface PaletteSwatch {
  id: string;
  label: string;
  bg: string;
  secondaryBg: string;
  text: string;
  mutedText: string;
}

export interface CardConfig {
  aspectRatio: CardAspectRatio;
  backgroundStyle: BackgroundStyle;
  bgColor: string;
  secondaryBgColor: string;
  fontSize: FontSizePreset;
  alignment: TextAlignment;
  roundedCorners: boolean;
  showFooter: boolean;
}
