# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users:** Everyday music listeners sharing song quotes in Telegram, Instagram Stories, X, and group chats who run into Spotify's 5-line lyrics card limit.
- **Origin and reach:** Built first as a personal tool for the creator and friends, and offered as a free, public web tool (open release / portfolio project) for a wider audience.

## Product Purpose

- **What it does:** Lets anyone search for a track or paste a Spotify link, select any number of lyric lines (or edit/paste custom text and translations), and immediately export a clean, high-resolution shareable lyrics card as a PNG or copy it to the clipboard.
- **Why it exists:** Native Spotify lyrics sharing caps selections at 5 lines, prevents fixing or translating lyrics, and restricts output formats. Lyrics Card Studio removes those limits while keeping creation instant.
- **What success means:** Going from a track query or Spotify URL to a ready-to-share PNG in seconds with zero login, reliable lyrics lookup or manual editing fallback, and pixel-accurate WYSIWYG parity between preview and export on both mobile and desktop browsers.

## Positioning

A fast, zero-login lyrics card generator with no self-branding watermark that removes Spotify's 5-line cap, supports full inline editing and translations in Latin and Cyrillic, works out of the box without Spotify API credentials (via automatic iTunes Search + Spotify oEmbed fallback), and exports deterministic WYSIWYG PNGs in flexible aspect ratios (`Auto`, `1:1`, `9:16`, `16:9`).

## Operating Context

- **Devices and channels:** Equal priority for mobile browsers (sharing directly into Stories, Telegram, X, and chats from a phone) and desktop browsers.
- **Core workflow:** Search by artist/title or paste a Spotify link (`open.spotify.com/track/...`, `spotify.link/...`, `spotify:track:...`) -> fetch lyrics automatically from LRCLIB (or paste/edit manually) -> select any number of lines -> adjust format and cover-derived card styling -> download PNG or copy image to clipboard.
- **External integrations:** Optional Spotify Web API (server-side Client Credentials), automatic fallback via iTunes Search API and Spotify oEmbed, and LRCLIB for plain/synced lyrics lookup.

## Capabilities and Constraints

- **Confirmed capabilities:**
  - Track search and direct resolution of full, short, and URI Spotify track links.
  - Zero-config fallback mode (iTunes Search + Spotify oEmbed) when Spotify credentials are not configured.
  - Automatic LRCLIB lyrics fetching with LRC timestamp stripping, instrumental track handling, unlimited multi-line selection (click and range selection), and inline manual lyrics editing.
  - Automatic cover-art color extraction with WCAG 2.1 contrast-aware text color calculation, solid/gradient fills, custom color picker, text alignment, font-size presets, and `Auto`, `1:1`, `9:16`, and `16:9` aspect ratios.
  - Deterministic HTML5 Canvas 2D WYSIWYG rendering with PNG download and clipboard image copy.
  - Localized UI (`en-US` and `ru`) backed by JSON locale files with a header language switcher, browser-language detection, and `localStorage` persistence.
  - One-click English and Cyrillic sample tracks for immediate preview.
- **Hard constraints:**
  - Stateless web app: no user accounts, no login wall, and no database.
  - Free to use with no Lyrics Card Studio watermark stamped on exported cards.
  - Multi-language UI via JSON dictionaries (`en-US` and `ru`, easily extended by registering new JSON files); card lyrics must support both Latin and Cyrillic scripts (including manual edits and translations).
  - Mobile web usability is on par with desktop web usability.
  - Mandatory Spotify Design Guidelines compliance: show the monochrome Spotify logo watermark on exported cards and an "Open on Spotify" link in the UI whenever track metadata originates from Spotify (Web API or oEmbed); hide the Spotify watermark for iTunes fallback tracks; keep the Spotify trademark and LRCLIB attribution notice.
  - SSRF-safe server-side artwork proxy (`https:` only, allowlisted hosts `*.scdn.co`, `*.spotifycdn.com`, `*.mzstatic.com`, `image/*` check, 5 MB limit) to keep Canvas exports untainted.
- **Open / undecided facts:**
  - Formal UI accessibility compliance target (e.g., WCAG 2.1 AA across all app controls) is not yet established beyond automated contrast selection on exported cards.
  - Existing metadata/doc titles (`Spotify Lyrics Visualizer` in `README.md` and `src/app/layout.tsx`) have not yet been aligned to the canonical name `Lyrics Card Studio`.

## Brand Commitments

- **Canonical product name:** **Lyrics Card Studio** (superseding the earlier repository/title name `Spotify Lyrics Visualizer` as the user-facing name).
- **Third-party marks and independence:** Independent tool not affiliated with Spotify. Spotify and the Spotify logo are registered trademarks of Spotify AB, and all rights to the Spotify watermark belong to Spotify AB. Lyrics are provided by LRCLIB.
- **No self-watermark:** Exported cards must never carry an app/creator watermark.

## Evidence on Hand

- Working Next.js App Router codebase (`src/components/StudioWorkspace.tsx`, `src/lib/card/renderer.ts`, `src/app/api/*`) with Vitest unit tests (`src/lib/__tests__/*.test.ts`).
- Built-in sample tracks demonstrating English and Cyrillic lyrics (`Daft Punk – Instant Crush`, `The Weeknd – Blinding Lights`, `Кино – Группа крови`, `Radiohead – Creep`).
- **Absences not to fabricate:** No user testimonials, usage metrics, press quotes, pricing, or production deployment/uptime claims exist; do not invent them.

## Product Principles

- **Zero-friction creation:** Go from search or pasted link to exported PNG in seconds with no sign-up, paywall, or mandatory API setup.
- **No artificial creative caps:** Never reintroduce line limits or restrict users from fixing, pasting, or translating lyrics.
- **WYSIWYG export fidelity:** The live preview and the exported PNG must always come from the same deterministic renderer.
- **Mobile and desktop as equals:** Selecting lines, editing lyrics, and exporting cards must work cleanly on phones as well as desktop screens.
- **Clean cards, honest attribution:** Keep exported cards free of self-branding while strictly honoring Spotify Design Guidelines and LRCLIB attribution.
