# GATE XP Farmer — Architecture, Data Flow & Dependency Diagrams

Generated with **`graphify` (`graphifyy v0.9.130`)** + Mermaid diagrams, updated through **Stage 4 (2026-12-21)**.
Interactive HTML/SVG/Callflow/Tree exports live in [system_overview.html](file:///c:/CCodes_WebDevelopment/hckthon/GATE%20PYQ/docs/architecture/system_overview.html) and `graphify-out/`:
- **Interactive System Map (Live Stage Status):** `docs/architecture/system_overview.html`
- **Diagram 1 (Modules & Connections):** `graphify-out/1_modules/graph.html`, `graphify-out/1_modules/graph.svg`, `graphify-out/1_modules/callflow.html`
- **Diagram 2 (Data Flow):** `graphify-out/2_dataflow/graph.html`, `graphify-out/2_dataflow/graph.svg`
- **Diagram 3 (Dependency DAG):** `graphify-out/3_dependencies/graph.html`, `graphify-out/3_dependencies/graph.svg`, `graphify-out/3_dependencies/GRAPH_TREE.html`

> Note: `graphify-out/` contains the full target-architecture blueprint graphs wired with `antigravity://file/...` links; live stage completion badges live here and in `system_overview.html`.

---

## Build Progress Snapshot (Stages 1–4 Complete, Stages 5–7 Planned)

```mermaid
flowchart LR
    S1["Stage 1: @gate/rpg-engine + @gate/ui + stage1-playground<br/>DONE (7/7 Vitest, 5/5 typecheck, 3/3 build)"]
    S2["Stage 2: Supabase Schema + SELECT RLS + RPG RPCs<br/>DONE (6/6 PGlite Postgres pytest)"]
    S3["Stage 3: FastAPI Core + ES256/RS256 JWKS + Scrubber + /health<br/>DONE (9/9 pytest)"]
    S4["Stage 4: Whisper Transcriber + Open Notebook + PYQs + Runner + SSE<br/>DONE (13/13 pytest, 28/28 Python total)"]
    S5["Stage 5-7: Tauri 2.0 PKCE + State Triad + PaperSolveArena<br/>PLANNED"]

    S1 --> S2 --> S3 --> S4 --> S5

    classDef done fill:#011627,stroke:#43ca00,color:#fdfffc,stroke-width:2.5px;
    classDef planned fill:#011627,stroke:#48aafa,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;
    class S1,S2,S3,S4 done;
    class S5 planned;
```

---

## Submodule Inventory & Responsibilities

### Frontend & Shared Workspace Packages (`Turborepo / pnpm workspaces`)
| Submodule | Status | Path | Functionality |
| :--- | :--- | :--- | :--- |
| **`rpg-engine`** | **Implemented (Stage 1)** | `packages/rpg-engine/src/` | Pure TypeScript Forge math split cleanly into `progression.ts` (`100*L^2` curve & ranks), `subjectMapper.ts` (GATE CSE -> `Mind`/`Craft`/`Discipline`), `rewardPreview.ts` (Boss weak-attribute preview), `natGrader.ts` (tolerance-aware float grading), `types.ts`, and `forgeMath.ts` barrel (`5/5` Vitest). |
| **`ui`** | **Implemented (Stage 1)** | `packages/ui/src/` | Coolors Fiery Ocean tokens (`tokens.ts`, `tokens.css`), `AttributeChip`, `RankBadge`, `XpBar`, and `BossHpBar` (`2/2` Vitest/RTL). KaTeX & Motion springs added in Stage 7. |
| **`stage1-playground`** | **Implemented (Stage 1)** | `apps/stage1-playground/` | Interactive Vite sandbox (`pnpm dev:stage1`) wiring `@gate/rpg-engine` + `@gate/ui` for live XP, combo, Boss strike, and NAT tolerance verification. |
| **`assets` & `fonts`** | Planned (Stage 5/6) | `packages/assets/` | Bundled offline WOFF2 fonts (`Space Grotesk`, `Inter`, `JetBrains Mono`, `KaTeX`), SVG RPG icons (zero inline SVGs in `.tsx`), and Web Audio SFX. |
| **`api-client`** | Planned (Stage 5) | `packages/api-client/` | Typed Supabase PKCE client, `fetch`-SSE stream reader (25s keepalive), and multipart video/transcript upload client. |
| **`telemetry`** | Planned (Stage 5) | `packages/telemetry/` | `@sentry/react` (`normalizeUrlsIntegration` + regex PII scrubber) & `posthog-js` study analytics funnel. |
| **`desktop-mobile` (Tauri + State Triad)** | Planned (Stage 5–7) | `apps/desktop-mobile/` | Tauri 2.0 Rust shell (M1 Windows `.exe`, M2 Android NDK `.apk`), TanStack Query v5 + persisted `tauri-plugin-store` queue, Zustand (60fps timer/SFX), Redux Toolkit (`rpgSlice`), and `PaperSolveArena` / `RoadmapPlanner` / `WeeklyBossCard`. |

### Backend, Worker, DB & Quality (`services/worker-api/` + `supabase/`)
| Submodule | Status | Path | Functionality |
| :--- | :--- | :--- | :--- |
| **`db` (Schema & RPG RPCs)** | **Implemented (Stage 2)** | `supabase/migrations/` | `001_initial_schema.sql` (8 tables, `SELECT`-only `authenticated` RLS, `nat`/`mcq` with `options_json`>=2/`derivation`/`proof` + `diagram_mermaid`, composite indexes, Realtime split excluding `video_transcripts`) & `002_rpg_rpcs.sql` (`ensure_user_profile`, `sync_daily_streak`, `award_attempt_xp`). |
| **`server` & `config`** | **Implemented (Stages 3–4)** | `services/worker-api/app/main.py`, `config.py`, `routers/health.py` | FastAPI `:8000` factory (`create_app`), lifespan stale-job reaper (`>60s`), `Settings` + `get_app_settings` DI (including Stage 4 dir allowlists & Whisper/Open Notebook settings), Tauri `CORSMiddleware` (`allow_credentials=False`), `X-Request-ID` middleware (preserved on 500 errors), and concurrent `asyncio.gather` `/health` probes. |
| **`auth` (JWKS Guard)** | **Implemented (Stage 3)** | `services/worker-api/app/auth/supabase_jwt.py` | Stateless `PyJWKClient(..., cache_keys=True)` verifying `ES256`/`RS256`, `audience="authenticated"`, `exp`, and `sub` (`verify_supabase_token`, `get_current_user`). |
| **`error_logging` & `sentry`** | **Implemented (Stage 3)** | `services/worker-api/app/logging_setup.py` | `structlog` JSON logger with `request_id` contextvars, recursive regex `Bearer` + secret-key scrubber (`scrub_sensitive_data`), and Sentry 3.x `data_collection` + `before_send` PII scrubber (`init_sentry`, `scrub_sentry_event`). |
| **`pipeline` (Transcribe, Open Notebook, PYQs, QGen)** | **Implemented (Stage 4)** | `services/worker-api/app/pipeline/` | `source_guard.py` (UNC/traversal allowlist + HTTPS/YouTube SSRF/DNS checks), `transcriber.py` (`ffmpeg` 16kHz mono WAV + Silero VAD + Hinglish `faster-whisper` + CUDA cleanup), `open_notebook.py` (180s Bearer client, 2-step `/api/chat/context` -> `/api/chat/execute`), `pyq_seeder.py` (subject classification + `pypdf` indexing), `question_gen.py` (25-min chunks, LaTeX JSON escape repair, solve-required `nat`/`mcq` with `options_json`>=2/`derivation`/`proof` + `diagram_mermaid`). |
| **`jobs` (Queue, Runner & Worker CLI)** | **Implemented (Stage 4)** | `services/worker-api/app/jobs/` | `store.py` protocol, `pg_queries.py` + `pg_store.py` (`FOR UPDATE SKIP LOCKED` + `>60s` reaper), `rest_store.py` (Supabase REST `service_role` optimistic claim), `subject_map.py`, `runner.py` (`asyncio.Semaphore(1)` + 15s heartbeat loop), and standalone `worker.py` (`python -m app.jobs.worker`). |
| **`routers` (Ingest, Jobs SSE & PYQs)** | **Implemented (Stage 4)** | `services/worker-api/app/routers/` | `schemas.py`, `videos.py` (`/api/v1/videos/ingest`, `/upload`, `/api/v1/transcripts/ingest`), `jobs.py` (`/api/v1/jobs/{id}/stream` via `EventSourceResponse(..., ping=25)`, `DELETE /api/v1/jobs/{id}`, `POST /api/v1/jobs/{id}/regenerate`), and `pyqs.py` (`POST /api/v1/pyqs/seed`). |
| **`tests` (Stages 2–4)** | **Implemented (Stages 2–4)** | `services/worker-api/tests/` | Real-Postgres PGlite harness (`pglite_bridge.mjs`, `conftest.py`, `test_rls_and_rpc.py`: `6/6`), Stage 3 API/JWT/Sentry specs (`test_supabase_jwt.py`: `9/9`), and Stage 4 pipeline/runner/SSE specs (`test_transcriber.py`: `4`, `test_open_notebook_client.py`: `2`, `test_question_schema.py`: `4`, `test_videos_and_runner.py`: `3` -> `13/13`, `28/28` total). |

---

## Diagram 1: Submodule Functionality & Connections (Solid = Built, Dashed = Planned)

```mermaid
flowchart TB
    subgraph Frontend["Frontend & Turborepo Workspace"]
        direction TB
        RPG["✓ @gate/rpg-engine<br/>(progression, subjectMapper, rewardPreview, natGrader)"]
        UI["✓ @gate/ui<br/>(Fiery Ocean Tokens, AttributeChip, RankBadge, XpBar, BossHpBar)"]
        Playground["✓ apps/stage1-playground<br/>(Vite Interactive Verification Sandbox)"]
        Assets["○ @gate/assets<br/>(Offline WOFF2, KaTeX, SVG, SFX)"]
        Telemetry["○ @gate/telemetry<br/>(@sentry/react + PostHog)"]
        APIClient["○ @gate/api-client<br/>(Supabase PKCE + fetch-SSE + Upload)"]
        StoreTriad["○ State Triad<br/>(TanStack Query + Zustand + Redux Toolkit)"]
        Tauri["○ apps/desktop-mobile<br/>(Tauri 2.0 Windows .exe / M2 Android .apk)"]

        RPG --> Playground
        UI --> Playground
        Assets -.-> UI
        UI -.-> Tauri
        StoreTriad -.-> Tauri
        RPG -.-> StoreTriad
        StoreTriad -.-> APIClient
        Telemetry -.-> Tauri
    end

    subgraph Cloud["Supabase Postgres & Auth (Stage 2 Schema + RPCs Built)"]
        DB["✓ supabase/migrations<br/>(8 Tables, SELECT-only RLS, 3 SECURITY DEFINER RPCs, Realtime Split)"]
    end

    subgraph PC["FastAPI Worker Service (Stages 3–4 Built)"]
        Server["✓ app/main.py<br/>(create_app, Lifespan Reaper, Tauri CORS, X-Request-ID, 500 Handler)"]
        Cfg["✓ app/config.py<br/>(Settings, get_app_settings, Allowlists)"]
        Auth["✓ app/auth/supabase_jwt.py<br/>(PyJWKClient ES256/RS256 JWKS Guard)"]
        ErrLog["✓ app/logging_setup.py<br/>(structlog JSON + Sentry 3.x + Bearer Scrubber)"]
        Health["✓ app/routers/health.py<br/>(Concurrent /health Probes)"]
        Routes4["✓ app/routers/{videos,jobs,pyqs,schemas}.py<br/>(Ingest, Upload, Colab JSON, SSE ping=25, PYQ Seed)"]
        BG["✓ app/jobs/{runner,worker,pg_store,rest_store}.py<br/>(SKIP LOCKED + Semaphore(1) + 15s Heartbeat)"]
        SvcGuard["✓ app/pipeline/source_guard.py<br/>(UNC/Path Allowlist + SSRF/DNS Guard)"]
        SvcTrans["✓ app/pipeline/transcriber.py<br/>(ffmpeg 16kHz + faster-whisper HI/EN + CUDA Cleanup)"]
        SvcNB["✓ app/pipeline/{open_notebook,pyq_seeder}.py<br/>(:5055 OpenRouter Client + GATE PYQ Indexer)"]
        SvcQGen["✓ app/pipeline/question_gen.py<br/>(25-min Chunks + LaTeX Repair + Non-MCQ Gate)"]

        Server --> Auth & Health & ErrLog & Routes4
        Server & Auth & Health & ErrLog & Routes4 --> Cfg
        Routes4 --> Auth & BG
        BG --> DB
        BG --> SvcGuard & SvcTrans & SvcNB & SvcQGen
        SvcGuard --> SvcTrans
        SvcTrans --> SvcQGen
        SvcNB --> SvcQGen
    end

    subgraph QA["Automated Verification (35/35 Green per tracker.md)"]
        Tests["✓ Vitest (7/7) + Pytest PGlite/API/Pipeline (28/28)"]
    end

    APIClient -.-> DB & Server
    Auth -->|"JWKS Verify"| DB
    Tests -.-> RPG & UI & DB & Server & BG & SvcTrans & SvcNB & SvcQGen

    classDef ui fill:#011627,stroke:#41ead4,color:#fdfffc,stroke-width:2.5px;
    classDef uiPlan fill:#011627,stroke:#41ead4,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;
    classDef state fill:#011627,stroke:#ff9f1c,color:#fdfffc,stroke-width:2.5px;
    classDef statePlan fill:#011627,stroke:#ff9f1c,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;
    classDef api fill:#011627,stroke:#067ddf,color:#fdfffc,stroke-width:2.5px;
    classDef apiPlan fill:#011627,stroke:#067ddf,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;
    classDef worker fill:#011627,stroke:#f71735,color:#fdfffc,stroke-width:2.5px;
    classDef db fill:#011627,stroke:#43ca00,color:#fdfffc,stroke-width:2.5px;
    classDef obs fill:#011627,stroke:#de052f,color:#fdfffc,stroke-width:2.5px;
    classDef obsPlan fill:#011627,stroke:#de052f,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;

    class UI,Playground ui;
    class Assets,Tauri uiPlan;
    class RPG state;
    class StoreTriad statePlan;
    class Server,Cfg,Auth,Health,Routes4 api;
    class APIClient apiPlan;
    class BG,SvcGuard,SvcTrans,SvcNB,SvcQGen worker;
    class DB db;
    class ErrLog,Tests obs;
    class Telemetry obsPlan;
```

---

## Diagram 2: End-to-End Data Flow (Stages 1–4 Built vs. Stage 5–7 Planned)

```mermaid
flowchart LR
    U["○ Student (Windows / M2 Android)"] -.->|"1. PKCE Login"| Auth["✓ Supabase Auth + JWKS Guard"]
    Auth -.->|"2. Plan Day T+1"| RM["○ Roadmap Planner"]
    RM -.->|"3. Ingest / Colab JSON"| API["✓ FastAPI API (:8000 /videos, /jobs, /pyqs)"]
    API -->|"4. Enqueue"| Queue["✓ Supabase video_jobs (RLS)"]
    Queue -->|"5. SKIP LOCKED Claim"| Worker["✓ Stage 4 Worker Runner (Semaphore 1)"]
    PYQ["✓ PYQ Seeder (pypdf + subject map)"] -->|"6. Subject Context"| NB["✓ Open Notebook Client (:5055 -> OpenRouter)"]
    Worker -->|"Transcript Chunks (25 min)"| NB
    NB -->|"7. Raw JSON"| Gate["✓ LaTeX Repair + Solve-Required Gate"]
    Gate -->|"8. Persist"| DB["✓ Supabase quests + questions + video_transcripts"]
    DB -.->|"9. Realtime Push / SSE ping=25"| TQ["○ TanStack Query Cache"]
    TQ -.->|"10. Render"| Arena["○ PaperSolveArena + ✓ @gate/ui + ✓ @gate/rpg-engine"]
    Arena -.->|"11. Offline-Safe UUID"| RPC["✓ Postgres RPC award_attempt_xp()"]
    RPC -.->|"12. Reconcile XP, Boss HP, FSRS"| Redux["○ Redux RPG Sync + ✓ structlog/Sentry Scrubbing"]

    classDef uiPlan fill:#011627,stroke:#41ead4,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;
    classDef statePlan fill:#011627,stroke:#ff9f1c,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;
    classDef api fill:#011627,stroke:#067ddf,color:#fdfffc,stroke-width:2.5px;
    classDef worker fill:#011627,stroke:#f71735,color:#fdfffc,stroke-width:2.5px;
    classDef db fill:#011627,stroke:#43ca00,color:#fdfffc,stroke-width:2.5px;
    classDef obsPlan fill:#011627,stroke:#de052f,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;

    class U,RM,Arena uiPlan;
    class TQ statePlan;
    class API api;
    class Worker,PYQ,NB,Gate worker;
    class Auth,Queue,DB,RPC db;
    class Redux obsPlan;
```

---

## Diagram 3: Strict Unidirectional Dependency DAG (Zero Cycles)

```mermaid
flowchart TD
    subgraph FE["Frontend Workspace DAG"]
        Playground["✓ apps/stage1-playground"] --> UI["✓ @gate/ui"]
        Playground --> RPG["✓ @gate/rpg-engine"]
        Tauri["○ apps/desktop-mobile"] -.-> Pages["○ pages / features"]
        Pages -.-> UI
        Pages -.-> Store["○ State Triad (TQ + Zustand + Redux)"]
        Store -.-> RPG
        Store -.-> API["○ @gate/api-client"]
        UI -.-> Assets["○ @gate/assets"]
        API -.-> Telemetry["○ @gate/telemetry"]
    end

    subgraph BE["Backend & Worker DAG"]
        Main["✓ app/main.py"] --> Health["✓ app/routers/health.py"]
        Main --> Routers["✓ app/routers/{videos,jobs,pyqs,schemas}.py"]
        Main --> Log["✓ app/logging_setup.py"]
        Main --> Cfg["✓ app/config.py"]
        Auth["✓ app/auth/supabase_jwt.py"] --> Cfg
        Health --> Cfg
        Log --> Cfg
        Routers --> Auth
        Routers --> Jobs["✓ app/jobs/{runner,worker,pg_store,rest_store,store,pg_queries,subject_map}.py"]
        Jobs --> Svc["✓ app/pipeline/{source_guard,transcriber,open_notebook,pyq_seeder,question_gen}.py"]
        Jobs --> Cfg
        Svc --> Log
        Svc --> Cfg
    end

    classDef ui fill:#011627,stroke:#41ead4,color:#fdfffc,stroke-width:2.5px;
    classDef uiPlan fill:#011627,stroke:#41ead4,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;
    classDef state fill:#011627,stroke:#ff9f1c,color:#fdfffc,stroke-width:2.5px;
    classDef statePlan fill:#011627,stroke:#ff9f1c,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;
    classDef api fill:#011627,stroke:#067ddf,color:#fdfffc,stroke-width:2.5px;
    classDef apiPlan fill:#011627,stroke:#067ddf,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;
    classDef worker fill:#011627,stroke:#f71735,color:#fdfffc,stroke-width:2.5px;
    classDef obs fill:#011627,stroke:#de052f,color:#fdfffc,stroke-width:2.5px;
    classDef obsPlan fill:#011627,stroke:#de052f,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;

    class Playground,UI ui;
    class Tauri,Pages,Assets uiPlan;
    class RPG state;
    class Store statePlan;
    class Main,Health,Auth,Cfg,Routers api;
    class API apiPlan;
    class Jobs,Svc worker;
    class Log obs;
    class Telemetry obsPlan;
```
