# GATE XP Farmer

GATE XP Farmer is a study RPG for GATE CSE preparation. It turns daily lecture videos and GATE CSE problems into pen-and-paper quests (`nat`, `mcq`, `derivation`, `proof`), spaced-repetition reviews, XP combos, and Weekly Boss battles.

Stages 1 through 4 are implemented in this repository (engine, UI primitives, Supabase schema/RPCs, FastAPI worker API, transcription, PYQ seeding, and job runner). Downstream stages (the Tauri desktop/mobile shell, State Triad client sync, and Solve Arena UI) are specified in [the implementation plan](docs/superpowers/plans/2026-12-16-gate-xp-farmer.md) and are not built yet.

## Tech stack

| Layer | Technology | Package / source |
| :--- | :--- | :--- |
| Monorepo | pnpm (`12.29.0`) + Turborepo (`^2.5.4`) | `package.json`, `pnpm-workspace.yaml`, `turbo.json` |
| Engine & UI | TypeScript (`^5.8.2`), React (`^19.1.0`), Vite (`^6.3.5`) | `packages/rpg-engine`, `packages/ui`, `apps/stage1-playground` |
| Database | PostgreSQL 15+ / Supabase (`RLS` and `SECURITY DEFINER` RPCs) | `supabase/migrations/` |
| Worker API | Python 3.12+, FastAPI (`>=0.135.0`), `PyJWT`, `structlog`, Sentry, `sse-starlette` | `services/worker-api/app/` |
| Media & AI | `yt-dlp`, `ffmpeg`, `faster-whisper`, `pypdf`, Open Notebook (`:5055`) | `services/worker-api/app/pipeline/` |
| Testing | Vitest (`^3.1.1`), Testing Library, `pytest` (`>=8.3.0`) + PGlite (`^0.6.3`) | `packages/*/src/__tests__/`, `services/worker-api/tests/` |

## Directory map

```text
apps/
  stage1-playground/       Vite + React sandbox wiring @gate/rpg-engine and @gate/ui
packages/
  rpg-engine/              Pure TypeScript XP curve, rank ladder, attribute map, NAT grader
  ui/                      Coolors Fiery Ocean tokens and RPG React components
supabase/
  migrations/              Postgres tables, SELECT-only RLS policies, and RPG RPC functions
services/
  worker-api/
    app/auth/              Stateless Supabase JWKS ES256/RS256 Bearer JWT verification
    app/pipeline/          SSRF/path guards, faster-whisper, Open Notebook, PYQ seeder, question gate
    app/jobs/              Postgres SKIP LOCKED & PostgREST stores, Semaphore(1) runner, worker CLI
    app/routers/           /health, /api/v1/videos/*, /api/v1/transcripts/ingest, /jobs/*, /pyqs/seed
    tests/                 PGlite RLS/RPC, JWT/Sentry, transcriber, Open Notebook, and runner suites
docs/
  architecture/            System overview HTML and Mermaid diagrams
  stack/                   Pulled reference snippets for project frameworks
  superpowers/plans/       Full multi-stage implementation plan
```

## Architecture and data flow

1. **Client preview math (`@gate/rpg-engine`)** computes XP curves (`100 * L^2`), rank titles (`Initiate` to `Forgemaster`), attribute buckets (`Mind`, `Craft`, `Discipline`), Boss weakness multipliers (`1.5x`), and NAT (Numerical Answer Type question graded within tolerance) checks purely for instant UI feedback.
2. **UI primitives (`@gate/ui`)** render those values using the Fiery Ocean color palette (`tokens.ts`, `tokens.css`) with `tabular-nums` (fixed-width digits so live counters do not jump) and accessible `progressbar` roles.
3. **Database authority (`supabase/migrations/`)** blocks direct `INSERT`, `UPDATE`, and `DELETE` calls from `authenticated` clients via `SELECT`-only RLS (Row-Level Security, per-row Postgres access policies). All profile setup, streak checks, and attempt rewards run inside `SECURITY DEFINER` RPCs (stored functions running with the owner's privileges) that mirror `@gate/rpg-engine` formulas and update SM-2 (SuperMemo-2 spaced repetition) review intervals.
4. **Realtime split** publishes `video_jobs`, `study_roadmap`, and `boss_encounters` to `supabase_realtime` while keeping `video_transcripts` out of the publication so large transcript text never floods WebSocket updates.
5. **Worker API & queue (`services/worker-api/`)** validates Supabase Bearer JWTs via JWKS (public JSON Web Key Set), screens local/YouTube inputs against path traversal and SSRF (Server-Side Request Forgery), extracts 16kHz mono WAV for Hinglish `faster-whisper` (or accepts pre-transcribed Colab JSON), grounds 25-minute chunks against subject PYQ notebooks in Open Notebook, validates `nat`/`mcq`/`derivation`/`proof` outputs, and streams progress over SSE (`ping=25`).

## Common commands

Install workspace dependencies:

```powershell
pnpm install
```

Run all workspace TypeScript unit/component tests, typechecks, and production builds:

```powershell
pnpm test
pnpm typecheck
pnpm build
```

Launch the Stage 1 interactive Vite playground (`http://localhost:4173`):

```powershell
pnpm dev:stage1
```

Run the full backend test suite (Stages 2–4: PGlite RLS/RPC, JWT/Sentry, Whisper guards, Open Notebook, question schema, and job runner):

```powershell
python -m pytest services/worker-api/tests/ -v
```

Start the FastAPI worker server or standalone `FOR UPDATE SKIP LOCKED` worker (from `services/worker-api/`):

```powershell
uvicorn app.main:app --reload --port 8000
python -m app.jobs.worker
```

## Where to look

| If you want to... | Start here |
| :--- | :--- |
| Change XP, combo, Boss damage, or NAT rules | `packages/rpg-engine/src/progression.ts`, `subjectMapper.ts`, `rewardPreview.ts`, `natGrader.ts` and `supabase/migrations/002_rpg_rpcs.sql` |
| Edit Fiery Ocean colors or RPG components | `packages/ui/src/tokens.ts` and `packages/ui/src/*.tsx` |
| Preview Stage 1 components interactively | `apps/stage1-playground/src/App.tsx` |
| Inspect table constraints, indexes, or RLS | `supabase/migrations/001_initial_schema.sql` |
| Inspect FastAPI auth, logging, or `/health` | `services/worker-api/app/main.py`, `app/auth/supabase_jwt.py`, `app/logging_setup.py`, `app/routers/health.py` |
| Inspect Whisper, PYQ seeder, or question gate | `services/worker-api/app/pipeline/source_guard.py`, `transcriber.py`, `pyq_seeder.py`, `question_gen.py` |
| Inspect job claiming, runner, or SSE routes | `services/worker-api/app/jobs/pg_store.py`, `runner.py`, `app/routers/videos.py`, `app/routers/jobs.py` |
| Check project status and handoff context | `context.md`, `features_implemented.md`, `tracker.md` |
| Follow repo coding and comment rules | `AGENTS.md` |
