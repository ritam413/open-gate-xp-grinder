# GATE XP Farmer — Architecture, Data Flow & Dependency Diagrams

Generated with **`graphify` (`graphifyy v0.9.130`)** + Mermaid diagrams.
Interactive HTML/SVG/Callflow/Tree exports live in `graphify-out/`:
- **Diagram 1 (Modules & Connections):** `graphify-out/1_modules/graph.html`, `graphify-out/1_modules/graph.svg`, `graphify-out/1_modules/callflow.html`
- **Diagram 2 (Data Flow):** `graphify-out/2_dataflow/graph.html`, `graphify-out/2_dataflow/graph.svg`
- **Diagram 3 (Dependency DAG):** `graphify-out/3_dependencies/graph.html`, `graphify-out/3_dependencies/graph.svg`, `graphify-out/3_dependencies/GRAPH_TREE.html`

---

## Submodule Inventory & Responsibilities

### Frontend & Shared Workspace Packages (`Turborepo / npm workspaces`)
| Submodule | Path | Functionality |
| :--- | :--- | :--- |
| **`assets` & `fonts`** | `packages/assets/` | Bundled offline WOFF2 fonts (`Space Grotesk`, `Inter`, `JetBrains Mono`, `KaTeX`), SVG RPG icons, instant Web Audio SFX (`.wav`), plus CDN/Storage cache manifest for heavy boss art. |
| **`ui`** | `packages/ui/` | Design system primitives, *The Forge* theme tokens, `KaTeX` math renderer, `Framer Motion` springs, `canvas-confetti` FX. |
| **`rpg-engine`** | `packages/rpg-engine/` | Pure TypeScript Forge math: XP curve (`100*L^2`), rank ladder, GATE CSE subject-to-attribute mapping, Boss damage rules. |
| **`api-client`** | `packages/api-client/` | Typed Supabase PKCE client, `fetch`-SSE stream reader (25s keepalive), multipart video/transcript upload client. |
| **`telemetry`** | `packages/telemetry/` | `@sentry/react` (`normalizeUrlsIntegration` + regex PII scrubber) & `posthog-js` study analytics funnel. |
| **`store` (State Triad)** | `apps/tauri-app/src/store/` | **TanStack Query v5** (server cache + offline `tauri-plugin-store` mutation queue), **Zustand** (60fps solve timer, sound toggle, confetti queue, theme), **Redux Toolkit** (reconciled RPG presentation, badges, DevTools). |
| **`components`** | `apps/tauri-app/src/components/` | Reusable app-level UI (`NavShell`, `QuestCard`, `TimerBar`, `MistakeTagModal`). |
| **`features`** | `apps/tauri-app/src/features/` | Domain feature modules (`today/`, `roadmap/`, `solve/`, `boss/`, `ingest/`, `auth/`, `settings/`). |
| **`pages`** | `apps/tauri-app/src/pages/` | Route composition views (`TodayPage`, `RoadmapPage`, `ArenaPage`, `BossPage`, `SettingsPage`). |
| **`tauri_shell`** | `apps/tauri-app/src-tauri/` | Tauri 2.0 Rust shell, `tauri-plugin-store`, desktop `sentry-minidump`, M1 Windows `.exe`, M2 Android NDK `.apk` + `tauri-plugin-auth-session`. |

### Backend, Worker, DB & Quality (`services/worker-api/` + `supabase/` + `tests/`)
| Submodule | Path | Functionality |
| :--- | :--- | :--- |
| **`server`** | `services/worker-api/app/main.py` + `routers/` | FastAPI `:8000` REST + SSE endpoints (`/videos/ingest`, `/videos/upload`, `/transcripts/ingest`, `/pyqs/seed`, `/jobs/{id}/stream`, `/health`). |
| **`middleware`** | `services/worker-api/app/middleware/` | Ordered chain: `RequestID` -> `Tauri CORS` -> `Rate Limiter` -> `Supabase ES256/RS256 JWKS Auth` -> `Global Exception Handler`. |
| **`services`** | `services/worker-api/app/services/` | `transcriber.py` (`yt-dlp` HTTPS allowlist + `ffmpeg` 16kHz + `faster-whisper`), `open_notebook.py` (`:5055` OpenRouter), `pyq_seeder.py` (GATE 2010–2025 PDFs), `question_gen.py` (25-min chunking + LaTeX repair + non-MCQ Pydantic gate). |
| **`background_jobs`** | `services/worker-api/app/jobs/worker.py` | **Separate worker process** polling `video_jobs` with `FOR UPDATE SKIP LOCKED`, 15s `heartbeat_at`, startup stale-job reaper, and CUDA memory cleanup. |
| **`db`** | `supabase/migrations/` + `app/db/` | Supabase Postgres (`SELECT`-only RLS, `SECURITY DEFINER` RPG RPCs `ensure_user_profile`, `sync_daily_streak`, `award_attempt_xp`, Realtime on lightweight tables). |
| **`error_logging`** | `services/worker-api/app/logging/` | `structlog` rotating JSON log files bound with `request_id`/`job_id` + regex `Bearer` token scrubber. |
| **`monitoring`** | `services/worker-api/app/monitoring/` | `sentry-sdk[fastapi]` (`before_send` PII scrubber), `/health` dependency probes, PostHog server events. |
| **`tests`** | `tests/` + `services/*/tests/` | 3-Layer Pyramid: `Vitest` (unit/UI), `Pytest` (JWKS, SSRF/UNC, non-superuser RLS/RPC contracts), `Playwright` (UI E2E). |

---

## Diagram 1: Submodule Functionality & Connections

```mermaid
flowchart TB
    subgraph Frontend["Tauri 2.0 + Turborepo Client"]
        direction TB
        Assets["@gate/assets + fonts (WOFF2, KaTeX, SVG, Instant SFX)"]
        UI["@gate/ui (Tokens, Motion, KaTeX, Confetti)"]
        RPG["@gate/rpg-engine (XP, Ranks, Subject Map, Boss Math)"]
        Telemetry["@gate/telemetry (@sentry/react + PostHog)"]
        APIClient["@gate/api-client (Supabase PKCE + fetch-SSE + Upload)"]
        StoreTQ["store/query (TanStack Query + Offline Tauri Queue)"]
        StoreZS["store/uiStore (Zustand: 60fps Timer, SFX, Theme)"]
        StoreRX["store/rpgSlice (Redux Toolkit: Reconciled RPG + Badges)"]
        Components["components (QuestCard, TimerBar, NavShell)"]
        Features["features (today, roadmap, solve, boss, ingest)"]
        Pages["pages (TodayPage, RoadmapPage, ArenaPage, BossPage)"]
        Tauri["src-tauri (Windows .exe / M2 Android NDK .apk)"]

        Assets --> UI --> Components --> Features --> Pages --> Tauri
        Features --> StoreTQ & StoreZS
        StoreTQ --> StoreRX
        RPG --> StoreRX
        StoreTQ --> APIClient
        Telemetry --> Pages
    end

    subgraph Cloud["Supabase Cloud (Always-On)"]
        DB["db/supabase (SELECT-only RLS + SECURITY DEFINER RPCs + Realtime)"]
    end

    subgraph PC["Home PC Worker + Colab"]
        Colab["colab (Night-Before Colab T4 Whisper -> JSON)"]
        Server["server (FastAPI :8000 REST + SSE)"]
        MW["middleware (RequestID -> CORS -> RateLimit -> JWKS -> Errors)"]
        ErrLog["error_logging (structlog Rotating JSON + Scrubber)"]
        Mon["monitoring (Sentry FastAPI + /health + PostHog)"]
        BG["background_jobs (Separate Worker: SKIP LOCKED + Heartbeat)"]
        SvcTrans["services/transcriber (yt-dlp + ffmpeg + faster-whisper)"]
        SvcNB["services/open_notebook (:5055 OpenRouter + GATE PYQs)"]
        SvcQGen["services/question_gen (25-min Chunks + Non-MCQ Gate)"]

        Server --> MW --> ErrLog & Mon
        Server --> DB
        Colab --> Server
        BG --> DB
        BG --> SvcTrans & SvcNB
        SvcTrans --> SvcQGen
        SvcNB --> SvcQGen
    end

    subgraph QA["Quality"]
        Tests["tests (Vitest + Pytest RLS/Contract + Playwright E2E)"]
    end

    APIClient --> DB & Server
    Tests -.-> Features & Server

    classDef ui fill:#011627,stroke:#41ead4,color:#fdfffc,stroke-width:2px;
    classDef state fill:#011627,stroke:#ff9f1c,color:#fdfffc,stroke-width:2px;
    classDef api fill:#011627,stroke:#067ddf,color:#fdfffc,stroke-width:2px;
    classDef worker fill:#011627,stroke:#f71735,color:#fdfffc,stroke-width:2px;
    classDef db fill:#011627,stroke:#43ca00,color:#fdfffc,stroke-width:2px;
    classDef obs fill:#011627,stroke:#de052f,color:#fdfffc,stroke-width:2px;
    class Assets,UI,Components,Features,Pages,Tauri ui;
    class RPG,StoreTQ,StoreZS,StoreRX state;
    class APIClient,Server,MW api;
    class Colab,BG,SvcTrans,SvcNB,SvcQGen worker;
    class DB db;
    class Telemetry,ErrLog,Mon,Tests obs;
```

---

## Diagram 2: End-to-End Data Flow

```mermaid
flowchart LR
    U["Student (Windows / M2 Android)"] -->|"1. PKCE Login"| Auth["Supabase Auth (Token in Tauri Store)"]
    Auth -->|"2. Plan Day T+1"| RM["Roadmap Planner"]
    RM -->|"3a. Night-Before Colab T4"| Colab["Colab faster-whisper -> segments.json"]
    RM -->|"3b. YouTube URL / Local Key"| API["FastAPI /videos/ingest or /transcripts/ingest"]
    Colab -->|"Upload JSON"| API
    API -->|"4. Enqueue"| Queue["Supabase video_jobs (status=queued)"]
    Queue -->|"5. SKIP LOCKED Claim"| Worker["Separate Worker Process"]
    PYQ["GATE CSE 2010-2025 PYQ PDFs"] -->|"6. Subject Context"| NB["Open Notebook (:5055 -> OpenRouter)"]
    Worker -->|"Transcript Chunks"| NB
    NB -->|"7. Raw JSON"| Gate["Non-MCQ Pydantic Gate + Timestamp"]
    Gate -->|"8. Persist"| DB["Supabase quests + questions + video_transcripts"]
    DB -->|"9. Realtime Push"| TQ["TanStack Query Cache"]
    TQ -->|"10. Render"| Arena["PaperSolveArena (Timer + NAT Gate + Reveal)"]
    U -->|"11. Solve on Paper & Rate"| Arena
    Arena -->|"12. Offline-Safe UUID"| MutQ["Tauri Store Persisted Queue"]
    MutQ -->|"13. Execute"| RPC["Postgres RPC award_attempt_xp()"]
    RPC -->|"14. Reconcile XP, Boss HP, FSRS"| Redux["Redux RPG Sync + Confetti/SFX + Sentry/PostHog"]

    classDef ui fill:#011627,stroke:#41ead4,color:#fdfffc,stroke-width:2px;
    classDef state fill:#011627,stroke:#ff9f1c,color:#fdfffc,stroke-width:2px;
    classDef api fill:#011627,stroke:#067ddf,color:#fdfffc,stroke-width:2px;
    classDef worker fill:#011627,stroke:#f71735,color:#fdfffc,stroke-width:2px;
    classDef db fill:#011627,stroke:#43ca00,color:#fdfffc,stroke-width:2px;
    class U,RM,Arena ui;
    class TQ,MutQ,Redux state;
    class API api;
    class Colab,Worker,PYQ,NB,Gate worker;
    class Auth,Queue,DB,RPC db;
```

---

## Diagram 3: Strict Unidirectional Dependency DAG (Zero Cycles)

```mermaid
flowchart TD
    subgraph FE["Frontend Workspace DAG"]
        Tauri["apps/tauri-app/src-tauri"] --> Pages["apps/tauri-app/pages"]
        Pages --> Features["apps/tauri-app/features"]
        Pages --> Telemetry["@gate/telemetry"]
        Features --> Components["apps/tauri-app/components"]
        Features --> Store["apps/tauri-app/store"]
        Features --> UI["@gate/ui"]
        Components --> UI
        UI --> Assets["@gate/assets (+ fonts)"]
        Store --> RPG["@gate/rpg-engine"]
        Store --> API["@gate/api-client"]
        API --> Telemetry
    end

    subgraph BE["Backend & Worker DAG"]
        Srv["server (FastAPI Routers + Main)"] --> MW["middleware (CORS, RateLimit, JWKS)"]
        Srv --> DB["db (Supabase + Postgres Pool)"]
        Srv --> Mon["monitoring (Sentry + PostHog)"]
        Jobs["background_jobs (Separate Worker)"] --> Svc["services (transcriber, open_notebook, pyq, qgen)"]
        Jobs --> DB
        Jobs --> Mon
        MW --> Log["error_logging (structlog)"]
        MW --> Cfg["config (Pydantic Settings)"]
        Svc --> Log
        Svc --> Cfg
        DB --> Cfg
        Log --> Cfg
        Mon --> Cfg
    end

    classDef ui fill:#011627,stroke:#41ead4,color:#fdfffc,stroke-width:2px;
    classDef state fill:#011627,stroke:#ff9f1c,color:#fdfffc,stroke-width:2px;
    classDef api fill:#011627,stroke:#067ddf,color:#fdfffc,stroke-width:2px;
    classDef worker fill:#011627,stroke:#f71735,color:#fdfffc,stroke-width:2px;
    classDef db fill:#011627,stroke:#43ca00,color:#fdfffc,stroke-width:2px;
    classDef obs fill:#011627,stroke:#de052f,color:#fdfffc,stroke-width:2px;
    class Tauri,Pages,Features,Components,UI,Assets ui;
    class Store,RPG state;
    class API,Srv,MW,Cfg api;
    class Jobs,Svc worker;
    class DB db;
    class Telemetry,Log,Mon obs;
```
