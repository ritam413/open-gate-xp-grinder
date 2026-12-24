# Project Context — GATE XP Farmer (`GATE PYQ`)

## Purpose
A cross-platform gamified GATE CSE study RPG (modeled after *The Forge* mechanics) that converts daily Hindi/Hinglish/English lecture videos and official 2010–2025 GATE CSE PYQs into pen-and-paper problems (NAT numericals, solve-required calculation/trace MCQs, derivations, proofs — no trivia-only shortcuts, with GATE-style Mermaid diagrams), spaced-repetition reviews, XP/combo rewards, and Weekly Boss battles.

## Milestone Phasing
- **Milestone 1:** Windows `.exe` (Tauri 2.0, built via **GitHub Actions** `windows-latest` so 8 GB / low-disk hosts need no local Rust/MSVC) + FastAPI server + Separate `SKIP LOCKED` worker + `lfnovo/open-notebook` (`:5055` via **OpenRouter**, run **natively on Windows** without Docker — see `docs/guides/open-notebook-native-windows.md`) + Supabase (Auth PKCE, Postgres RLS/RPCs, Realtime — optional during local UI preview/PGlite tests) + Night-Before Study Roadmap (`Colab T4` / local `faster-whisper`) + GATE CSE PYQ Grounding.
- **Milestone 2:** Android `.apk` (Tauri NDK + `tauri-plugin-auth-session` Chrome Custom Tabs) + optional `HKUDS/DeepTutor` (`:8001` profile).

## Architecture & Submodule Boundaries
Strict Turborepo workspace monorepo (`pnpm@12.29.0` + `turbo@2.11.14`, `apps/*`, `packages/*`) + Domain-Layered FastAPI (`services/worker-api`) + Separate Worker Process (`python -m app.jobs.worker`).
- **Frontend Packages:**
  - `@gate/assets` *(pending Stage 5/6)* (bundled offline WOFF2 fonts `Space Grotesk`/`Inter`/`JetBrains Mono`/`KaTeX`, SVG icons, instant SFX + CDN/Storage cache for heavy boss art)
  - `@gate/ui` *(implemented in Stage 1)* (Fiery Ocean design tokens, `AttributeChip`, `RankBadge`, `XpBar`, `BossHpBar`; later KaTeX renderer, Framer Motion springs, `canvas-confetti`)
  - `@gate/rpg-engine` *(implemented in Stage 1)* (pure TypeScript XP curve `100*L^2`, rank ladder, GATE CSE subject-to-attribute map, preview Boss damage math, tolerance-safe `gradeNatAnswer`)
  - `@gate/stage1-playground` (`apps/stage1-playground`) — lightweight Vite preview app (`pnpm dev:stage1`) for Stage 1 visual verification
  - `@gate/api-client` *(implemented in Stage 5)* (Tauri Store / `localStorage` adapter, optional Supabase PKCE client, Bearer JWT refresh, `fetch`-SSE parser, configurable `WorkerClient` with multipart upload & `worker_offline` typing)
  - `@gate/telemetry` *(implemented in Stage 5)* (`@sentry/react` with regex PII/Bearer/JWT/email scrubber, `posthog-js`, safe no-op when keys are empty)

## Delivery & Learning Cadence (User Preference)
- **Component-wise build:** Build one stage at a time (`Stage 1 -> 7`) without dumping unrequested downstream stages.
- **Stage boundary gate:** Fast build per stage with TDD + automated verification (`pnpm test` / `pytest`), followed by a clear file walkthrough and 2–3 conceptual checkpoint questions before unlocking the next stage.
- **Port vs Clone:** Do NOT clone `ycianno/the-forge` (Express + `better-sqlite3` + vanilla DOM); port only its game formulas cleanly into `@gate/rpg-engine`.
- **Client State Triad (Zero-Jitter Rule):**
  - **TanStack Query v5** (+ persisted `tauri-plugin-store` offline mutation queue): remote server truth & optimistic mutations (`scope: { id: 'attempts' }`).
  - **Zustand**: ephemeral 60fps UI state (`solveTimer`, `soundEnabled`, `confettiQueue`, `activeTheme`).
  - **Redux Toolkit**: deterministic RPG presentation, badge rules, and DevTools replay reconciled from Postgres RPC responses.
- **Backend & Platform:**
  - **FastAPI (`server` + `middleware`):** `RequestID -> Tauri CORS -> RateLimit -> Supabase JWKS Auth -> Global ErrorHandler` + Stage 4 routes (`/api/v1/videos/ingest`, `/api/v1/videos/upload`, `/api/v1/transcripts/ingest`, `/api/v1/jobs/{id}/stream`, `DELETE /api/v1/jobs/{id}`, `/api/v1/jobs/{id}/regenerate`, `/api/v1/pyqs/seed`).
  - **Separate Worker (`background_jobs`):** Polls `video_jobs` (`PostgresJobStore` with `FOR UPDATE SKIP LOCKED`, or `SupabaseRestJobStore` via `service_role`; 15s `heartbeat_at`, startup stale-job reaper `>60s`, `asyncio.Semaphore(1)`) -> `faster-whisper` (`16kHz` mono WAV + Silero VAD + Hinglish prompt, explicit CUDA cleanup) -> `open-notebook` (25-min chunks + LaTeX JSON sanitizer + solve-required Pydantic gate allowing `nat`, `mcq` with `options_json`, `derivation`, `proof`, and `diagram_mermaid`).
  - **Supabase DB:** `SELECT`-only RLS (`auth.uid() = user_id`); all XP, Boss HP, streak, and SM-2/FSRS writes execute inside `SECURITY DEFINER` RPCs (`ensure_user_profile`, `sync_daily_streak`, `award_attempt_xp`). `video_transcripts` is split out of `video_jobs` so Realtime stays lightweight.

## Visual & Design System Conventions
- **Palette (Coolors Fiery Ocean):** `#0b090a` (page void black), `#011627` / `#010d18` (ink black surfaces), `#fdfffc` (porcelain text), `#41ead4` (Frontend/UI), `#ff9f1c` (State & RPG), `#067ddf` (API & Middleware), `#f71735` (AI & Workers), `#43ca00` (DB & Auth), `#de052f` (Logs, Monitoring & QA).
- **Accessibility:** All UI & diagram node text MUST pass WCAG 2.1 AA (`>= 4.5:1`), no gradient headings, snappy `150ms cubic-bezier(0.23, 1, 0.32, 1)` transitions.
- **Searchable UI Color Comments:** Every UI color token, CSS variable, and page/component style property must carry a short inline comment stating which surface it changes (page background, card/box background, navbar, borders, text color) so themes can be edited by searching the file.
- **Diagrams & SVG Asset Rule:** Question-sheet diagrams use **Mermaid** (`questions.diagram_mermaid`). Whenever static SVGs are created, **never** inline `<svg>` inside `.tsx` or logic files — store `.svg` files inside an `assets/` folder (e.g. `packages/assets/src/`), export them from an `index.ts` barrel file, and import from there where used.

## Reference Artifacts
- Implementation Plan: `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`
- System Overview & Component Legend: `docs/architecture/system_overview.html`
- Mermaid & Graphify Diagrams: `docs/architecture/diagrams.md`, `graphify-out/`
- Pulled Stack Docs: `docs/stack/stack-docs-*.md`
