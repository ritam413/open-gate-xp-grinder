# Features Implemented — GATE XP Farmer

## Current Status Overview
Stage 1 (`@gate/rpg-engine`, `@gate/ui`, and `apps/stage1-playground` Vite sandbox) is **Implemented and Verified** inside the Turborepo monorepo. Stage 2+ (Supabase, FastAPI, Worker, Tauri M1 shell) remain planned.

| Feature / Artifact | Status | Details | Files |
| :--- | :--- | :--- | :--- |
| **V3 Implementation Plan** | Implemented (Spec) | 9-task TDD plan covering M1 (Windows `.exe` + Open Notebook + OpenRouter + PYQ grounding + Roadmap) and M2 (Android NDK `.apk` + DeepTutor), hardened via Council & Adversarial reviews. | `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md` |
| **Architecture, Data Flow & Dependency Diagrams** | Implemented | Interactive Graphify graphs + side legends, WCAG-verified `callflow.html`s (`70/70` nodes >= 4.90:1 AA), `GRAPH_TREE.html`, `system_overview.html`, and Mermaid `diagrams.md`. Verified `0` circular dependencies via `graphify cycles`. | `docs/architecture/system_overview.html`, `docs/architecture/diagrams.md`, `graphify-out/` |
| **Tech Stack Reference Docs** | Implemented | Pulled via Context7 MCP & Firecrawl for Tauri v2, Supabase PKCE/Realtime, TanStack/Zustand/Redux, FastAPI/faster-whisper, Sentry/structlog/PostHog/KaTeX/Motion, and Open Notebook API. | `docs/stack/stack-docs-*.md` |
| **Stage 1: `@gate/rpg-engine`** | Implemented | Pure TypeScript quadratic XP curve (`100 * L^2`), 5-tier Rank ladder (`Initiate` -> `Forgemaster`), GATE CSE subject-to-attribute mapper (`Mind`/`Craft`/`Discipline`), Boss weak-attribute preview damage, and tolerance-aware NAT grader. Verified via Vitest (`5/5` tests pass). | `packages/rpg-engine/src/forgeMath.ts`, `packages/rpg-engine/src/types.ts`, `packages/rpg-engine/src/__tests__/forgeMath.test.ts` |
| **Stage 1: `@gate/ui` & `apps/stage1-playground`** | Implemented | Coolors Fiery Ocean tokens (`#0b090a`, `#011627`, `#41ead4`, `#ff9f1c`, `#f71735`, `#43ca00`), `AttributeChip`, `RankBadge`, `XpBar`, `BossHpBar` (`2/2` Vitest/RTL tests pass), plus interactive Vite playground (`pnpm dev:stage1`). | `packages/ui/src/*.tsx`, `packages/ui/src/tokens.ts`, `apps/stage1-playground/src/App.tsx` |
| **Stage 2+: Supabase, FastAPI Worker & Tauri (`Task 1–8`)** | Planned | Supabase RLS/RPCs, FastAPI JWKS/middleware, Whisper/Colab ingest, Open Notebook + PYQ question gen, Tauri Windows `.exe`, PaperSolveArena, M2 Android NDK `.apk`. | — |
