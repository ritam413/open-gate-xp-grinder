# GATE XP Farmer — Architecture, Data Flow & Dependency Diagrams

Generated with **`graphify` (`graphifyy v0.9.130`)** + Mermaid diagrams, updated through **Stage 6 (2026-12-24)**.
Interactive HTML/SVG/Callflow/Tree exports live in [system_overview.html](file:///c:/CCodes_WebDevelopment/hckthon/GATE%20PYQ/docs/architecture/system_overview.html) and `graphify-out/`:
- **Interactive System Map (Live Stage Status):** `docs/architecture/system_overview.html`
- **Diagram 1 (Modules & Connections):** `graphify-out/1_modules/graph.html`, `graphify-out/1_modules/graph.svg`, `graphify-out/1_modules/callflow.html`
- **Diagram 2 (Data Flow):** `graphify-out/2_dataflow/graph.html`, `graphify-out/2_dataflow/graph.svg`, `graphify-out/2_dataflow/callflow.html`
- **Diagram 3 (Dependency DAG):** `graphify-out/3_dependencies/graph.html`, `graphify-out/3_dependencies/graph.svg`, `graphify-out/3_dependencies/GRAPH_TREE.html`

> All three `graphify-out/` views, SVGs, callflows, and `GRAPH_TREE.html` are synced to the actual Stage 1–6 repository paths (`apps/desktop-mobile/`, `packages/api-client/src/`, `packages/telemetry/src/`, `services/worker-api/app/`) with `antigravity://file/...` click-to-select & double-click-to-open links.

---

## Build Progress Snapshot (Stages 1–6 Complete, Stage 7 Planned)

```mermaid
flowchart LR
    S1["Stage 1: @gate/rpg-engine + @gate/ui + stage1-playground<br/>DONE (7/7 Vitest)"]
    S2["Stage 2: Supabase Schema + SELECT RLS + RPG RPCs<br/>DONE (6/6 PGlite Postgres pytest)"]
    S3["Stage 3: FastAPI Core + ES256/RS256 JWKS + Scrubber + /health<br/>DONE (9/9 pytest)"]
    S4["Stage 4: Whisper + Open Notebook + PYQs + Runner + SSE<br/>DONE (13/13 pytest, 28/28 Python total)"]
    S5["Stage 5: @gate/api-client + @gate/telemetry + Tauri 2 Shell + Settings<br/>DONE (16/16 Vitest, CI Win .exe PASS)"]
    S6["Stage 6: State Triad + Persisted Queue + Realtime/SSE Hook<br/>DONE (9/9 new Vitest, 32/32 Vitest total)"]
    S7["Stage 7 / M2: PaperSolveArena + RoadmapPlanner + Android APK<br/>PLANNED"]

    S1 --> S2 --> S3 --> S4 --> S5 --> S6 --> S7

    classDef done fill:#011627,stroke:#43ca00,color:#fdfffc,stroke-width:2.5px;
    classDef planned fill:#011627,stroke:#48aafa,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;
    class S1,S2,S3,S4,S5,S6 done;
    class S7 planned;
```

---

## Submodule Inventory & Responsibilities

### Frontend & Shared Workspace Packages (`Turborepo / pnpm 12 workspaces`)
| Submodule | Status | Path | Functionality |
| :--- | :--- | :--- | :--- |
| **`rpg-engine`** | **Implemented (Stage 1)** | `packages/rpg-engine/src/` | Pure TypeScript Forge math split into `progression.ts` (`100*L^2` curve & ranks), `subjectMapper.ts` (GATE CSE -> `Mind`/`Craft`/`Discipline`), `rewardPreview.ts` (Boss weak-attribute preview), `natGrader.ts` (tolerance-aware float grading), `types.ts`, and `forgeMath.ts` barrel (`5/5` Vitest). |
| **`ui`** | **Implemented (Stage 1)** | `packages/ui/src/` | Coolors Fiery Ocean tokens (`tokens.ts`, `tokens.css`), `AttributeChip`, `RankBadge`, `XpBar`, and `BossHpBar` (`2/2` Vitest/RTL). KaTeX & Mermaid diagrams added in Stage 7. |
| **`stage1-playground`** | **Implemented (Stage 1)** | `apps/stage1-playground/` | Interactive Vite sandbox (`pnpm dev:stage1`) wiring `@gate/rpg-engine` + `@gate/ui` for live XP, combo, Boss strike, and NAT tolerance verification. |
| **`api-client`** | **Implemented (Stage 5)** | `packages/api-client/src/` | `storage.ts` (`createTauriStoreAdapter` with `localStorage`/memory fallback), `supabase.ts` (optional PKCE client), `auth.ts` (`getValidBearerToken` 60s buffer, loopback PKCE helpers), `sse.ts` (`parseSseChunk` skipping `: keepalive`), `workerTypes.ts`, and `workerClient.ts` (shared `openResponse` helper, multipart upload, `fetch`-SSE, `worker_offline` error typing) (`8/8` Vitest). |
| **`telemetry`** | **Implemented (Stage 5)** | `packages/telemetry/src/` | `scrubber.ts` (regex Bearer/JWT/API-key/email scrubber), `telemetry.ts` (lazy dynamic-import `@sentry/react` & `posthog-js`, safe no-op when keys are blank), and zero-dependency `ErrorBoundary.tsx` (`3/3` Vitest). |
| **`desktop-mobile` (Tauri 2.0 Shell + Auth/Settings)** | **Implemented (Stage 5)** | `apps/desktop-mobile/` | Tauri 2.0 Rust shell (`src-tauri/`, Windows `.exe`/`.msi` built via `.github/workflows/build-windows.yml`, Build #1 PASS in `5m 37s`), `src/lib/{config,clients}.ts`, `src/features/auth/AuthStatusBar.tsx`, `src/features/settings/{ProbeStatusBanner,WorkerSettingsModal}.tsx`, and `src/hooks/useModalFocus.ts` (`5/5` Vitest). |
| **`desktop-mobile` (State Triad & Realtime Hook)** | **Implemented (Stage 6)** | `apps/desktop-mobile/src/{lib,store,hooks}/` | `lib/types.ts`, `lib/queryClient.ts` (TanStack Query v5 persisted to `query-cache.json` via `createTauriStoreAdapter` + duck-typed `QuotaExceededError` guard + `scope: { id: "attempts" }`), `store/uiStore.ts` (Zustand 60fps solve timer, SFX, confetti queue, theme), `store/{rpgState,rpgSlice,store}.ts` (Redux Toolkit deterministic RPG reconciliation reusing `@gate/rpg-engine`), `hooks/{useQuests,useSubmitAttempt,useJobRealtime}.ts` (`video_jobs` Realtime with ref-stabilized `fetch`-SSE fallback), and root providers in `main.tsx` (`9/9` new Vitest; `14/14` desktop total). |
| **`assets` & `fonts`** | Planned (Stage 7) | `packages/assets/` | Bundled offline WOFF2 fonts (`Space Grotesk`, `Inter`, `JetBrains Mono`, `KaTeX`), SVG icons (zero inline SVGs in `.tsx`), and Web Audio SFX. |
| **`desktop-mobile` (Stage 7 Views & M2)** | Planned (Stage 7 / M2) | `apps/desktop-mobile/src/features/` | `TodayView`, `RoadmapPlanner`, `PaperSolveArena` (KaTeX + Mermaid + NAT gate + timestamp jump), `WeeklyBossCard`, `VideoIngestModal`, optional `colab/gate_whisper_batch.ipynb`, and M2 Android NDK `.apk` / DeepTutor. |

### Backend, Worker, DB & Quality (`services/worker-api/` + `supabase/`)
| Submodule | Status | Path | Functionality |
| :--- | :--- | :--- | :--- |
| **`db` (Schema & RPG RPCs)** | **Implemented (Stage 2)** | `supabase/migrations/` | `001_initial_schema.sql` (8 tables, `SELECT`-only `authenticated` RLS, `nat`/`mcq` with `options_json`>=2/`derivation`/`proof` + `diagram_mermaid`, composite indexes, Realtime split excluding `video_transcripts`) & `002_rpg_rpcs.sql` (`ensure_user_profile`, `sync_daily_streak`, `award_attempt_xp`). |
| **`server` & `config`** | **Implemented (Stages 3–4)** | `services/worker-api/app/main.py`, `config.py`, `routers/health.py` | FastAPI `:8000` factory (`create_app`), lifespan stale-job reaper (`>60s`), `Settings` + `get_app_settings` DI, Tauri `CORSMiddleware` (`allow_credentials=False`), `X-Request-ID` middleware (preserved on 500 errors), and concurrent `asyncio.gather` `/health` probes. |
| **`auth` (JWKS Guard)** | **Implemented (Stage 3)** | `services/worker-api/app/auth/supabase_jwt.py` | Stateless `PyJWKClient(..., cache_keys=True)` verifying `ES256`/`RS256`, `audience="authenticated"`, `exp`, and `sub` (`verify_supabase_token`, `get_current_user`). |
| **`error_logging` & `sentry`** | **Implemented (Stage 3)** | `services/worker-api/app/logging_setup.py` | `structlog` JSON logger with `request_id` contextvars, recursive regex `Bearer` + secret-key scrubber (`scrub_sensitive_data`), and Sentry 3.x `data_collection` + `before_send` PII scrubber. |
| **`pipeline` (Transcribe, Open Notebook, PYQs, QGen)** | **Implemented (Stage 4)** | `services/worker-api/app/pipeline/` | `source_guard.py`, `transcriber.py` (`ffmpeg` 16kHz mono WAV + Silero VAD + Hinglish `faster-whisper` + CUDA cleanup), `open_notebook.py` (180s Bearer client, native Windows `:5055` OpenRouter), `pyq_seeder.py`, and `question_gen.py` (25-min chunks, LaTeX JSON escape repair, solve-required gate + `diagram_mermaid`). |
| **`jobs` (Queue, Runner & Worker CLI)** | **Implemented (Stage 4)** | `services/worker-api/app/jobs/` | `store.py`, `pg_queries.py`, `pg_store.py` (`FOR UPDATE SKIP LOCKED` + `>60s` reaper), `rest_store.py`, `subject_map.py`, `runner.py` (`asyncio.Semaphore(1)` + 15s heartbeat), and `worker.py`. |
| **`routers` (Ingest, Jobs SSE & PYQs)** | **Implemented (Stage 4)** | `services/worker-api/app/routers/` | `schemas.py`, `videos.py` (`/ingest`, `/upload`, `/transcripts/ingest`), `jobs.py` (`/stream` SSE `ping=25`, `DELETE`, `/regenerate`), and `pyqs.py` (`/seed`). |
| **`tests` (Stages 1–6)** | **Implemented (Stages 1–6)** | `services/worker-api/tests/` + Vitest | `28/28` Pytest (PGlite `6/6`, Stage 3 API/JWT/Sentry `9/9`, Stage 4 pipeline/runner/SSE `13/13`) + `32/32` Vitest (`rpg-engine` `5`, `ui` `2`, `api-client` `8`, `telemetry` `3`, `desktop-mobile` `14`) = **`60/60` automated tests passing**. |

---

## Diagram 1: Submodule Functionality & Connections (Solid = Built, Dashed = Planned)

```mermaid
flowchart TB
    subgraph Frontend["Frontend & Turborepo Workspace (Stages 1, 5, 6 Built)"]
        direction TB
        RPG["✓ @gate/rpg-engine<br/>(progression, subjectMapper, rewardPreview, natGrader)"]
        UI["✓ @gate/ui<br/>(Fiery Ocean Tokens, AttributeChip, RankBadge, XpBar, BossHpBar)"]
        Playground["✓ apps/stage1-playground<br/>(Vite Interactive Verification Sandbox)"]
        APIClient["✓ @gate/api-client<br/>(Tauri Store Adapter, PKCE Auth, fetch-SSE, WorkerClient)"]
        Telemetry["✓ @gate/telemetry<br/>(Regex Scrubber, Lazy Sentry/PostHog, ErrorBoundary)"]
        StoreTriad["✓ State Triad<br/>(queryClient.ts + uiStore.ts + rpgSlice.ts + useQuests/useJobRealtime)"]
        Tauri["✓ apps/desktop-mobile<br/>(Tauri 2 Shell, AuthStatusBar, WorkerSettingsModal, Win CI Build)"]
        Assets["○ @gate/assets<br/>(Offline WOFF2, KaTeX, SVG, SFX)"]
        Stage7["○ Stage 7 Views<br/>(TodayView, RoadmapPlanner, PaperSolveArena, BossCard)"]

        RPG --> Playground
        UI --> Playground
        UI --> Tauri
        StoreTriad --> Tauri
        RPG --> StoreTriad
        StoreTriad --> APIClient
        Telemetry --> Tauri
        Assets -.-> UI
        Stage7 -.-> Tauri
        StoreTriad -.-> Stage7
    end

    subgraph Cloud["Supabase Postgres & Auth (Stage 2 Schema + RPCs Built)"]
        DB["✓ supabase/migrations<br/>(8 Tables, SELECT-only RLS, 3 SECURITY DEFINER RPCs, Realtime Split)"]
    end

    subgraph PC["FastAPI Worker Service (Stages 3–4 Built)"]
        Server["✓ app/main.py<br/>(create_app, Lifespan Reaper, Tauri CORS, X-Request-ID, 500 Handler)"]
        Cfg["✓ app/config.py<br/>(Settings, get_app_settings, Allowlists)"]
        Auth["✓ app/auth/supabase_jwt.py<br/>(PyJWKClient ES256/RS256 JWKS Guard)"]
        ErrLog["✓ app/logging_setup.py<br/>(structlog JSON + Sentry 3.x + Bearer Scrubber)"]
        Health["✓ app/routers/health.py<br/>(Concurrent /health Sidecar Probes)"]
        Routes4["✓ app/routers/{videos,jobs,pyqs,schemas}.py<br/>(Ingest, Upload, Colab JSON, SSE ping=25, PYQ Seed)"]
        BG["✓ app/jobs/{runner,worker,pg_store,rest_store}.py<br/>(SKIP LOCKED + Semaphore(1) + 15s Heartbeat)"]
        SvcGuard["✓ app/pipeline/source_guard.py<br/>(UNC/Path Allowlist + SSRF/DNS Guard)"]
        SvcTrans["✓ app/pipeline/transcriber.py<br/>(ffmpeg 16kHz + faster-whisper HI/EN + CUDA Cleanup)"]
        SvcNB["✓ app/pipeline/{open_notebook,pyq_seeder}.py<br/>(:5055 Native Windows OpenRouter + GATE PYQ Indexer)"]
        SvcQGen["✓ app/pipeline/question_gen.py<br/>(25-min Chunks + LaTeX Repair + Non-MCQ Gate + Mermaid)"]

        Server --> Auth & Health & ErrLog & Routes4
        Server & Auth & Health & ErrLog & Routes4 --> Cfg
        Routes4 --> Auth & BG
        BG --> DB
        BG --> SvcGuard & SvcTrans & SvcNB & SvcQGen
        SvcGuard --> SvcTrans
        SvcTrans --> SvcQGen
        SvcNB --> SvcQGen
    end

    subgraph QA["Automated Verification (60/60 Passing)"]
        Tests["✓ Vitest (32/32) + Pytest PGlite/API/Pipeline (28/28)"]
    end

    APIClient --> DB & Server
    Auth -->|"JWKS Verify"| DB
    Tests -.-> RPG & UI & APIClient & Telemetry & StoreTriad & DB & Server & BG & SvcTrans & SvcNB & SvcQGen

    classDef ui fill:#011627,stroke:#41ead4,color:#fdfffc,stroke-width:2.5px;
    classDef uiPlan fill:#011627,stroke:#41ead4,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;
    classDef state fill:#011627,stroke:#ff9f1c,color:#fdfffc,stroke-width:2.5px;
    classDef api fill:#011627,stroke:#067ddf,color:#fdfffc,stroke-width:2.5px;
    classDef worker fill:#011627,stroke:#f71735,color:#fdfffc,stroke-width:2.5px;
    classDef db fill:#011627,stroke:#43ca00,color:#fdfffc,stroke-width:2.5px;
    classDef obs fill:#011627,stroke:#de052f,color:#fdfffc,stroke-width:2.5px;

    class UI,Playground,Tauri ui;
    class Assets,Stage7 uiPlan;
    class RPG,StoreTriad state;
    class Server,Cfg,Auth,Health,Routes4,APIClient api;
    class BG,SvcGuard,SvcTrans,SvcNB,SvcQGen worker;
    class DB db;
    class ErrLog,Telemetry,Tests obs;
```

---

## Diagram 2: End-to-End Data Flow (Stages 1–6 Built vs. Stage 7 Planned)

```mermaid
flowchart LR
    U["✓ Student Shell (Windows .exe CI / ○ M2 Android)"] -->|"1. PKCE Login"| Auth["✓ @gate/api-client PKCE + JWKS Guard"]
    Auth -.->|"2. Plan Day T+1"| RM["○ Roadmap Planner (Stage 7)"]
    RM -.->|"3. Ingest / Colab JSON"| API["✓ FastAPI API (:8000 /videos, /jobs, /pyqs)"]
    API -->|"4. Enqueue"| Queue["✓ Supabase video_jobs (RLS)"]
    Queue -->|"5. SKIP LOCKED Claim"| Worker["✓ Stage 4 Worker Runner (Semaphore 1)"]
    PYQ["✓ PYQ Seeder (pypdf + subject map)"] -->|"6. Subject Context"| NB["✓ Open Notebook (:5055 -> OpenRouter)"]
    Worker -->|"Transcript Chunks (25 min)"| NB
    NB -->|"7. Raw JSON"| Gate["✓ LaTeX Repair + Solve-Required Gate"]
    Gate -->|"8. Persist"| DB["✓ Supabase quests + questions + video_transcripts"]
    DB -->|"9. Realtime video_jobs / SSE ping=25"| TQ["✓ useJobRealtime + TanStack Query (query-cache.json)"]
    TQ -.->|"10. Render"| Arena["○ PaperSolveArena (Stage 7) + ✓ @gate/ui + ✓ uiStore"]
    Arena -.->|"11. Serialized scope: attempts"| RPC["✓ useSubmitAttemptMutation -> award_attempt_xp()"]
    RPC -->|"12. Reconcile XP, Boss HP, Badges"| Redux["✓ Redux rpgSlice + ✓ @gate/rpg-engine + ✓ Telemetry"]

    classDef ui fill:#011627,stroke:#41ead4,color:#fdfffc,stroke-width:2.5px;
    classDef uiPlan fill:#011627,stroke:#41ead4,color:#fdfffc,stroke-width:1.5px,stroke-dasharray: 5 5;
    classDef state fill:#011627,stroke:#ff9f1c,color:#fdfffc,stroke-width:2.5px;
    classDef api fill:#011627,stroke:#067ddf,color:#fdfffc,stroke-width:2.5px;
    classDef worker fill:#011627,stroke:#f71735,color:#fdfffc,stroke-width:2.5px;
    classDef db fill:#011627,stroke:#43ca00,color:#fdfffc,stroke-width:2.5px;
    classDef obs fill:#011627,stroke:#de052f,color:#fdfffc,stroke-width:2.5px;

    class U ui;
    class RM,Arena uiPlan;
    class TQ state;
    class API api;
    class Worker,PYQ,NB,Gate worker;
    class Auth,Queue,DB,RPC db;
    class Redux obs;
```

---

## Diagram 3: Strict Unidirectional Dependency DAG (Zero Cycles Across 96 Files)

```mermaid
flowchart TD
    subgraph FE["Frontend Workspace DAG"]
        Playground["✓ apps/stage1-playground"] --> UI["✓ @gate/ui"]
        Playground --> RPG["✓ @gate/rpg-engine"]
        Tauri["✓ apps/desktop-mobile/src/main.tsx"] --> App["✓ App.tsx + AuthStatusBar + WorkerSettingsModal"]
        Tauri --> Store["✓ src/store/{uiStore,rpgState,rpgSlice,store}.ts"]
        Tauri --> QC["✓ src/lib/queryClient.ts"]
        App --> UI
        App --> Hooks["✓ src/hooks/{useQuests,useSubmitAttempt,useJobRealtime}.ts"]
        Hooks --> QC
        Hooks --> Store
        Hooks --> Clients["✓ src/lib/clients.ts"]
        QC --> Clients
        Store --> RPG
        Clients --> API["✓ @gate/api-client"]
        Clients --> Tel["✓ @gate/telemetry"]
        Tauri --> Tel
        Stage7["○ Stage 7 Features (Arena, Roadmap, Boss)"] -.-> Hooks
        Stage7 -.-> UI
        UI -.-> Assets["○ @gate/assets"]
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
    classDef api fill:#011627,stroke:#067ddf,color:#fdfffc,stroke-width:2.5px;
    classDef worker fill:#011627,stroke:#f71735,color:#fdfffc,stroke-width:2.5px;
    classDef obs fill:#011627,stroke:#de052f,color:#fdfffc,stroke-width:2.5px;

    class Playground,UI,Tauri,App ui;
    class Stage7,Assets uiPlan;
    class RPG,Store,QC,Hooks state;
    class Main,Health,Auth,Cfg,Routers,Clients,API api;
    class Jobs,Svc worker;
    class Log,Tel obs;
```
