# Agent Handoff Log — GATE XP Farmer (`GATE PYQ`)

## 2026-12-16 — Official Repo Initialization, Plan & Architecture Transfer

### Objective
Move all GATE RPG Adventure planning documents, Graphify/Mermaid architecture diagrams, and pulled tech-stack documentation into the official project workspace `C:\CCodes_WebDevelopment\hckthon\GATE PYQ` and initialize Git + persistent memory files.

### Changes Made
- Moved `docs/architecture/`, `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`, `graphify-out/`, and `docs/stack/stack-docs-*.md` from `c:\Users\LENOVO\Downloads\downloader ham` into `C:\CCodes_WebDevelopment\hckthon\GATE PYQ`.
- Initialized Git repository (`git init`) and added `.gitignore`.
- Created persistent memory baseline: `context.md`, `features_implemented.md`, and `tracker.md`.

### Files Changed
- `.gitignore` (Created)
- `context.md` (Created)
- `features_implemented.md` (Created)
- `tracker.md` (Created)
- `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md` (Transferred)
- `docs/architecture/diagrams.md` & `docs/architecture/system_overview.html` (Transferred)
- `docs/stack/stack-docs-*.md` (6 files transferred)
- `graphify-out/**` (Interactive graphs, SVGs, callflows, and dependency tree transferred)

### Verification
- Verified all 31 transferred files exist in `C:\CCodes_WebDevelopment\hckthon\GATE PYQ` and `.git/` initialized cleanly.
- Verified `system_overview.html` relative links (`../../graphify-out/...`) remain intact.

### Current State
Official project repository is initialized with complete, reviewed V3 architecture specs, diagrams, and local stack docs. No application source code has been scaffolded yet.

### Remaining Work
- Execute Milestone 1 starting with **Task 0** (Turborepo monorepo scaffold, `docker-compose.yml` for `open-notebook`, `colab/gate_whisper_batch.ipynb`, and Windows Tauri 2.0 walking skeleton) in `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`.

### Next Agent Instructions
1. Open this folder (`C:\CCodes_WebDevelopment\hckthon\GATE PYQ`) as the active workspace.
2. Read `context.md`, `features_implemented.md`, and `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`.
3. Note that official GATE CSE 2010–2025 PYQ PDFs currently reside in `c:\Users\LENOVO\Downloads\downloader ham\downloads\previous year papers\` when seeding `pyq_seeder.py` in Task 4 (or copy/point `ALLOWED_PYQ_DIRS` there).
4. Start **Task 0** when the user is ready to scaffold code.


## 2026-12-16 — Stage 1: Turborepo Bootstrap, `@gate/rpg-engine`, `@gate/ui` & Vite Playground

### Objective
Finalize the component-by-component learning cadence via `/grill-me` and implement + verify **Stage 1** (`@gate/rpg-engine` pure TypeScript RPG math, `@gate/ui` Coolors Fiery Ocean primitives, and `apps/stage1-playground` Vite preview) before Stage 2 (`supabase/` schema, RLS, and `SECURITY DEFINER` RPCs).

### Changes Made
- Completed 4-question `/grill-me` alignment locking in: Stage 1 entry point, fast component build + deep-dive walkthrough & 2–3 checkpoint Q&A at each stage boundary, plus visual Vite playground alongside Vitest unit tests.
- Installed global `pnpm@12.29.0` (Node `v22.13.0`, npm `10.9.2`) and bootstrapped Turborepo (`turbo@2.11.14`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`).
- Implemented `@gate/rpg-engine` using TDD (`forgeMath.test.ts` red -> green): `xpForLevel`, `calculateLevelAndRank`, `mapSubjectToAttribute`, `calculateAttemptRewards`, and `gradeNatAnswer`.
- Implemented `@gate/ui` with Coolors Fiery Ocean tokens (`tokens.ts`, `tokens.css`), `AttributeChip`, `RankBadge`, `XpBar`, `BossHpBar`, and React Testing Library tests.
- Created `apps/stage1-playground` (`vite --port 4173`) wiring `@gate/rpg-engine` + `@gate/ui` for live interactive testing of XP leveling, combo multipliers, Boss weak-attribute strikes, and numeric NAT tolerance grading.

### Files Changed
- `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `turbo.json`, `tsconfig.base.json` (Created)
- `packages/rpg-engine/package.json`, `packages/rpg-engine/tsconfig.json`, `packages/rpg-engine/src/types.ts`, `packages/rpg-engine/src/forgeMath.ts`, `packages/rpg-engine/src/index.ts`, `packages/rpg-engine/src/__tests__/forgeMath.test.ts` (Created)
- `packages/ui/package.json`, `packages/ui/tsconfig.json`, `packages/ui/vitest.config.ts`, `packages/ui/src/tokens.ts`, `packages/ui/src/tokens.css`, `packages/ui/src/AttributeChip.tsx`, `packages/ui/src/RankBadge.tsx`, `packages/ui/src/XpBar.tsx`, `packages/ui/src/BossHpBar.tsx`, `packages/ui/src/index.ts`, `packages/ui/src/__tests__/setup.ts`, `packages/ui/src/__tests__/components.test.tsx` (Created)
- `apps/stage1-playground/package.json`, `apps/stage1-playground/tsconfig.json`, `apps/stage1-playground/vite.config.ts`, `apps/stage1-playground/index.html`, `apps/stage1-playground/src/main.tsx`, `apps/stage1-playground/src/App.tsx` (Created)
- `features_implemented.md`, `tracker.md` (Updated)

### Implementation Details
- Level calculation maps `totalXp` via `Math.max(1, Math.floor(Math.sqrt(safeXp / 100)))` with Level 1 floor `0` and `xpForLevel(L) = 100 * L * L`, so `2500 XP` evaluates cleanly to `Level 5 · Apprentice` (`progressPct = 0` toward Level 6 `3600 XP`).
- Client-side `calculateAttemptRewards` is strictly a UI preview helper; authoritative XP, Boss HP, streak-freeze, and cooldown state remain reserved for Stage 2 `SECURITY DEFINER` Postgres RPCs.
- `@gate/assets` (bundled offline WOFF2 fonts, SVG icons, SFX) was intentionally deferred until asset collection in later UI/Tauri integration rather than adding empty stubs.

### Verification
- `pnpm test` (`turbo run test`) -> PASS (`@gate/rpg-engine`: 5/5 tests passed in `forgeMath.test.ts`; `@gate/ui`: 2/2 tests passed in `components.test.tsx`).
- `pnpm typecheck` (`turbo run typecheck`) -> PASS (`5 successful, 5 total`).
- `pnpm build` (`turbo run build`) -> PASS (`3 successful, 3 total`; Vite production bundle built `37` modules in `825ms`).

### Current State
Stage 1 code, unit/component tests, typechecks, and Vite playground production build are all green. The Stage 1 walkthrough and Q&A checkpoint are **CLEARED**:
- User correctly answered Q1 (client-computed rewards cannot be trusted on save because requests/values can be intercepted or tampered with).
- Q2 (Turborepo `^build` dependency order), Q3 (IEEE-754 `+ 1e-9` float tolerance in `gradeNatAnswer`), and why `ycianno/the-forge` was ported instead of cloned were explained and resolved.
- User is opening a new chat and will type **`go Stage 2`**.
- Stage 1 files are currently built and verified in the working tree (run `git status -s` in `C:\CCodes_WebDevelopment\hckthon\GATE PYQ` if committing before Stage 2 edits).

### Remaining Work
- **Stage 2 (Immediate Next):** Create `supabase/migrations/001_initial_schema.sql` & `002_rpg_rpcs.sql` with `SELECT`-only RLS and `SECURITY DEFINER` RPC tests (`services/worker-api/tests/test_rls_and_rpc.py`).
- **Stage 3+:** FastAPI worker core, Whisper/Open Notebook pipeline, State Triad, Tauri M1 Windows `.exe`, M2 Android `.apk`.

### Known Issues
- `pnpm install` under `pnpm@12.29.0` prints `ERR_PNPM_IGNORED_BUILDS` warning for `esbuild` build scripts (non-blocking; Vite and Vitest execute cleanly with the installed platform binary, and pnpm 12 uses `allowBuilds` rather than `onlyBuiltDependencies`).

## 2026-12-16 — Stage 2: Supabase Schema, `SELECT`-Only RLS, `SECURITY DEFINER` RPG RPCs & Real-Postgres Tests

### Objective
Implement **Stage 2** (Task 1 of the V3 plan): Supabase Postgres schema (`supabase/migrations/001_initial_schema.sql`), authoritative `SECURITY DEFINER` RPG RPCs (`supabase/migrations/002_rpg_rpcs.sql`), and non-superuser RLS/RPC verification tests (`services/worker-api/tests/test_rls_and_rpc.py`).

### Changes Made
- Added `@electric-sql/pglite` (`0.6.3`) and `@electric-sql/pglite-socket` (`0.3.4`) to root `devDependencies` plus `services/worker-api/tests/pglite_bridge.mjs` and `services/worker-api/tests/conftest.py` so `pytest` runs against a real ephemeral PostgreSQL engine on machines without Docker/local Postgres (and uses `TEST_DATABASE_URL` when provided).
- Created `services/worker-api/tests/test_rls_and_rpc.py` covering:
  - `SELECT`-only `authenticated` RLS enforcement and cross-user isolation.
  - `award_attempt_xp` idempotency (`client_mutation_id`) and cooldown guard (`next_review_at > now()`).
  - `'failed'` rating combo reset and 10-minute cooldown re-queue.
  - Quest completion rollup (`+5 HP` heal, quest bonus XP, quadratic level & rank progression).
  - Lazy timezone `sync_daily_streak` (`-20 HP` + streak reset vs `streak_freezes` consumption, same-day idempotency).
  - Question-type `CHECK` constraint allowing `nat`, solve-required `mcq` (enforcing `options_json` JSON array with `>= 2` options), `derivation`, `proof`, plus `diagram_mermaid` column, composite indexes, and `supabase_realtime` publication split (excluding `video_transcripts`).
- Implemented `supabase/migrations/001_initial_schema.sql` and `supabase/migrations/002_rpg_rpcs.sql`.
- Added `antigravity://file/...` click-to-select and double-click-to-open integration across all 9 HTML architecture diagrams (`4 x graph.html`, `3 x callflow.html`, `GRAPH_TREE.html`, and `docs/architecture/system_overview.html`).

### Files Changed
- `supabase/migrations/001_initial_schema.sql` (Created)
- `supabase/migrations/002_rpg_rpcs.sql` (Created)
- `graphify-out/**/graph.html`, `graphify-out/**/callflow.html`, `graphify-out/3_dependencies/GRAPH_TREE.html`, `docs/architecture/system_overview.html` (Updated with `antigravity://file/...` selection + double-click opener)
- `services/worker-api/tests/pglite_bridge.mjs` (Created)
- `services/worker-api/tests/conftest.py` (Created)
- `services/worker-api/tests/test_rls_and_rpc.py` (Created)
- `AGENTS.md`, `context.md`, `features_implemented.md`, `tracker.md` (Updated)
- `package.json`, `pnpm-lock.yaml` (Updated devDependencies for PGlite test harness)

### Implementation Details
- All 8 tables (`user_profiles`, `study_roadmap`, `video_jobs`, `video_transcripts`, `quests`, `questions`, `question_attempts`, `boss_encounters`) revoke `INSERT`/`UPDATE`/`DELETE` from `PUBLIC`/`anon`/`authenticated` and grant `SELECT`-only to `authenticated` with `auth.uid() = user_id` RLS policies.
- `award_attempt_xp` locks `user_profiles` `FOR UPDATE` before checking `client_mutation_id` to serialize concurrent offline replays, mirrors `@gate/rpg-engine` XP/combo/boss-damage math, clamps SM-2 intervals with `GREATEST(1, ...)`, and stores `last_active_date` for lazy `sync_daily_streak()` checks.
- All `SECURITY DEFINER` RPCs pin `SET search_path = public, pg_temp` and restrict `EXECUTE` to `authenticated, service_role`.

- `questions` supports `nat`, solve-required `mcq` (with `options_json` constraint), `derivation`, and `proof`, plus `diagram_mermaid` for GATE-style Mermaid diagrams. Static SVGs are prohibited inline in components and must live in an `assets/` folder exported via `index.ts` (recorded in `context.md`).

### Verification
- `python -m pytest services/worker-api/tests/test_rls_and_rpc.py -v` (Red phase before migrations) -> FAIL (`6 errors`, missing migrations).
- `python -m pytest services/worker-api/tests/test_rls_and_rpc.py -v` (After final `001_initial_schema.sql` MCQ + Mermaid update) -> PASS (`6/6 passed in 4.22s`).
- Node `vm.Script` validation across all 9 HTML diagrams (`17` inline scripts) -> PASS (`0` syntax errors).
- `pnpm test` (`turbo run test`) -> PASS (`@gate/rpg-engine` 5/5, `@gate/ui` 2/2).
- `pnpm typecheck` (`turbo run typecheck`) -> PASS (`3 successful, 3 total`).

### Current State
Stage 2 SQL migrations and real-Postgres RLS/RPC tests are complete and passing. Ready for Stage 2 walkthrough + checkpoint Q&A before starting **Stage 3** (Task 2: FastAPI Worker Core — `pyproject.toml`, `config.py`, `logging_setup.py`, `supabase_jwt.py`, `health.py`, `main.py`).

### Remaining Work
- **Checkpoint:** Complete Stage 2 walkthrough & 2–3 checkpoint questions with the user before unlocking Stage 3.
- **Stage 3 (Next):** Task 2 — FastAPI Worker Core (`services/worker-api/app/` + `tests/test_supabase_jwt.py`).
- **Cloud Push:** Apply `supabase/migrations/001_initial_schema.sql` and `002_rpg_rpcs.sql` to the user's Supabase Cloud project when credentials are ready.

### Known Issues
- `PGLiteSocketServer` multiplexes TCP clients onto a single PGlite backend session, so `conftest.py` provides `set_admin()`/`set_jwt()` to reset `ROLE` between admin seeding and `authenticated` assertions in the same test. Setting `TEST_DATABASE_URL` runs the exact same suite against a multi-session Postgres/Supabase instance.

### Next Agent Instructions
1. If the user answers the Stage 2 checkpoint questions and says **`go Stage 3`** (or confirms moving to Stage 3):
   - Read `context.md`, `features_implemented.md`, this `tracker.md` entry, `docs/stack/stack-docs-fastapi-whisper.md`, `docs/stack/stack-docs-observability-ui.md`, and Task 2 in `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`.
   - Implement Task 2 (`services/worker-api/pyproject.toml`, `app/config.py`, `app/logging_setup.py`, `app/auth/supabase_jwt.py`, `app/routers/health.py`, `app/main.py`, and TDD `tests/test_supabase_jwt.py`).

## 2026-12-17 — Full Codebase Documentation, Onboarding & Post-Review Cleanup

### Objective

Document all existing Stage 1 and Stage 2 source, migration, and test files using the repository documentation pipeline (`/code-quality-docs -> /code-documenter -> /docs-guard` + `/codebase-onboarding` + `/humanizer`), then run the post-feature cleanup and architecture review (`/ponytail-review`, `/karpathy-guidelines`, `/clean-code`, `/fractal-architecture`, and React rules).

### Changes Made

- Added TSDoc/JSDoc contracts, module headers, and plain-English "why" comments across `@gate/rpg-engine`, `@gate/ui`, and `apps/stage1-playground` (matching user selection: JSDoc/TSDoc for TS, Google-style docstrings for Python, SQL comments).
- Added security, locking-order, SQLSTATE error, constraint, and Realtime-split comments to `supabase/migrations/001_initial_schema.sql` and `002_rpg_rpcs.sql`.
- Added module docstrings (Purpose, Processing, Boundaries) and Google-style function/fixture docstrings across `services/worker-api/tests/conftest.py`, `test_rls_and_rpc.py`, and `pglite_bridge.mjs`.
- Created concise root `README.md` onboarding guide covering project scope, verified stack table, directory map, data flow, and runnable commands.
- Post-review refactor: split `packages/rpg-engine/src/forgeMath.ts` (which had grown to 243 lines, over the 120-line utility cap in `AGENTS.md`) into four focused modules (`progression.ts`, `subjectMapper.ts`, `rewardPreview.ts`, `natGrader.ts`) plus a 9-line `forgeMath.ts` compatibility barrel, and precompiled short-alias word-boundary regexes once at module load in `subjectMapper.ts`.
- Replaced hardcoded `"#0b090a"` hex literals in `packages/ui/src/RankBadge.tsx` and `apps/stage1-playground/src/App.tsx` with `FIERY_OCEAN_COLORS.voidBg`.

### Files Changed

- `README.md` (Created)
- `packages/rpg-engine/src/progression.ts`, `subjectMapper.ts`, `rewardPreview.ts`, `natGrader.ts` (Created)
- `packages/rpg-engine/src/types.ts`, `forgeMath.ts`, `index.ts`, `__tests__/forgeMath.test.ts` (Updated)
- `packages/ui/src/tokens.ts`, `tokens.css`, `AttributeChip.tsx`, `RankBadge.tsx`, `XpBar.tsx`, `BossHpBar.tsx`, `index.ts`, `__tests__/setup.ts`, `__tests__/components.test.tsx` (Updated)
- `apps/stage1-playground/index.html`, `src/App.tsx`, `src/main.tsx` (Updated)
- `supabase/migrations/001_initial_schema.sql`, `002_rpg_rpcs.sql` (Updated)
- `services/worker-api/tests/pglite_bridge.mjs`, `conftest.py`, `test_rls_and_rpc.py` (Updated)
- `AGENTS.md`, `context.md`, `features_implemented.md`, `tracker.md` (Updated; added Searchable UI Color Commenting Rule and inline surface comments on all existing UI colors)

### Verification

- `pnpm typecheck` (`turbo run typecheck`) -> PASS (`5 successful, 5 total`).
- `pnpm test` (`turbo run test`) -> PASS (`@gate/rpg-engine` 5/5 passed, `@gate/ui` 2/2 passed).
- `pnpm build` (`turbo run build`) -> PASS (`3 successful, 3 total`; Vite production bundle built `40` modules in `1.16s`).
- `python -m pytest services/worker-api/tests/test_rls_and_rpc.py -v` -> PASS (`6 passed in 3.96s` prior to comment-only UI pass; UI/TS changes do not touch SQL/Python).
- Line-count check on `packages/rpg-engine/src/*.ts` (<= 90 lines), `packages/ui/src/*.tsx` (<= 110 lines), and `apps/stage1-playground/src/App.tsx` (214 lines): all under `AGENTS.md` caps.

### Current State

All existing Stage 1 and Stage 2 code, SQL migrations, and tests are documented, modularized within `AGENTS.md` size caps, annotated with searchable inline UI color comments, and verified passing.

### Remaining Work

- Stage 2 checkpoint Q&A (if pending with user) and **Stage 3+** implementation (`Task 2–8` in `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`).

### Next Agent Instructions

1. Proceed with Stage 2 checkpoint Q&A or **Stage 3** (`Task 2`: FastAPI Worker Core) when requested by the user.
2. Keep utility files <= 120 lines, apply TSDoc / Google-style Python docstrings / `/humanizer`, and add searchable inline UI color comments on every page, navbar, card/box, button, input, and text color per `AGENTS.md`.


## 2026-12-17 — Stage 3: FastAPI Worker Core (Supabase JWKS Auth, `structlog`/Sentry Scrubbing & `/health`)

### Objective

Implement and verify **Stage 3** (`Task 2` in `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`): the `services/worker-api` FastAPI core with stateless Supabase JWKS Bearer JWT verification (`ES256`/`RS256`), `structlog` JSON logging + Sentry 3.x PII/Bearer scrubbing, Tauri CORS, `X-Request-ID` binding, and `/health` readiness probing.

### Changes Made

- Installed `structlog` (`26.1.0`) and `sentry-sdk` (`3.1.0`) in the Python 3.12 environment, and upgraded `fastapi` (`0.115.0` -> `0.168.1`) to resolve a `Router.__init__(..., on_startup=...)` incompatibility with the preinstalled `starlette` (`1.10.0`).
- Created `services/worker-api/pyproject.toml` with `[tool.pytest.ini_options] pythonpath = ["."]` so `app.*` imports resolve cleanly whether running `pytest` from the repo root or `services/worker-api/`.
- Implemented `app/config.py` (`Settings`, `get_settings()`, `jwks_url` property, Tauri CORS origins, Open Notebook/OpenRouter/DeepTutor/Whisper/allowed-dir settings).
- Implemented `app/logging_setup.py` (`scrub_sensitive_data` processor, `scrub_sentry_event` `before_send` hook, `configure_logging()`, and `init_sentry()` using Sentry 3.x `data_collection` instead of deprecated `send_default_pii`).
- Implemented `app/auth/supabase_jwt.py` (`SupabaseUser`, `get_jwks_client(..., cache_keys=True)`, `verify_supabase_token` enforcing `ES256`/`RS256`, `audience="authenticated"`, `exp`, and `sub`, plus FastAPI dependency `get_current_user`).
- Implemented `app/routers/health.py` (`GET /health` reporting `faster_whisper` availability, Open Notebook `:5055` reachability with a 2s timeout, OpenRouter key configuration boolean, and optional M2 DeepTutor probe).
- Implemented `app/main.py` (`create_app()` factory + module-level `app`, Tauri `CORSMiddleware` with `allow_credentials=False`, `X-Request-ID` contextvar middleware, and sanitized 500 error handler).
- Added TDD unit/integration tests in `services/worker-api/tests/test_supabase_jwt.py` using ephemeral EC/RSA keypairs and mocked HTTP/JWKS clients.

### Files Changed

- `services/worker-api/pyproject.toml` (Created)
- `services/worker-api/app/__init__.py`, `app/config.py`, `app/logging_setup.py`, `app/main.py` (Created)
- `services/worker-api/app/auth/__init__.py`, `app/auth/supabase_jwt.py` (Created)
- `services/worker-api/app/routers/__init__.py`, `app/routers/health.py` (Created)
- `services/worker-api/tests/test_supabase_jwt.py` (Created)
- `features_implemented.md`, `tracker.md` (Updated)

### Implementation Details

- All new Python modules under `services/worker-api/app/` obey the `<= 120` line cap from `AGENTS.md` (`config.py` 60, `logging_setup.py` 109, `supabase_jwt.py` 114, `health.py` 59, `main.py` 84).
- `CORSMiddleware` keeps `allow_credentials=False` because Tauri WebViews rely on `Authorization: Bearer <jwt>` headers rather than cookies.
- `PyJWKClient` uses `cache_keys=True` and `@lru_cache(maxsize=4)` so signing keys are reused across requests without fetching Supabase JWKS on every call.

### Verification

- TDD Red phase: `python -m pytest services/worker-api/tests/test_supabase_jwt.py -v` -> FAIL (`ModuleNotFoundError: No module named 'app'`).
- Sentry 3.1.0 smoke check: `init_sentry(Settings(sentry_dsn='https://public@example.ingest.sentry.io/1'))` -> `Sentry init OK` (`True`).
- `python -m pytest services/worker-api/tests/ -v` (after final edit) -> PASS (`11/11 passed in 4.02s`: `6` Stage 2 RLS/RPC tests + `5` Stage 3 JWT/scrubber/app tests).
- `pnpm test` (`turbo run test`) -> PASS (`@gate/rpg-engine` 5/5, `@gate/ui` 2/2).
- `pnpm typecheck` (`turbo run typecheck`) -> PASS (`5 successful, 5 total`).

### Current State

Stage 3 FastAPI worker core is complete and verified passing alongside Stage 1 and Stage 2 suites. Ready for the Stage 3 walkthrough + 2–3 checkpoint questions before starting **Stage 4** (`Task 3` & `Task 4`: hardened Whisper transcriber, Open Notebook + PYQ seeder, Colab transcript ingest, DB-backed runner, and SSE).

### Remaining Work

- **Checkpoint:** Complete Stage 3 walkthrough & checkpoint Q&A with the user before unlocking Stage 4.
- **Stage 4 (Next):** Implement `Task 3` (`app/pipeline/transcriber.py` + `tests/test_transcriber.py`) and `Task 4` (`open_notebook.py`, `pyq_seeder.py`, `question_gen.py`, `runner.py`, `videos.py`, `pyqs.py` + tests) in `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`.

### Known Issues

- None in Stage 3; note that `fastapi>=0.135.0` is required when paired with `starlette>=1.6.0` (recorded in `services/worker-api/pyproject.toml`).

### Next Agent Instructions

1. Once the user clears the Stage 3 checkpoint (and optionally runs `/ponytail-review` / `/clean-code` if requested), start **Stage 4**:
   - Read `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md` (`Task 3` and `Task 4`), `docs/stack/stack-docs-fastapi-whisper.md`, and `docs/stack/stack-docs-open-notebook.md`.
   - Write TDD tests first (`test_transcriber.py`, `test_question_schema.py`, `test_open_notebook_client.py`), then implement the pipeline modules keeping each helper file `<= 120` lines per `AGENTS.md`.


## 2026-12-17 — Stage 3 Post-Review Refactor (`/ponytail-review`, `/karpathy-guidelines`, `/clean-code`, `/fractal-architecture`)

### Objective

Apply all four quality & architecture review lenses to Stage 3 (`services/worker-api/`), eliminate YAGNI/duplication, bring every function under the 24-line Fractal Architecture ceiling, and verify with a before/after metrics table.

### Changes Made

- **`app/config.py`**: Removed 4 unreferenced Stage-4 config fields (`supabase_service_role_key`, `open_notebook_password`, `allowed_lecture_dirs`, `allowed_pyq_dirs`) until Stage 4 needs them (`ponytail-review` / `karpathy-guidelines` YAGNI); added `get_app_settings(request)` to replace duplicated `getattr(request.app.state, ...)` lookups across `supabase_jwt.py` and `health.py`.
- **`app/auth/supabase_jwt.py`**: Removed dead `jwks_url` fallback param on `verify_supabase_token`, split the 49-line function into Stepdown-ordered helpers (`get_current_user` -> `verify_supabase_token` -> `_extract_bearer_token` -> `_decode_claims` -> `_build_user` -> `get_jwks_client` -> `_unauthorized`), cutting max function length from `49` to `13` lines.
- **`app/logging_setup.py`**: Changed `init_sentry` return type to `None` (Clean Code Command-Query Separation), reordered functions top-down per Stepdown Rule, and tightened max column width from `100` to `85`.
- **`app/routers/health.py`**: Switched sequential `_probe_service` awaits to concurrent `asyncio.gather(...)` (2s max probe latency instead of 4s) and injected `get_app_settings` via FastAPI `Depends`.
- **`app/main.py`**: Decomposed the 53-line `create_app` into `_configure_cors`, `_register_request_middleware`, and `_register_exception_handler` (max function `23` lines); fixed a Starlette middleware-order bug caught by the new `500` test where `BaseHTTPMiddleware`'s `finally: clear_contextvars()` ran before `ServerErrorMiddleware` invoked `unhandled_exception_handler`, ensuring `500` responses and error logs both preserve `X-Request-ID`.
- **`tests/test_supabase_jwt.py`**: Split the 43-line multi-concept test into single-concept F.I.R.S.T. tests (`_build_test_app`, health/CORS, JWT guard, Sentry DSN toggle, and sanitized 500 `X-Request-ID`), expanding Stage 3 coverage from `5` to `9` tests (`max_fn`: `43` -> `20` lines).

### Verification

- `python -m pytest services/worker-api/tests/ -v` -> PASS (`15/15 passed in 3.97s`: `6` Stage 2 + `9` Stage 3 tests).
- `pnpm test` (`turbo run test`) -> PASS (`@gate/rpg-engine` 5/5, `@gate/ui` 2/2).
- `pnpm typecheck` (`turbo run typecheck`) -> PASS (`5 successful, 5 total`).

### Current State

Stage 3 is refactored, verified (`15/15` pytest + all TS checks green), and compliant with `<= 24`-line function ceilings and `AGENTS.md` `<= 120`-line module caps. Ready for Stage 3 checkpoint answers and **Stage 4** when unlocked.

### Remaining Work

- Stage 3 checkpoint Q&A with the user, followed by **Stage 4** (`Task 3` & `Task 4` in `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`).

### Next Agent Instructions

1. Proceed to Stage 4 (`transcriber.py`, `open_notebook.py`, `pyq_seeder.py`, `question_gen.py`, `runner.py`, `videos.py`, `pyqs.py`) once the user finishes the Stage 3 checkpoint.
2. Re-introduce `supabase_service_role_key`, `open_notebook_password`, `allowed_lecture_dirs`, and `allowed_pyq_dirs` in `app/config.py` in Stage 4 alongside their consumers.


## 2026-12-17 — Architecture Diagrams Synced to Stage 1–3 Progress

### Objective

Update `docs/architecture/diagrams.md` and `docs/architecture/system_overview.html` to reflect everything implemented and verified through Stage 3 alongside remaining planned Stage 4–7 components.

### Changes Made

- **`docs/architecture/diagrams.md`**: Added a Stage 1–3 Build Progress Mermaid snapshot, updated the Submodule Inventory tables with exact current paths (`packages/rpg-engine/src/*`, `packages/ui/src/*`, `apps/stage1-playground/`, `supabase/migrations/`, `services/worker-api/app/*`) and implementation statuses, and updated Diagrams 1–3 to distinguish built (`✓`, solid borders) from planned (`○`, dashed borders) modules.
- **`docs/architecture/system_overview.html`**: Added a live Stage 1–3 progress pill strip (`Stage 1 ✓ 7/7 Vitest`, `Stage 2 ✓ 6/6 PGlite`, `Stage 3 ✓ 9/9 Pytest`, `Stage 4–7 ○ Planned`), replaced stale blueprint `data-file` paths with verified files on disk (`24` chips total), styled planned chips with dashed borders, and added searchable inline UI color comments per `AGENTS.md`.

### Files Changed

- `docs/architecture/diagrams.md` (Updated)
- `docs/architecture/system_overview.html` (Updated)
- `features_implemented.md`, `tracker.md` (Updated)

### Verification

- Node `vm.Script` + `fs.existsSync` check on `docs/architecture/system_overview.html` -> PASS (`scripts: 1`, `data-file links: 24`, `missing: []`).

### Current State

Docs diagrams match the actual Stage 1–3 repository state and test counts (`7/7` Vitest + `15/15` Pytest).

### Remaining Work

- Stage 3 checkpoint Q&A with the user, then **Stage 4** (`Task 3` & `Task 4`).

### Next Agent Instructions

1. Continue with **Stage 4** (`transcriber.py`, `open_notebook.py`, `pyq_seeder.py`, `question_gen.py`, `runner.py`, `videos.py`, `pyqs.py`) once the user finishes the Stage 3 checkpoint, and update `diagrams.md` / `system_overview.html` again as Stage 4–7 modules land.


## 2026-12-17 — Stage 4: Whisper Pipeline, Open Notebook + PYQ Seeder, Question Gen & DB-Backed Runner

### Objective

Implement and verify **Stage 4** (`Task 3` & `Task 4` in `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`): SSRF/path-hardened `faster-whisper` transcription, `lfnovo/open-notebook` client + GATE CSE 2010–2025 PYQ subject seeder, 25-min chunk + LaTeX JSON question generator, `FOR UPDATE SKIP LOCKED` / Supabase REST job stores, `Semaphore(1)` runner + 15s heartbeats + startup >60s reaper, Colab transcript ingest, 25s-keepalive SSE streaming, and PYQ seeding routes.

### Changes Made

- **`app/config.py` & `pyproject.toml`**: Re-introduced Stage 4 settings (`supabase_service_role_key`, `database_url`, `open_notebook_password`, `allowed_lecture_dirs`, `allowed_pyq_dirs`, `upload_dir`, `whisper_device`, `whisper_compute_type`) and declared `psycopg2-binary`, `pypdf`, `sse-starlette`, and optional `[whisper]` extras.
- **Task 3 (`source_guard.py`, `transcriber.py`)**: Enforced UNC/path-traversal rejection against `allowed_lecture_dirs` and `https://` + YouTube host allowlist + non-private DNS IP checks (`socket.getaddrinfo`); normalized media to 16kHz mono PCM WAV via `ffmpeg` (and `yt-dlp --proto https`), ran Hinglish-prompted `faster-whisper` (`vad_filter=True`, `condition_on_previous_text=False`), and freed model + `torch.cuda.empty_cache()` in `finally`.
- **Task 4 Pipeline (`open_notebook.py`, `pyq_seeder.py`, `question_gen.py`)**: Implemented `OpenNotebookClient` (180s timeout, Bearer auth, 2-step `/api/chat/context` -> `/api/chat/execute`), `pyq_seeder.py` (subject keyword classification + `pypdf` extraction + per-subject notebooks), and `question_gen.py` (25-min segment chunking, `_LATEX_ESCAPE_RE` JSON recovery, solve-required `GeneratedQuestion` enforcing `nat`, `mcq` with `>=2` `options_json`, `derivation`, `proof`, and `diagram_mermaid`).
- **Task 4 Jobs & Routes (`pg_queries.py`, `pg_store.py`, `rest_store.py`, `store.py`, `subject_map.py`, `runner.py`, `worker.py`, `schemas.py`, `videos.py`, `jobs.py`, `pyqs.py`, `main.py`)**: Implemented `PostgresJobStore` (`FOR UPDATE SKIP LOCKED` claiming + >60s reaper), `SupabaseRestJobStore`, `JobRunner` (`asyncio.Semaphore(1)` + 15s heartbeat loop), standalone `python -m app.jobs.worker`, FastAPI lifespan stale-job reaper, and authenticated routes (`/api/v1/videos/ingest`, `/api/v1/videos/upload`, `/api/v1/transcripts/ingest`, `/api/v1/jobs/{id}/stream` via `EventSourceResponse(..., ping=25)`, `DELETE /api/v1/jobs/{id}`, `POST /api/v1/jobs/{id}/regenerate`, `POST /api/v1/pyqs/seed`).
- **TDD Suites**: Added `test_transcriber.py` (4 tests), `test_open_notebook_client.py` (2 tests), `test_question_schema.py` (4 tests), and `test_videos_and_runner.py` (3 tests, including real PGlite Postgres `SKIP LOCKED` + route/SSE tests).

### Files Changed

- `services/worker-api/pyproject.toml`, `app/config.py`, `app/main.py` (Updated)
- `services/worker-api/app/pipeline/{__init__.py,source_guard.py,transcriber.py,open_notebook.py,pyq_seeder.py,question_gen.py}` (Created)
- `services/worker-api/app/jobs/{__init__.py,pg_queries.py,pg_store.py,rest_store.py,store.py,subject_map.py,runner.py,worker.py}` (Created)
- `services/worker-api/app/routers/{schemas.py,videos.py,jobs.py,pyqs.py}` (Created)
- `services/worker-api/tests/{test_transcriber.py,test_open_notebook_client.py,test_question_schema.py,test_videos_and_runner.py}` (Created)
- `context.md`, `features_implemented.md`, `tracker.md` (Updated)

### Verification

- Line-count audit across all 26 Python files in `services/worker-api/app/` -> PASS (all `<= 120` lines; max `120` lines in `question_gen.py`, `118` in `pg_store.py`).
- `python -m pytest services/worker-api/tests/ -v` (after final edit) -> PASS (`28/28` passed in `6.68s`: `6` Stage 2 + `9` Stage 3 + `13` Stage 4 tests).
- `pnpm test` (`turbo run test`) -> PASS (`@gate/rpg-engine` 5/5, `@gate/ui` 2/2).
- `pnpm typecheck` (`turbo run typecheck`) -> PASS (`5 successful, 5 total`).

### Current State

Stage 4 backend transcription, Open Notebook + PYQ seeder, question generation gate, `SKIP LOCKED` job runner, and FastAPI video/job/PYQ endpoints are implemented and verified (`28/28` pytest + `7/7` Vitest green). Ready for Stage 4 walkthrough + checkpoint Q&A (and optional post-feature review) before **Stage 5** (`Task 5`: Tauri 2.0 shell, Supabase PKCE auth, configurable worker URL & Telemetry).

### Remaining Work

- **Checkpoint:** Stage 4 walkthrough + 2–3 conceptual checkpoint questions with the user (and optional `/ponytail-review` / `/clean-code` / `/code-quality-docs`).
- **Docs Diagram Sync (Optional/Next):** Update `docs/architecture/diagrams.md` and `docs/architecture/system_overview.html` if desired to mark Stage 4 chips as built.
- **Stage 5 (`Task 5`):** Bootstrap `apps/desktop-mobile/` (Tauri 2.0 + Supabase PKCE + `tauri-plugin-store` + `@gate/api-client` + `@gate/telemetry`).

### Known Issues

- On 8 GB RAM Windows hosts, launching heavy Node/PowerShell processes concurrently with PGlite WASM can hit transient V8 Zone / CLR virtual memory errors (`Fatal process out of memory: Zone`); running `pytest` standalone passes reliably (`28/28` in `6.68s`).

### Next Agent Instructions

1. Complete Stage 4 checkpoint Q&A (or run requested post-feature review commands).
2. When the user unlocks **Stage 5**, read `context.md`, `features_implemented.md`, this entry, `docs/stack/stack-docs-tauri-supabase.md` (or check `docs/stack/`), and `Task 5` in `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`.


## 2026-12-17 — Stage 3 & Stage 4 Expressive Commenting & Documentation Pass

### Objective

Bring all Stage 3 and Stage 4 `services/worker-api/app/` modules into full compliance with `AGENTS.md` (`/code-quality-docs`, `/code-documenter`, `/docs-guard`, `/humanizer`): plain-English term pairings, inline `# why` comments for non-obvious checks/constants/timeouts, complete method docstrings, zero em/en dashes, and strict `<= 120`-line module caps.

### Changes Made

- **Stage 3 (`config.py`, `logging_setup.py`, `auth/supabase_jwt.py`, `routers/health.py`, `main.py`)**: Added inline `# why` comments explaining `extra="ignore"`, closed-by-default empty allowlists, `_BEARER_PATTERN` `{6,}` length, Sentry 3.x `data_collection`, `ES256`/`RS256` downgrade protection, `PyJWKClient(cache_keys=True)`, concurrent `/health` `asyncio.gather`, `allow_credentials=False`, `request.state.request_id` survival past `BaseHTTPMiddleware`, and lifespan stale-job reaping; paired `CORS`, `JWKS`, `structlog`, `contextvars`, `PII`, `sidecar`, and `ASGI` with brief plain-English descriptions.
- **Stage 4 (`source_guard.py`, `transcriber.py`, `open_notebook.py`, `pyq_seeder.py`, `question_gen.py`, `pg_store.py`, `rest_store.py`, `store.py`, `runner.py`, `videos.py`, `jobs.py`, `pyqs.py`)**: Added `# why` comments for UNC/NTLM hash leak blocking, DNS rebinding checks, `condition_on_previous_text=False`, `--proto https` + `--`, `pcm_s16le`, `180s` OpenRouter read timeout, `_LATEX_ESCAPE_RE` JSON control-char avoidance, `Semaphore(1)` GPU VRAM protection, `15s` vs `60s` heartbeat/reaper window, `ping=25` Cloudflare SSE keepalive, `status=eq.queued` optimistic REST claim, and added missing method docstrings across `rest_store.py`.
- Removed all em/en dashes from `services/worker-api/app/**/*.py` and tightened `pg_store.py`, `question_gen.py`, and `transcriber.py` to stay `<= 120` lines.

### Files Changed

- `services/worker-api/app/config.py`, `logging_setup.py`, `main.py` (Updated)
- `services/worker-api/app/auth/supabase_jwt.py` (Updated)
- `services/worker-api/app/routers/{health.py,videos.py,jobs.py,pyqs.py}` (Updated)
- `services/worker-api/app/pipeline/{source_guard.py,transcriber.py,open_notebook.py,pyq_seeder.py,question_gen.py}` (Updated)
- `services/worker-api/app/jobs/{pg_store.py,rest_store.py,store.py,runner.py}` (Updated)
- `README.md` (Updated via `/codebase-onboarding` + `/docs-guard` for Stage 3 & Stage 4 entry points)
- `tracker.md` (Updated)

### Verification

- `python` line-count & dash audit across all `26` files in `services/worker-api/app/` -> PASS (`max: 120` lines, `over120: []`, `dashes: []`).
- `python -m pytest services/worker-api/tests/ -v` (after final edit) -> PASS (`28/28` passed in `7.58s`).

### Current State

Stage 3 and Stage 4 Python modules are documented with `# why` comments, plain-English term pairings, zero em/en dashes, `<= 120`-line module caps, and `28/28` passing tests. Ready for Stage 4 checkpoint Q&A or Stage 5.

### Remaining Work

- Stage 4 checkpoint Q&A (or optional `/ponytail-review` / `/clean-code` / `/fractal-architecture` cleanup) before starting **Stage 5** (`Task 5`).

### Next Agent Instructions

1. Proceed to **Stage 5** (`apps/desktop-mobile/` Tauri 2.0 shell, Supabase PKCE auth, configurable worker URL & Sentry/PostHog) once the user confirms.




## 2026-12-21 — Docs & Architecture Diagrams Synced to Stage 1–4

### Objective

Complete the Docs & Diagrams sync by updating `docs/architecture/diagrams.md` and `docs/architecture/system_overview.html` (plus `features_implemented.md`) from Stage 3 to match the actual Stage 1–4 codebase.

### Changes Made

- **`docs/architecture/diagrams.md`**: Updated header date (`2026-12-21`) and Build Progress Snapshot (`S4` flipped to `DONE`), moved `pipeline/`, `jobs/`, and `videos`/`jobs`/`pyqs`/`schemas` routers from planned to implemented in the Submodule Inventory, updated the `tests` row (`28/28` Python + `7/7` Vitest = `35/35`), flipped all Stage 4 nodes and edges to solid (`✓`) across Diagrams 1–3, and noted that `graphify-out/` holds the full target-architecture blueprint graphs.
- **`docs/architecture/system_overview.html`**: Updated timestamp and Stage 4 progress pill to `done`, expanded the API/Routes box to a `4x2` grid adding Stage 4 route chips (`videos.py`, `jobs.py`, `pyqs.py`, `schemas.py`), flipped all AI & Workers chips to solid (`✓`) pointing to real Stage 4 modules (`runner.py`, `pg_store.py`, `source_guard.py`, `transcriber.py`, `open_notebook.py`, `pyq_seeder.py`, `question_gen.py`), added the Stage 4 QA chip (`test_videos_and_runner.py`, `13/13 Pass`) with responsive `auto-fit` grid, and updated Side Legend items 3, 4, and 6.
- **`features_implemented.md`**: Updated the Architecture Diagrams row from Stage 1–3 / 24 chips to Stage 1–4 / 32 chips (27 unique files).

### Files Changed

- `docs/architecture/diagrams.md` (Updated)
- `docs/architecture/system_overview.html` (Updated)
- `features_implemented.md` (Updated)
- `tracker.md` (Updated)

### Verification

- `python -m pytest services/worker-api/tests/ --collect-only -q` -> PASS (`28 tests collected in 4.42s`: `6` Stage 2 + `9` Stage 3 + `13` Stage 4, matching `tracker.md` and diagram badges).
- Node validation (`vm.Script` + `fs.existsSync` on `system_overview.html`, Mermaid `classDef`/fence check on `diagrams.md`) -> PASS (`scripts: 1`, `dataFileLinks: 32`, `uniqueFiles: 27`, `missing: []`, `mermaidBlocks: 4`, `badClasses: []`).

### Current State

Docs & Diagrams (`diagrams.md`, `system_overview.html`, `README.md`, `features_implemented.md`, `context.md`) are all synced to the Stage 1–4 codebase. `graphify-out/` remains the full target-architecture blueprint (not regenerated).

### Remaining Work

- Optional Stage 4 review/checkpoint Q&A, missing Task 0 infra (`docker-compose.yml`, `.env.example`, `colab/`, `apps/desktop-mobile/`), and Stage 5+ implementation (`Task 5–8`).

### Next Agent Instructions

1. Complete the Stage 4 checkpoint Q&A or scaffold Task 0 + Stage 5 (`docker-compose.yml`, `.env.example`, `colab/`, `apps/desktop-mobile/` Tauri 2.0 shell).


## 2026-12-21 — Pushed Stages 1–4 to GitHub (`origin/main`)

### Objective

Commit all uncommitted Stage 1–4 work and docs in clean stage-based commits with humanized messages, add the GitHub remote, rename the default branch to `main`, and push.

### Changes Made

- Created four stage-based commits on top of `c47ee89` and `114c848`:
  - `af0823a` `refactor(stage1): split forgeMath helpers and add inline docs`
  - `e754f1d` `feat(stage2): add Supabase schema, RLS policies, and RPG RPCs`
  - `e22ea14` `feat(stage3-4): add FastAPI worker, Whisper pipeline, and job runner`
  - `02bd76c` `docs: sync README, architecture maps, graphify links, and memory files`
- Added remote `origin` (`https://github.com/ritam413/open-gate-xp-grinder.git`), renamed `master` to `main`, and pushed (`git push -u origin main`).
- Left empty `.vscode/settings.json` (`{}`) untracked.

### Verification

- `git push -u origin main` -> PASS (`* [new branch] main -> main`, tracking `origin/main`).

### Current State

Stages 1 through 4, tests, README, `AGENTS.md`, architecture maps, and project memory files are committed and pushed to `origin/main`.

### Remaining Work

- Optional Stage 4 review/checkpoint Q&A.
- Task 0 infra (`docker-compose.yml`, `.env.example`, `colab/gate_whisper_batch.ipynb`) and Stage 5–7 implementation (`apps/desktop-mobile/` Tauri 2.0 shell, PKCE auth, State Triad, Solve Arena).
- M2 Android `.apk` and optional DeepTutor profile.

### Next Agent Instructions

1. Ask the user whether to run the Stage 4 checkpoint Q&A or start Task 0 + Stage 5.
2. Note missing local tools on `PATH` before live desktop/Docker/YouTube runs: `cargo`/`rustc`, `docker`, and `yt-dlp` (`ffmpeg` is installed).


## 2026-12-21 — Tauri 2.0 Shell, GitHub Actions Windows Build & Native Open Notebook Guide

### Objective

Scaffold the Tauri 2.0 desktop/mobile walking skeleton without requiring local Rust, MSVC Build Tools, or Docker on this 7.7 GB RAM / 18.1 GB free Windows machine, and wire GitHub Actions to build Windows `.exe` / `.msi` installers remotely.

### Changes Made

- **`apps/desktop-mobile/`**: Created Vite + React 19 shell (`@gate/desktop-mobile`, port `1420`, `dev:desktop` script in root `package.json`) rendering a Fiery Ocean preview using `@gate/ui` and `@gate/rpg-engine` (searchable inline color comments included).
- **`apps/desktop-mobile/src-tauri/`**: Added `Cargo.toml` (`tauri`, `tauri-build`, `tauri-plugin-store`, `tauri-plugin-opener` v2), `build.rs`, `tauri.conf.json` (`nsis` + `msi` targets), `capabilities/default.json` (`core:default`, `store:default`, `opener:default`), `src/lib.rs`, `src/main.rs`, and generated Fiery Ocean icons (`32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.ico`).
- **`.github/workflows/build-windows.yml`**: Builds the Windows `.exe` and `.msi` on `windows-latest` with Rust caching, `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, and uploads installers as Actions artifacts (`gate-xp-farmer-windows`). Triggers on `workflow_dispatch` and relevant pushes to `main`.
- **`pnpm-workspace.yaml`**: Switched deprecated `onlyBuiltDependencies` to pnpm 12 `allowBuilds: { esbuild: true }` after `pnpm install` hit `ERR_PNPM_IGNORED_BUILDS` (would have broken CI).
- **`.env.example` & `docs/guides/open-notebook-native-windows.md`**: Documented optional Supabase/Sentry/PostHog local defaults and Docker-free native Windows Open Notebook setup (`uv` + `surrealdb` + Node.js, OpenRouter key entered in UI at `:8502`).

### Files Changed

- `apps/desktop-mobile/**` (Created)
- `.github/workflows/build-windows.yml` (Created)
- `.env.example` (Created)
- `docs/guides/open-notebook-native-windows.md` (Created)
- `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` (Updated)
- `context.md`, `features_implemented.md`, `tracker.md` (Updated)

### Verification

- `pnpm install --frozen-lockfile` -> PASS (`Lockfile passes supply-chain policies`, exit `0`).
- `pnpm typecheck` -> PASS (`6 successful, 6 total`).
- `pnpm test` -> PASS (`4 successful, 4 total`: `@gate/rpg-engine` 5/5, `@gate/ui` 2/2).
- `pnpm build` -> PASS (`4 successful, 4 total`; `@gate/desktop-mobile` built `40` modules in `3.91s`).
- Python JSON/PNG/ICO/YAML check -> PASS (`package.json`, `tsconfig.json`, `tauri.conf.json`, `default.json`, `32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.ico`, and `.github/workflows/build-windows.yml` all valid).
- Post-feature review (`/ponytail-review` + CI check) caught a cold-clone CI build bug in `tauri.conf.json`: `beforeBuildCommand` ran `pnpm build` inside `apps/desktop-mobile/`, which skips building `@gate/rpg-engine` and `@gate/ui` `dist/` on a fresh GitHub Actions checkout. Changed it to `pnpm --dir ../.. exec turbo run build --filter=@gate/desktop-mobile` and removed the unused `OPEN_NOTEBOOK_ENCRYPTION_KEY` line from `.env.example`.
- GitHub Actions `Build Windows Tauri Installer #1` (`f0a12de`, `windows-latest`) -> **PASS in `5m 37s`** (user screenshot confirmed green checkmark; artifact `gate-xp-farmer-windows`).

### Current State

The Tauri 2.0 shell, Windows CI workflow, `.env.example`, and native Open Notebook guide are pushed to `origin/main` (`f0a12de`) and **GitHub Actions Build #1 passed in `5m 37s`**. Zero local Rust/MSVC/Docker disk space used.

### Remaining Work

- Add `*.tsbuildinfo` to `.gitignore` and untrack `apps/desktop-mobile/tsconfig.tsbuildinfo` in the next commit.
- **Stage 5 (`Task 5`)**: Implement `@gate/api-client`, `@gate/telemetry` (no-op when keys empty), Supabase PKCE + `tauri-plugin-store`, and `WorkerSettingsModal`.

### Known Issues

- Remember to keep Supabase/Sentry/PostHog optional in Stage 5 code so preview mode keeps working without credentials.

### Next Agent Instructions

1. Proceed to **Stage 5** (`Task 5`: Supabase PKCE auth client, `tauri-plugin-store` storage adapter, configurable worker URL modal, optional Sentry/PostHog) while cleaning up `*.tsbuildinfo` in `.gitignore`.


## 2026-12-21 — Stage 5: `@gate/api-client`, `@gate/telemetry`, PKCE Auth & Worker Settings Modal

### Objective

Implement and verify **Stage 5** (`Task 5` in `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`): persistent Tauri Store adapter, optional Supabase PKCE auth client, `fetch`-SSE + configurable `WorkerClient`, regex-scrubbed optional Sentry/PostHog telemetry, and the `WorkerSettingsModal` inside `apps/desktop-mobile/`, while ignoring `*.tsbuildinfo`.

### Changes Made

- **Git hygiene & workspace config**: Added `*.tsbuildinfo` to `.gitignore`, untracked `apps/desktop-mobile/tsconfig.tsbuildinfo`, and added `core-js: false` to `pnpm-workspace.yaml` `allowBuilds` so `pnpm install --frozen-lockfile` stays clean under pnpm 12.
- **`packages/api-client/` (`@gate/api-client`)**:
  - `src/storage.ts`: `createTauriStoreAdapter` with injected `loadTauriStore` (and `localStorage` / in-memory fallback outside Tauri).
  - `src/supabase.ts`: `createGateSupabaseClient` (`flowType: "pkce"`, `autoRefreshToken: true`, `persistSession: true`, returns `null` when env vars are blank).
  - `src/auth.ts`: `getValidBearerToken` (refreshes 60s before expiry), `startPkceLoopbackSignIn`, `handleAuthCallbackUrl`, `signOutGateUser`.
  - `src/sse.ts`: `parseSseChunk` handling `\r\n`, partial trailing frames, and skipping `: keepalive` comments.
  - `src/workerTypes.ts` & `src/workerClient.ts`: split to stay under `<= 120` lines; `WorkerApiError` (`worker_offline`, `invalid_url`, `http_error`), `normalizeWorkerBaseUrl`, and `WorkerClient` (`/health`, video ingest/upload, Colab transcript ingest, cancel/regenerate, PYQ seed, `fetch`-SSE `streamJob`).
  - `src/__tests__/apiClient.test.ts`: `8/8` Vitest tests passing.
- **`packages/telemetry/` (`@gate/telemetry`)**:
  - `src/scrubber.ts`: strips Bearer tokens, JWTs, API key prefixes (`sk-or-v1-`, `sk-`, `phc_`), query secrets, auth/cookie headers, and `user.email`.
  - `src/telemetry.ts`: no-op-safe `initTelemetry`, `captureEvent`, `captureException`, and `TelemetryErrorBoundary` wrapping `@sentry/react` and `posthog-js`.
  - `src/__tests__/telemetry.test.ts`: `3/3` Vitest tests passing.
- **`apps/desktop-mobile/`**:
  - Added `lucide-react`, `@gate/api-client`, `@gate/telemetry`, and Vitest/RTL test setup (`vitest.config.ts`, `src/__tests__/setup.ts`).
  - Created `src/vite-env.d.ts`, `src/lib/config.ts`, `src/lib/clients.ts`, `src/features/auth/AuthStatusBar.tsx`, `src/features/settings/ProbeStatusBanner.tsx`, `src/features/settings/WorkerSettingsModal.tsx` (split `ProbeStatusBanner` out so modal is `178 <= 180` lines), and `src/features/settings/__tests__/WorkerSettingsModal.test.tsx`.
  - Updated `src/main.tsx` (`initAppTelemetry` + `TelemetryErrorBoundary`) and `src/App.tsx` (PKCE status bar, sign-in/out wiring, Worker Settings modal, searchable inline color comments).

### Files Changed

- `.gitignore`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` (Updated)
- `apps/desktop-mobile/tsconfig.tsbuildinfo` (Untracked)
- `packages/api-client/**` (Created)
- `packages/telemetry/**` (Created)
- `apps/desktop-mobile/package.json`, `vitest.config.ts`, `src/vite-env.d.ts`, `src/main.tsx`, `src/App.tsx`, `src/__tests__/setup.ts`, `src/lib/{config,clients}.ts`, `src/features/auth/AuthStatusBar.tsx`, `src/features/settings/{ProbeStatusBanner,WorkerSettingsModal}.tsx`, `src/features/settings/__tests__/WorkerSettingsModal.test.tsx` (Created/Updated)
- `context.md`, `features_implemented.md`, `tracker.md` (Updated)

### Verification

- TDD Red phase: confirmed `@gate/api-client` and `@gate/telemetry` failed before implementation, and caught missing trailing blank line in `parseSseChunk` test fixture during initial run.
- Line-count & inline-SVG audit: all 17 Stage 5 source files pass `AGENTS.md` caps (`workerTypes.ts` 67, `workerClient.ts` 105, `storage.ts` 120, `auth.ts` 117, `ProbeStatusBanner.tsx` 58, `WorkerSettingsModal.tsx` 178, `App.tsx` 198; `svg=False` everywhere, `lucide-react` icons only).
- `pnpm typecheck` (`turbo run typecheck`) -> PASS (`10/10` tasks across 6 packages).
- `pnpm test` (`turbo run test`) -> PASS (`@gate/rpg-engine` 5/5, `@gate/ui` 2/2, `@gate/api-client` 8/8, `@gate/telemetry` 3/3, `@gate/desktop-mobile` 2/2 = `20/20` passed).
- `pnpm build` (`turbo run build`) -> PASS (`6/6` tasks; `@gate/desktop-mobile` Vite bundle built `1949` modules in `16.51s`).
- Post-split targeted re-verification (`pnpm exec turbo run typecheck test --filter=@gate/api-client --filter=@gate/desktop-mobile`) -> PASS (`8/8` tasks, `@gate/api-client` 8/8 + `@gate/desktop-mobile` 2/2).
- `pnpm install --frozen-lockfile` -> PASS (`333ms`, `Lockfile passes supply-chain policies`).

### Post-Review Clean-Code & Commenting Pass (2026-12-24)

- Refactored `packages/api-client/src/workerClient.ts` to share URL normalization, Bearer JWT attachment, and `worker_offline` error mapping inside a single `openResponse` helper (removing duplication between `request` and `streamJob`), and added JSDoc descriptions to every public method.
- Added plain-English `why` comments across `storage.ts`, `auth.ts`, `sse.ts`, `workerTypes.ts`, `scrubber.ts`, `telemetry.ts`, `config.ts`, `clients.ts`, and `App.tsx`.
- Added searchable UI color comments on icon colors in `AuthStatusBar.tsx` and `WorkerSettingsModal.tsx`, and added visible error handling inside `WorkerSettingsModal`'s `handleSave` while keeping it at `174 <= 180` lines.
- Verified after refactor: `pnpm typecheck` (`10/10`), `pnpm test` (`9/9` tasks, `20/20` Vitest), `pnpm build` (`6/6`), and line-count caps (all helpers `<= 118`, components `<= 174`, `App.tsx` `200 <= 250`).

### Current State

Stage 5 is implemented, modularized under `AGENTS.md` caps, and verified across all 6 workspace packages (`20/20` Vitest tests + `typecheck` + `build` green). Local preview mode continues to run with zero Supabase, Sentry, or PostHog keys.

### Remaining Work

- Stage 5 post-feature review / checkpoint Q&A (if desired by user).
- **Note on Desktop Vite Bundle Size:** `@gate/desktop-mobile` main JS chunk is `935.79 kB` (`290.42 kB` gzipped) because Supabase, Sentry, and PostHog are bundled eagerly; consider lazy-loading Sentry/PostHog in a future polish pass.
- **Note on `pnpm` skill notice:** `pnpm` printed `Packages awaiting approval: posthog-js skills` (non-blocking; do not approve blindly).
- **Stage 6 (`Task 6`)**: State Triad — TanStack Query v5 + persisted offline mutation queue (`scope: { id: 'attempts' }`), Zustand 60fps timer/SFX/confetti store, Redux Toolkit RPG slice reconciled from RPCs, and Realtime hook.
- **Stage 7 (`Task 7`)**: `PaperSolveArena`, `RoadmapPlanner`, `WeeklyBossCard`, `VideoIngestModal`, KaTeX + Mermaid rendering.

### Next Agent Instructions

1. When the user starts **Stage 6** (`Task 6`), read `context.md`, `features_implemented.md`, this entry, `docs/stack/stack-docs-react-state.md`, and `Task 6` in `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`.
2. Reuse `@gate/rpg-engine` instead of duplicating `forgeMath.ts` inside `apps/desktop-mobile/src/store/` (the V3 plan predates the `@gate/rpg-engine` workspace split).
3. Keep all Zustand stores strictly under `src/store/` with narrow selectors, and keep server data in TanStack Query only.


## 2026-12-24 — Stage 5 Committed, Six Stage 6 Packages Installed & Plan/AGENTS Synced

### Objective

Clean-code refactor and comment Stage 5 before committing it cleanly, install all six Stage 6 state packages in `@gate/desktop-mobile`, and sync `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md` and `AGENTS.md` to the current monorepo architecture.

### Changes Made

- **Stage 5 Commit (`5fbcb8e`)**: Committed 35 Stage 5 files (excluding `.vscode/`) after deduplicating `WorkerClient.openResponse`, adding JSDoc and plain-English `why` comments across `@gate/api-client`, `@gate/telemetry`, and `apps/desktop-mobile`, adding searchable UI color comments on icon colors in `AuthStatusBar.tsx` and `WorkerSettingsModal.tsx`, and adding error display to `WorkerSettingsModal`'s `handleSave`.
- **Stage 6 Packages Installed (`apps/desktop-mobile/package.json`)**:
  - `@tanstack/react-query` (`^5.108.9`)
  - `@tanstack/query-async-storage-persister` (`^5.108.9`)
  - `@tanstack/react-query-persist-client` (`^5.108.9`)
  - `zustand` (`^5.1.1`)
  - `@reduxjs/toolkit` (`^2.17.0`)
  - `react-redux` (`^9.3.2`)
- **Architecture Docs Synced**:
  - Updated `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`: replaced Docker Compose/local Windows build assumptions with native Windows Open Notebook + GitHub Actions `windows-latest`, updated `questions` schema (`options_json`, `diagram_mermaid`, solve-required `mcq`), replaced the stale file tree with the actual Turborepo workspace layout (`@gate/rpg-engine`, `@gate/ui`, `@gate/api-client`, `@gate/telemetry`), marked Task 0 complete (minus optional Colab notebook), and updated Task 6 to reuse `@gate/rpg-engine` and `createTauriStoreAdapter("query-cache.json")` with the six installed packages.
  - Updated `AGENTS.md`: added Monorepo & Workspace Package Boundaries, State Triad Rules, Question Types, and Build Environment Constraints.

### Files Changed

- Committed in `5fbcb8e`: Stage 5 files (`packages/api-client/**`, `packages/telemetry/**`, `apps/desktop-mobile/**`, `.gitignore`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `context.md`, `features_implemented.md`, `tracker.md`).
- Uncommitted working tree (post-commit prep for Stage 6): `apps/desktop-mobile/package.json`, `pnpm-lock.yaml`, `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`, `AGENTS.md`, `tracker.md`.

### Verification

- Stage 5 post-refactor checks: `pnpm typecheck` (`10/10`), `pnpm test` (`9/9` tasks, `20/20` Vitest), `pnpm build` (`6/6`), line-count audit (all helpers `<= 118`, components `<= 174`, `App.tsx` `200 <= 250`).
- Stage 6 dependency install: `pnpm --filter @gate/desktop-mobile add ...` -> PASS (`Lockfile passes supply-chain policies`, exit `0`).
- Post-install checks: `pnpm --filter @gate/desktop-mobile typecheck` -> PASS; `pnpm --filter @gate/desktop-mobile test` -> PASS (`2/2`).

### Current State

Stage 5 (`5fbcb8e`) and all post-feature review fixes (below) are verified. All six Stage 6 state packages are installed, and both `AGENTS.md` and `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md` match the current workspace architecture.

### Post-Feature Review Fixes Implemented (2026-12-24)

- **Lazy Telemetry & Zero-Dep ErrorBoundary (`@gate/telemetry`):** Replaced static `@sentry/react` and `posthog-js` imports in `packages/telemetry/src/telemetry.ts` with conditional dynamic `import()` (run concurrently via `Promise.all` only when keys exist) and added a zero-dependency React 19 `TelemetryErrorBoundary` in `packages/telemetry/src/ErrorBoundary.tsx`. Updated `apps/desktop-mobile/src/lib/clients.ts` and `main.tsx` to invoke `void initAppTelemetry()` without blocking render.
  - **Measured Vite bundle impact (`@gate/desktop-mobile`):** main chunk dropped from `935.77 kB` (`290.43 kB` gzip) to `489.10 kB` (`141.20 kB` gzip), eliminating the >500 kB chunk warning; Sentry and PostHog now emit separate async chunks loaded only when keys are configured.
- **Modal Accessibility (`@gate/desktop-mobile`):** Extracted `apps/desktop-mobile/src/hooks/useModalFocus.ts` (`63` lines) handling initial input focus, `Escape` dismissal, `Tab`/`Shift+Tab` focus trapping, and restoring focus to the trigger element on close. Wired `useId()` and `useModalFocus` into `WorkerSettingsModal.tsx` (`176 <= 180` lines).
- **App Cleanups (`apps/desktop-mobile/src/App.tsx`):** Added lazy `useState(() => getActiveWorkerBaseUrl())`, ternary `{authMessage ? ... : null}`, `try/catch` error surfacing in `handleSignOut`, and one-shot `?code=` PKCE callback exchange via `handleAuthCallbackUrl` (stripping query params after exchange; native Tauri loopback/deep-link listener remains pending live Supabase OAuth).
- **Tests Added/Updated:** Updated `telemetry.test.ts` for async lazy initialization (`3/3` pass) and added `3` new Vitest cases in `WorkerSettingsModal.test.tsx` (`5/5` pass) covering invalid `javascript:` scheme rejection, `onSave` failure keeping the modal open with an alert, and `Escape` + focus entry/return.
- **Verification (after all edits):** `pnpm typecheck` (`10/10`), `pnpm test` (`9/9` tasks, `23/23` Vitest: `5` rpg-engine + `2` ui + `8` api-client + `3` telemetry + `5` desktop-mobile), `pnpm build` (`6/6`), and line-count caps (`ErrorBoundary.tsx` `37`, `telemetry.ts` `92`, `useModalFocus.ts` `63`, `WorkerSettingsModal.tsx` `176`, `App.tsx` `217`).
- **Remaining Deferred Note:** Handle `localStorage.setItem` `QuotaExceededError` gracefully when implementing Stage 6's `query-cache.json` persistence adapter (and add native OS loopback listener when connecting live Supabase OAuth).

### Remaining Work

- Optional: push `main` (`5fbcb8e`) to `origin/main` and commit the Stage 6 package install + doc updates (`package.json`, `pnpm-lock.yaml`, `AGENTS.md`, `2026-12-16-gate-xp-farmer.md`, `tracker.md`).
- **Stage 6 (`Task 6`)**: Implement `queryClient.ts`, `src/store/uiStore.ts`, `src/store/rpgSlice.ts` (reusing `@gate/rpg-engine`), `src/store/store.ts`, `src/hooks/useQuests.ts`, `src/hooks/useJobRealtime.ts`, and `src/store/__tests__/rpgSlice.test.ts`.
- Note: `pnpm` flagged `@reduxjs/toolkit skills` and `posthog-js skills` as awaiting approval (non-blocking; do not approve blindly).

### Next Agent Instructions

1. Start **Stage 6** TDD by writing `apps/desktop-mobile/src/store/__tests__/rpgSlice.test.ts` first.
2. Reuse `@gate/rpg-engine` and `createTauriStoreAdapter("query-cache.json", ...)` from `@gate/api-client`.
3. Keep Zustand strictly in `src/store/uiStore.ts` with narrow selectors and keep server data in TanStack Query only.


## 2026-12-24 — Stage 6: State Triad (Persisted TanStack Query, Zustand, Redux Toolkit & Realtime Hook)

### Objective

Implement and verify **Stage 6** (`Task 6` in `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`): persisted TanStack Query v5 offline mutation queue (`query-cache.json`, `scope: { id: "attempts" }`), Zustand ephemeral 60fps UI store, Redux Toolkit RPG presentation slice reusing `@gate/rpg-engine`, Supabase Realtime hook on `video_jobs` with `fetch`-SSE fallback, and root provider wiring in `apps/desktop-mobile/src/main.tsx`.

### Changes Made

- **Client contracts & persisted QueryClient**:
  - `src/lib/types.ts` (`119` lines): row and RPC types matching `001_initial_schema.sql` and `002_rpg_rpcs.sql`.
  - `src/lib/clients.ts` (`90` lines): added `queryCacheStorage` backed by `createTauriStoreAdapter("query-cache.json", { loadTauriStore: loadPluginStore })`.
  - `src/lib/queryClient.ts` (`87` lines): `ATTEMPTS_MUTATION_SCOPE = { id: "attempts" }`, `queryKeys`, `createSafePersisterStorage` (duck-typed `QuotaExceededError` guard handling cross-realm jsdom `DOMException`s), `queryClient` (`offlineFirst` mutations, 24h `gcTime`), and `queryPersister`.
- **Zustand & Redux Toolkit (`src/store/`, zero `forgeMath.ts` duplication)**:
  - `src/store/uiStore.ts` (`88` lines): ephemeral `solveTimer` (`start`/`pause`/`reset`/`tick`), `soundEnabled`, `confettiQueue` (`push`/`shift`/`clear`), and `activeTheme`.
  - `src/store/rpgState.ts` (`81` lines) & `src/store/rpgSlice.ts` (`106` lines): split so each stays `<= 120` lines; deterministic `deriveBadges` + `applyLevelProgress` reusing `calculateLevelAndRank` from `@gate/rpg-engine`; reducers for `reconcileProfile`, `reconcileBoss`, `reconcileAttemptResult`, `reconcileStreakSync`, `setPendingPreview`, `clearPendingPreview`, and `resetRpgState`.
  - `src/store/store.ts` (`23` lines): `createRpgStore()` factory, singleton `store`, and typed `useAppDispatch` / `useAppSelector`.
- **Query & Realtime Hooks (`src/hooks/`)**:
  - `src/hooks/useQuests.ts` (`70` lines): `useUserProfile`, `useActiveBoss`, and `useQuests` (safe no-ops when `supabaseClient` is `null` in preview mode), reconciling Redux on read.
  - `src/hooks/useSubmitAttempt.ts` (`95` lines): serialized `useSubmitAttemptMutation` (`scope: { id: "attempts" }`) with optimistic `@gate/rpg-engine` preview + confetti trigger, rollback on error, Redux reconciliation on success, and cache invalidation on settle.
  - `src/hooks/useJobRealtime.ts` (`119` lines): subscribes only to `public.video_jobs` `postgres_changes` (`UPDATE`), keeps `worker` in a `useRef` so inline literals never cause reconnect loops, assigns `activeChannel` before `.subscribe()` so synchronous `CHANNEL_ERROR` callbacks clean up properly, and falls back to `fetch`-SSE.
- **Root Providers (`src/main.tsx`, `49` lines)**: Wrapped `<App />` in Redux `Provider` + `PersistQueryClientProvider` inside `TelemetryErrorBoundary`.
- **TDD Tests**: Added `src/store/__tests__/rpgSlice.test.ts` (`6` tests) and `src/hooks/__tests__/useJobRealtime.test.ts` (`3` tests).

### Files Changed

- `apps/desktop-mobile/src/lib/types.ts` (Created)
- `apps/desktop-mobile/src/lib/queryClient.ts` (Created)
- `apps/desktop-mobile/src/lib/clients.ts` (Modified)
- `apps/desktop-mobile/src/store/uiStore.ts` (Created)
- `apps/desktop-mobile/src/store/rpgState.ts` (Created)
- `apps/desktop-mobile/src/store/rpgSlice.ts` (Created)
- `apps/desktop-mobile/src/store/store.ts` (Created)
- `apps/desktop-mobile/src/hooks/useQuests.ts` (Created)
- `apps/desktop-mobile/src/hooks/useSubmitAttempt.ts` (Created)
- `apps/desktop-mobile/src/hooks/useJobRealtime.ts` (Created)
- `apps/desktop-mobile/src/main.tsx` (Modified)
- `apps/desktop-mobile/src/store/__tests__/rpgSlice.test.ts` (Created)
- `apps/desktop-mobile/src/hooks/__tests__/useJobRealtime.test.ts` (Created)
- `features_implemented.md`, `tracker.md` (Updated)

### Verification

- TDD Red phase: confirmed both new test suites failed before implementation (`Failed Suites 2`).
- Bugs caught and fixed by TDD during Stage 6:
  1. `isQuotaExceededError` used `instanceof Error`, which returns `false` for jsdom `DOMException`; switched to duck-typed `name`/`code` check.
  2. `useJobRealtime` had `worker` in the `useEffect` dependency array, causing an infinite reconnect/OOM loop when callers passed inline `{ streamJob }` objects; stabilized via `workerRef`.
  3. `useJobRealtime` assigned `activeChannel` after `.subscribe()`, preventing cleanup if `CHANNEL_ERROR` fired synchronously; assigned before `.subscribe()`.
- Line-count & boundary audit -> PASS (all 13 files `<= 119` lines; `apps/desktop-mobile/src/store/forgeMath.ts` does not exist).
- `pnpm typecheck` (`turbo run typecheck`) -> PASS (`10/10` tasks).
- `pnpm test` (`turbo run test`) -> PASS (`9/9` tasks, `32/32` Vitest: `5` rpg-engine + `2` ui + `8` api-client + `3` telemetry + `14` desktop-mobile).
- `pnpm build` (`turbo run build`) -> PASS (`6/6` tasks; `@gate/desktop-mobile` built `2015` modules in `8.14s`).

### Current State

Stage 6 State Triad and Realtime/`fetch`-SSE hook are implemented, modularized under `AGENTS.md` `<= 120`-line caps, and verified across all 6 workspace packages (`32/32` Vitest + `typecheck` + `build` green). Local preview mode stays functional with zero Supabase/Sentry/PostHog keys. Stage 6 changes are uncommitted in the working tree.

### Remaining Work

- Stage 6 post-feature review / checkpoint Q&A (if requested by user) and optional commit.
- Note: `@gate/desktop-mobile` Vite main chunk is now `554.25 kB` (`162.59 kB` gzipped) after adding Redux/TanStack Query/Zustand; consider `manualChunks` in a later polish pass.
- **Stage 7 (`Task 7`)**: Implement `TodayView`, `RoadmapPlanner`, `PaperSolveArena` (KaTeX + Mermaid `diagram_mermaid` + NAT pre-reveal gate + `source_timestamp_sec` jump link + mistake tag), `WeeklyBossCard`, and `VideoIngestModal`.
- Optional Task 0 leftover: `colab/gate_whisper_batch.ipynb`.
- **Milestone 2 (`Task 8`)**: Android NDK `.apk` (`tauri-plugin-auth-session`) + optional `HKUDS/DeepTutor`.

### Next Agent Instructions

1. Proceed to **Stage 7** (`Task 7` in `docs/superpowers/plans/2026-12-16-gate-xp-farmer.md`) once the user clears any Stage 6 review/checkpoint.
2. Start Stage 7 TDD by writing `apps/desktop-mobile/src/features/solve/__tests__/PaperSolveArena.test.tsx`.
3. Consume the Stage 6 hooks (`useQuests`, `useUserProfile`, `useActiveBoss`, `useSubmitAttemptMutation`, `useJobRealtime`) and narrow Zustand selectors (`useUiStore((s) => s.secondsElapsed)`).
4. Add searchable inline UI color comments on every page, navbar, card/box, button, input, and text color per `AGENTS.md`, and keep zero inline `<svg>` blobs.


## 2026-12-24 — Architecture Docs & `graphify-out/` Synced to Stage 6

### Objective

Sync `docs/architecture/diagrams.md`, `docs/architecture/system_overview.html`, and the entire `graphify-out/` suite (`graph.json`, `graph.svg`, `graph.html`, `callflow.html`, `GRAPH_TREE.html`) to match the actual repository through **Stage 6**.

### Changes Made

- **AST Health Check (`arch-atlas` `inspect_repo.py`)**: Audited `96` source files across the monorepo -> **`0` circular dependencies**, `0%` unmapped files (the only flagged high-degree file is the 27-line barrel `packages/api-client/src/index.ts`, degree `15`, expected for a shared workspace barrel).
- **`docs/architecture/diagrams.md`**: Updated header date (`2026-12-24`), Build Progress Snapshot (`S1`–`S6` `DONE`, `S7` `PLANNED`), Submodule Inventory tables (Stages 1–6 exact paths and `32/32` Vitest + `28/28` Pytest = `60/60`), and Diagrams 1–3 (`✓` solid for Stages 1–6, `○` dashed for Stage 7 / `@gate/assets` / optional Colab / M2).
- **`docs/architecture/system_overview.html`**: Updated live stage pills (`✓ Stage 1` through `✓ Stage 6`, `○ Stage 7 / M2`), flipped Stage 5 and Stage 6 chips from planned to solid `✓` pointing to real files (`39` chips, `39` unique paths, `0` missing), and updated Side Legend items 1–6.
- **`graphify-out/` (`graph.json`, `.graphify_labels.json`, `sections.json`, `graph.svg`, `graph.html`, `callflow.html`, `GRAPH_TREE.html`)**:
  - Replaced stale blueprint paths (`apps/tauri-app/...`, `app/services/...`, `app/logging/...`, `app/middleware/...`, `app/monitoring/...`) with actual Stage 1–6 paths (`apps/desktop-mobile/...`, `packages/api-client/src/...`, `packages/telemetry/src/...`, `packages/rpg-engine/src/...`, `packages/ui/src/...`, `services/worker-api/app/{pipeline,jobs,routers,auth}/...`, `supabase/migrations/...`).
  - Regenerated `graph.svg` across root + 3 views via `graphify.export.to_svg`, updated `RAW_NODES`/`RAW_EDGES`/`#stats` in all 4 `graph.html` files (cleared obsolete `AGY_PATH_ALIASES`), regenerated all 3 `callflow.html` files via `graphify.callflow_html.write_callflow_html` with Fiery Ocean CSS overrides + Antigravity double-click openers, and updated `3_dependencies/GRAPH_TREE.html` (`initialJsonData` + fixed dark-mode label contrast from `#343a40`/`#0056b3` to `#fdfffc`/`#41ead4`).
  - Recorded `built_at_commit: 9df26da` across all 4 `graph.json` manifests.

### Files Changed

- `docs/architecture/diagrams.md` (Updated)
- `docs/architecture/system_overview.html` (Updated)
- `graphify-out/{graph.json,graph.svg,graph.html,sections.json,.graphify_labels.json}` (Updated)
- `graphify-out/1_modules/{graph.json,graph.svg,graph.html,callflow.html,sections.json,.graphify_labels.json}` (Updated)
- `graphify-out/2_dataflow/{graph.json,graph.svg,graph.html,callflow.html,sections.json,.graphify_labels.json}` (Updated)
- `graphify-out/3_dependencies/{graph.json,graph.svg,graph.html,callflow.html,GRAPH_TREE.html,sections.json,.graphify_labels.json}` (Updated)
- `features_implemented.md`, `tracker.md` (Updated)

### Verification

- `verify_diagrams.py .` -> PASS (`ok: true`, `scripts_checked: 20`, `missing_files: []`, `errors: []`).
- Graph JSON integrity + cycle check -> PASS:
  - `graphify-out/graph.json` & `1_modules/graph.json`: `26` nodes, `31` edges, `0` bad edges, `0` cycles, `0` missing paths.
  - `graphify-out/2_dataflow/graph.json`: `15` nodes, `16` edges, `0` bad edges, `0` cycles, `0` missing paths.
  - `graphify-out/3_dependencies/graph.json`: `19` nodes, `27` edges, `0` bad edges, `0` cycles, `0` missing paths.
- `diagrams.md` Mermaid check -> PASS (`mermaid_blocks: 4`, `bad_classes: []`).
- `system_overview.html` `data-file` check -> PASS (`chips: 39`, `unique: 39`, `missing_chips: []`).

### Current State

`diagrams.md`, `system_overview.html`, and the full `graphify-out/` suite are 100% synced to Stage 6 with zero broken paths, zero circular dependencies, and verified HTML/JS scripts. Both Stage 6 code and this documentation sync remain uncommitted in the working tree.

### Next Agent Instructions

1. Review/commit Stage 6 + architecture sync when requested, then start **Stage 7** (`PaperSolveArena`, `RoadmapPlanner`, `TodayView`, `WeeklyBossCard`, `VideoIngestModal`).
