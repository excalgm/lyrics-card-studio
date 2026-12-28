# Lyrics Card Studio

> **Note:** This project was written by AI.

A web application for generating Spotify-style shareable lyrics cards without the 5-line limit, with automatic cover-art palette extraction, flexible aspect ratios, inline editing, and high-resolution PNG export.

![Screenshot of this app](./assets/screenshot-1.png)

## Features

- **No 5-line limit**: Select any number of lines (click or `Shift + click` for ranges) or edit lyrics manually.
- **Flexible track lookup**: Search by artist/track name or paste a Spotify URL (`open.spotify.com/track/...`, `spotify.link/...`, `spotify:track:...`).
- **Works out of the box**: Uses the official Spotify Web API when credentials are configured, and automatically falls back to iTunes Search API + Spotify oEmbed when they are not.
- **Automatic lyrics fetching**: Fetches plain and synced lyrics via [LRCLIB](https://lrclib.net) (stripping LRC timestamps automatically).
- **Cover-derived color palettes**: Extracts dominant and accent colors from album artwork with WCAG 2.1 contrast-aware text color selection.
- **WYSIWYG Canvas rendering & export**: Renders previews and exports from the same HTML5 Canvas 2D renderer (`Auto`, `1:1`, `9:16`, `16:9`) with PNG download and clipboard copy.
- **Extensible JSON localization**: Built-in `en-US` and `ru` UI translations with a header language switcher, browser-language auto-detection, and `localStorage` persistence.
- **One-click sample tracks**: Includes built-in English and Cyrillic sample chips so you can preview the generator immediately.

## Tech Stack

- **Framework**: Next.js (App Router, TypeScript, Tailwind CSS)
- **Icons**: `lucide-react`
- **Testing**: Vitest
- **External APIs**: Spotify Web API (optional), iTunes Search API & Spotify oEmbed (fallback), LRCLIB

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Optional: Configure Spotify Web API

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) (active Spotify Premium subscription is required for personal/development mode apps).
   - **Redirect URI**: Enter `http://127.0.0.1:3000/callback`. Spotify no longer allows `http://localhost` and requires an explicit loopback IP with a port. This app uses the server-side Client Credentials flow, so the redirect URI is not invoked at runtime, but the dashboard form requires one.
3. Set `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` in `.env.local`.
4. Restart `npm run dev`.

If these variables are omitted, the app runs seamlessly in fallback mode using iTunes Search API and Spotify oEmbed.

## Attribution & Trademarks

- When track metadata comes from Spotify (Web API or oEmbed), generated cards automatically display a monochrome Spotify logo watermark per [Spotify Design Guidelines](https://developer.spotify.com/documentation/design) and the UI provides a direct **Open on Spotify** link.
- When track metadata comes from the iTunes fallback, the Spotify watermark is hidden.
- Spotify and the Spotify logo are registered trademarks of **Spotify AB**. All rights to the Spotify watermark belong to **Spotify AB**. Lyrics are provided by [LRCLIB](https://lrclib.net).

## Localization

UI copy lives in JSON dictionaries under `src/lib/i18n/locales/` (currently `en-US.json` and `ru.json`) with zero runtime i18n dependencies. The selected locale is stored in `localStorage` (`lyrics-card-studio:locale`) and falls back to `navigator.languages`, then `en-US`.

To add a new language:

1. Copy `src/lib/i18n/locales/en-US.json` to `src/lib/i18n/locales/<code>.json` and translate the string values while keeping keys and `{placeholders}` unchanged.
2. Import the new file and add an entry (`{ code, label, shortLabel, messages }`) to `LOCALE_REGISTRY` in `src/lib/i18n/registry.ts`.

The header language switcher updates automatically from `LOCALE_REGISTRY`, and `npm test` checks key parity, non-empty values, and placeholder consistency across all registered locales.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start development server at `http://localhost:3000` |
| `npm run build` | Create production build |
| `npm run start` | Run production server |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest unit tests once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npx tsc --noEmit` | Run TypeScript type check |

## Architecture Overview

```text
Browser (React UI + Canvas Preview)
  ├── GET /api/tracks/search?q=...     -> Spotify Web API / short link resolver (or iTunes / oEmbed fallback)
  ├── GET /api/lyrics?...              -> LRCLIB exact lookup + search fallback
  └── GET /api/image-proxy?url=...     -> Allowlisted cover-art proxy (prevents tainted canvas / SSRF)
```

- **Canvas 2D WYSIWYG**: Both the live preview and exported PNG are rendered by the same deterministic Canvas 2D renderer, avoiding DOM-to-image quirks across browsers.
- **Image proxy security**: `/api/image-proxy` enforces `https:`, rejects credentials/custom ports, allowlists artwork hosts (`*.scdn.co`, `*.spotifycdn.com`, `*.mzstatic.com`), validates redirects manually before each hop, allows only raster image MIME types with a CSP sandbox header, and caps responses at 5 MB.
- **No database**: Stateless backend-for-frontend (BFF) route handlers with in-memory Spotify access token caching.
