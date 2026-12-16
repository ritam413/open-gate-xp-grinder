# Project Context — GATE XP Farmer (`GATE PYQ`)

## Purpose
A cross-platform gamified GATE CSE study RPG (modeled after *The Forge* mechanics) that converts daily Hindi/Hinglish/English lecture videos and official 2010–2025 GATE CSE PYQs into pen-and-paper problems (NAT numericals, derivations, proofs — no MCQ-only shortcuts), spaced-repetition reviews, XP/combo rewards, and Weekly Boss battles.

## Milestone Phasing
- **Milestone 1:** Windows `.exe` (Tauri 2.0) + FastAPI server + Separate `SKIP LOCKED` worker + `lfnovo/open-notebook` (`:5055` via **OpenRouter**) + Supabase (Auth PKCE, Postgres RLS/RPCs, Realtime) + Night-Before Study Roadmap (`Colab T4` / local `faster-whisper`) + GATE CSE PYQ Grounding.
- **Milestone 2:** Android `.apk` (Tauri NDK + `tauri-plugin-auth-session` Chrome Custom Tabs) + optional `HKUDS/DeepTutor` (`:8001` profile).

## Architecture & Submodule Boundaries
Strict Turborepo workspace monorepo (`apps/tauri-app`, `packages/*`) + Domain-Layered FastAPI (`services/worker-api`) + Separate Worker Process (`python -m app.jobs.worker`).
- **Frontend Packages:**
  - `@gate/assets` (bundled offline WOFF2 fonts `Space Grotesk`/`Inter`/`JetBrains Mono`/`KaTeX`, SVG icons, instant SFX + CDN/Storage cache for heavy boss art)
  - `@gate/ui` (design tokens, KaTeX renderer, Framer Motion springs, `canvas-confetti`)
  - `@gate/rpg-engine` (pure XP curve `100*L^2`, rank ladder, GATE CSE subject-to-attribute map, Boss damage math)
  - `@gate/api-client` (Supabase PKCE client, `fetch`-SSE with 25s keepalive, multipart upload)
  - `@gate/telemetry` (`@sentry/react` with regex PII scrubber, `posthog-js`)
- **Client State Triad (Zero-Jitter Rule):**
  - **TanStack Query v5** (+ persisted `tauri-plugin-store` offline mutation queue): remote server truth & optimistic mutations (`scope: { id: 'attempts' }`).
  - **Zustand**: ephemeral 60fps UI state (`solveTimer`, `soundEnabled`, `confettiQueue`, `activeTheme`).
  - **Redux Toolkit**: deterministic RPG presentation, badge rules, and DevTools replay reconciled from Postgres RPC responses.
- **Backend & Platform:**
  - **FastAPI (`server` + `middleware`):** `RequestID -> Tauri CORS -> RateLimit -> Supabase JWKS Auth -> Global ErrorHandler`.
  - **Separate Worker (`background_jobs`):** Polls `video_jobs` (`FOR UPDATE SKIP LOCKED`, 15s `heartbeat_at`, startup stale-job reaper) -> `faster-whisper` (`16kHz` mono WAV + Silero VAD + Hinglish prompt, explicit CUDA cleanup) -> `open-notebook` (25-min chunks + LaTeX JSON sanitizer + non-MCQ Pydantic gate).
  - **Supabase DB:** `SELECT`-only RLS (`auth.uid() = user_id`); all XP, Boss HP, streak, and SM-2/FSRS writes execute inside `SECURITY DEFINER` RPCs (`ensure_user_profile`, `sync_daily_streak`, `award_attempt_xp`). `video_transcripts` is split out of `video_jobs` so Realtime stays lightweight.

## Visual & Design System Conventions
- **Palette (Coolors Fiery Ocean):** `#0b090a` (page void black), `#011627` / `#010d18` (ink black surfaces), `#fdfffc` (porcelain text), `#41ead4` (Frontend/UI), `#ff9f1c` (State & RPG), `#067ddf` (API & Middleware), `#f71735` (AI & Workers), `#43ca00` (DB & Auth), `#de052f` (Logs, Monitoring & QA).
- **Accessibility:** All UI & diagram node text MUST pass WCAG 2.1 AA (`>= 4.5:1`), no gradient headings, snappy `150ms cubic-bezier(0.23, 1, 0.32, 1)` transitions.

## Reference Artifacts
- Implementation Plan: `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`
- System Overview & Component Legend: `docs/architecture/system_overview.html`
- Mermaid & Graphify Diagrams: `docs/architecture/diagrams.md`, `graphify-out/`
- Pulled Stack Docs: `docs/stack/stack-docs-*.md`
