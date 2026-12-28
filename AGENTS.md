<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# AGENTS.md

Guidelines and project context for AI coding agents working in this repository.

## Project Overview

**Spotify Lyrics Visualizer** is a Next.js (App Router, TypeScript, Tailwind CSS) web app that generates Spotify-style lyrics cards without the 5-line limit, with cover-extracted color palettes, aspect ratio presets (`auto`, `1:1`, `9:16`, `16:9`), inline lyrics editing, and high-DPI PNG download / clipboard copy.

## Mandatory Workflow Rules

1. **Commit after every logical milestone**: Keep the repo on branch `main` and create a clean, scoped git commit after each verified feature or logical step.
2. **All documentation in English**: Write `README.md`, `AGENTS.md`, `.env.example`, and code comments strictly in English.
3. **Incremental development & browser verification**: Build one feature at a time. After each feature, run automated checks (`npm test`, `npm run lint`, `npx tsc --noEmit`) and verify the live feature in Chrome via `browsermcp` (check UI, screenshot, and browser console for zero errors) before moving on to the next feature.
4. **Preserve Next.js agent blocks**: Do not remove the `nextjs-agent-rules` or `nextjs-agent-upgrade` blocks above; `next dev` regenerates them.

## Commands

```bash
npm run dev          # Start dev server on http://localhost:3000
npm run build        # Production build
npm run start        # Start production server
npm run lint         # Run ESLint
npm test             # Run Vitest unit tests (single run)
npm run test:watch   # Run Vitest in watch mode
npx tsc --noEmit     # Type check without emitting files
```

## Environment Variables

Copy `.env.example` to `.env.local`. Both variables are optional:

- `SPOTIFY_CLIENT_ID`: Spotify Developer App Client ID.
- `SPOTIFY_CLIENT_SECRET`: Spotify Developer App Client Secret.

Without these variables, the backend automatically operates in fallback mode (iTunes Search API + Spotify oEmbed). Never expose `SPOTIFY_CLIENT_SECRET` to client components.

## Directory Layout

```text
src/
  app/
    api/
      tracks/search/route.ts    # Track search & Spotify URL auto-resolve
      lyrics/route.ts           # LRCLIB lyrics lookup
      image-proxy/route.ts      # SSRF-safe cover art proxy for Canvas CORS
    globals.css                 # Tailwind v4 styles & dark studio baseline
    layout.tsx                  # Root layout with Manrope font (latin + cyrillic)
    page.tsx                    # Entry page mounting StudioWorkspace
  components/
    StudioWorkspace.tsx         # Main two-column workspace & state orchestration
    LanguageSwitcher.tsx        # Header locale selector dropdown
    TrackSearchBar.tsx          # Search input + Spotify link paste handler
    LyricsSelector.tsx          # Unlimited multi-line selector & inline editor
    StyleControls.tsx           # Aspect ratio, palette swatches, typography controls
    CardPreview.tsx             # Sticky Canvas preview + PNG/clipboard export
  lib/
    types.ts                    # Shared domain types
    spotify-url.ts              # Spotify URL/URI parser & artwork host allowlist
    lyrics-parser.ts            # LRC timestamp stripping & line normalization
    i18n/
      locales/
        en-US.json              # Canonical English (US) message dictionary
        ru.json                 # Russian message dictionary
      registry.ts               # Locale registry, BCP 47 matcher, translator
      I18nProvider.tsx          # Client context backed by useSyncExternalStore + localStorage
    card/
      colors.ts                 # HSL palette extraction & WCAG 2.1 contrast helpers
      layout.ts                 # Word wrapping & aspect-ratio layout math
      renderer.ts               # Deterministic HTML5 Canvas 2D renderer
    server/
      cache-policy.ts           # Shared cacheLife profiles, Cache-Control headers, key normalizers
      cached-api.ts             # Next.js 'use cache: remote' wrappers for upstream APIs
      image-cache.ts            # Byte-bounded in-memory LRU cache with in-flight coalescing
      spotify.ts                # Spotify Client Credentials client + token cache
      itunes.ts                 # iTunes Search API & Spotify oEmbed fallback
      lyrics.ts                 # LRCLIB HTTP client
    __tests__/
      cache-policy.test.ts      # Cache policy & key normalization tests
      colors.test.ts            # Contrast & palette extraction tests
      i18n.test.ts              # Locale parity, placeholder, and BCP 47 matching tests
      image-cache.test.ts       # Bounded LRU & request coalescing tests
      image-proxy.test.ts       # Image proxy MIME, CSP, redirect SSRF & size cap tests
      layout.test.ts            # Word wrapping, auto-scaling & overflow tests
      lyrics-parser.test.ts     # LRC stripping & title cleanup tests
      lyrics-server.test.ts     # LRCLIB candidate ranking & 5xx fail-fast tests
      spotify-server.test.ts    # Short link redirect guard & 401 token refresh tests
      spotify-url.test.ts       # Spotify URL/URI parsing & SSRF guard tests
```

## Key Architectural Decisions

- **HTML5 Canvas 2D WYSIWYG**: Avoid DOM-to-PNG libraries (`html2canvas`, `html-to-image`). The preview and PNG export share the same Canvas renderer.
- **Hashed Google Font handling**: `next/font/google` generates a hashed CSS font-family name. Always resolve the active font via `getComputedStyle(document.body).fontFamily` after awaiting `document.fonts.ready` before setting `ctx.font` in Canvas.
- **Image proxy SSRF protection**: `/api/image-proxy` must always validate URLs through `isSupportedArtworkUrl()` (`https:` only, no credentials/ports, allowlisted hosts: `*.scdn.co`, `*.spotifycdn.com`, `*.mzstatic.com`), validate each `redirect: "manual"` hop before fetching, allow only raster image MIME types with `Content-Security-Policy: default-src 'none'; sandbox`, and enforce a 5 MB limit.
- **No official Spotify lyrics API**: Spotify Web API does not expose lyrics. Fetch metadata/covers via Spotify (or iTunes/oEmbed fallback) and lyrics via LRCLIB (`https://lrclib.net`), with manual editing as a fallback.
- **Next.js 16 `cacheComponents: true`**: Data fetching is dynamic by default. Do not export `runtime` or `dynamic` route segment configs in API route handlers.
- **Multi-layer server-side caching**: Upstream JSON lookups (`search`, `resolve`, `lyrics`) go through `'use cache: remote'` wrappers in `src/lib/server/cached-api.ts` with normalized keys and conditional `cacheLife` profiles from `cache-policy.ts` (Vercel uses shared Runtime Cache; self-hosted Node.js falls back to Next.js's built-in 50 MB LRU). GET routes emit CDN-friendly `Cache-Control` headers (`s-maxage` + `stale-while-revalidate`; `no-store` on errors). `/api/image-proxy` uses a separate byte-bounded in-memory LRU (`image-cache.ts`, 20 MB total / 1 MB per entry) with in-flight request coalescing plus 7-day CDN caching (`s-maxage=604800, immutable`).
- **Localization (i18n)**: Zero-dependency JSON dictionaries under `src/lib/i18n/locales/` registered in `LOCALE_REGISTRY` (`src/lib/i18n/registry.ts`). `I18nProvider` uses `useSyncExternalStore` with `DEFAULT_LOCALE` (`en-US`) as the SSR snapshot to avoid hydration mismatches, reads `localStorage` (`lyrics-card-studio:locale`) and `navigator.languages` on the client, and syncs `<html lang>` and `document.title`. Keep error/status/feedback states as typed `MessageKey` values (not pre-translated strings) so switching languages updates visible messages live. API search errors emit machine-readable `errorCode` values alongside English `error` fallbacks.
- **React 19 effect hygiene**: Keep callback props used in debounced search effects inside refs (`onSelectTrackRef`, `onModeChangeRef`) and key `LyricsSelector` by `track.id` to avoid cascading renders or accidental re-fetches.
