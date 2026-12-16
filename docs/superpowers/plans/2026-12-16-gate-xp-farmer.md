# GATE XP Farmer Implementation Plan (V3 — Final & Gap-Bridged)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a cross-platform gamified GATE CSE study RPG (*The Forge* mechanics) starting with **Milestone 1 (Windows `.exe`)** and extending to **Milestone 2 (Android `.apk` + DeepTutor)** that ingests a daily lecture roadmap + pre-transcribed Hindi/Hinglish/English transcripts (local `faster-whisper` or Google Colab T4), grounds pen-and-paper problem generation in official 2010–2025 GATE CSE PYQs via `lfnovo/open-notebook` (OpenRouter), and syncs XP, FSRS/SM-2 reviews, streaks, and Weekly Boss battles through Supabase.

**Architecture:** A **Tauri 2.0** shell (React 19 + TypeScript + Vite) hosts a ported React UI inspired by `ycianno/the-forge` using strict state boundaries (**TanStack Query v5** with persisted offline mutation queue as server-cache truth, **Zustand** for 60fps timer/audio/confetti UI state, **Redux Toolkit** for deterministic RPG presentation, achievement evaluation, and DevTools replay). **Supabase Auth (PKCE)** handles identity natively across Windows (localhost loopback PKCE) and Android (Milestone 2 Chrome Custom Tabs), driving `SELECT`-only RLS + `SECURITY DEFINER` Postgres RPCs and a **Python FastAPI** PC worker behind **Tailscale MagicDNS / Cloudflare Tunnel**.

**Tech Stack:** Tauri 2.0 (`tauri-plugin-store`, `tauri-plugin-sentry`, `tauri-plugin-auth-session` in M2), React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, KaTeX, TanStack Query v5 (`@tanstack/query-persist-client-core`), Zustand v5, Redux Toolkit v2, Supabase Auth + Postgres + Realtime, FastAPI, Python 3.12, `yt-dlp`, `ffmpeg`, `faster-whisper` (`large-v3-turbo`, local or Colab T4 export), `lfnovo/open-notebook` (`:5055` via **OpenRouter**), `HKUDS/DeepTutor` (`:8001`, Milestone 2 optional profile), Sentry (`@sentry/react`, `tauri-plugin-sentry`, `sentry-sdk[fastapi]`), `structlog`, PostHog (`posthog-js`, `posthog`).

**Spec & Review Provenance:** Derived from `/grill-me` sessions, hardened against `/council-review` (5-advisor DMAD) and `/adversarial-review` (7 CRITICAL, 9 HIGH, 2 MEDIUM findings), and finalized with Milestone 1/2 split, Supabase Auth, OpenRouter + Night-Before Colab/Local Whisper Roadmap, and GATE CSE PYQ grounding.

---

## Global Constraints

- **Milestone Delivery:** **Milestone 1** ships Windows `.exe` + FastAPI + `open-notebook` (OpenRouter) + Supabase Auth/Postgres/Realtime + Roadmap/Colab-transcript ingest + GATE PYQ grounding. **Milestone 2** adds Android `.apk` (`tauri-plugin-auth-session` + NDK build) and optional `HKUDS/DeepTutor` Mastery Path integration.
- **No cookie-based auth in Tauri:** Tauri WebViews have isolated cookie jars; Supabase Auth uses **PKCE + Bearer JWTs** stored via `tauri-plugin-store`, verified by Supabase RLS (`auth.uid()`) and FastAPI (`PyJWKClient` against `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`).
- **Postgres-authoritative RPG state:** Client RLS on `user_profiles`, `boss_encounters`, `quests`, `questions`, `question_attempts`, and `study_roadmap` is **`SELECT`-only**; all XP, combo, Boss HP, streak-freeze, and Anki/FSRS writes execute atomically inside `SECURITY DEFINER` Postgres RPCs. Redux Toolkit consumes reconciled server snapshots and drives UI achievement/animation state—never acting as an independent source of XP truth.
- **State ownership boundary:** Never put remote DB rows in Zustand; never put 60fps solve-timer ticks or audio/confetti queues in Redux or React Context.
- **No MCQ-only output:** Question generation prompts MUST emit structured pen-and-paper GATE problems (`nat`, `derivation`, `proof`) grounded in the lecture transcript AND subject PYQs (`downloads/previous year papers/`), with `source_timestamp_sec`, `step_by_step_solution`, and `expected_answer`.
- **Night-Before Roadmap & Offline Resilience:** Students can batch-transcribe next-day lectures locally or on **Google Colab T4** and upload the `.json`/`.md` transcript (`POST /api/v1/transcripts/ingest`) to pre-populate tomorrow's `study_roadmap` quests; all active quests/questions/attempts sync via Supabase and persist offline in `tauri-plugin-store`. Missed-day streak/HP penalties evaluate lazily server-side (`sync_daily_streak()`) using `user_profiles.iana_timezone`.
- **Multilingual transcription:** Audio MUST be normalized to 16kHz mono WAV via `ffmpeg` and transcribed via `faster-whisper` with `vad_filter=True` and a GATE CSE Hinglish `initial_prompt` (handling `hi`, `en`, and Hinglish without drifting into Urdu script).
- **Security & Observability:** Reject UNC paths (`\\...`) and restrict local video ingestion to `ALLOWED_LECTURE_DIRS` (plus multipart upload); restrict `yt-dlp` to `https://` allowlisted domains with private-IP DNS blocking; scrub `Bearer ...` patterns in `structlog` and Sentry `before_send`.

## Review Focus

1. **Tauri Supabase PKCE & JWT Refresh:** `getValidBearerToken()` reads Supabase session tokens cleanly without WebView cookie reliance and refreshes before every `fetch`-SSE reconnect.
2. **Double-XP & Infinite-Farm Prevention:** `award_attempt_xp()` enforces `UNIQUE (client_mutation_id)` AND per-question cooldown (`next_review_at <= now()`) so rapid taps or repeated `Failed` retries cannot farm infinite XP or Boss kills.
3. **Offline Solve Durability:** Solving problems offline queues mutations with fixed `client_mutation_id`s in `tauri-plugin-store` and replays them sequentially via `scope: { id: 'attempts' }` on reconnect—never discarding completed paper work.
4. **Night-Before Batch Ingest & Stranded Jobs:** FastAPI enforces `asyncio.Semaphore(1)` for local Whisper, supports zero-GPU Colab transcript upload (`/api/v1/transcripts/ingest`), writes a 15s `heartbeat_at`, and reaps stale jobs (`>60s`) on worker startup.
5. **Cloudflare Tunnel 100s SSE Timeout & Large Realtime Payloads:** SSE emits `: keepalive\n\n` every 25s; `transcript_md` lives in a separate non-Realtime `video_transcripts` table so Realtime only pushes lightweight status/progress rows.

---

## System Diagrams

### 1. High-Level Architecture (Milestone 1 + Milestone 2)

```mermaid
flowchart TB
    subgraph Client["Tauri 2.0 Client (M1: Windows .exe | M2: Android .apk)"]
        UI["React 19 + Ported The Forge UI/FX + KaTeX"]
        TQ["TanStack Query v5 + Persisted Offline Queue"]
        ZS["Zustand (60fps Timer, Sound FX, Confetti, Theme)"]
        RX["Redux Toolkit (RPG Presentation, Badges, DevTools)"]
        SupaAuth["Supabase Auth (PKCE Loopback / M2 Custom Tabs)"]
        SentryClient["@sentry/react + tauri-plugin-sentry + PostHog"]
        UI --> TQ & ZS & RX
        UI --> SupaAuth & SentryClient
    end

    subgraph Cloud["Always-On Cloud Layer (Supabase)"]
        SAuth["Supabase Auth + JWKS"]
        SupaDB["Supabase Postgres (SELECT-only RLS + SECURITY DEFINER RPCs)"]
        SupaRT["Supabase Realtime (video_jobs, study_roadmap, boss_encounters)"]
    end

    subgraph Colab["Optional Night-Before Colab T4"]
        ColabWhisper["Colab faster-whisper Notebook -> JSON Transcript Export"]
    end

    subgraph HomePC["Home PC Worker (Tailscale MagicDNS / Cloudflare Tunnel)"]
        API["FastAPI (:8000) + Semaphore(1) + fetch-SSE + structlog"]
        Whisper["yt-dlp (https allowlist) + ffmpeg 16kHz + faster-whisper (HI/EN)"]
        OpenNB["lfnovo/open-notebook (127.0.0.1:5055 -> OpenRouter)"]
        PYQ["GATE CSE 2010-2025 PYQ Subject Notebooks"]
        DeepTutor["HKUDS/DeepTutor (127.0.0.1:8001, M2 Optional Profile)"]
        API --> Whisper --> OpenNB
        PYQ --> OpenNB
        API -.->|"M2 Profile"| DeepTutor
    end

    ColabWhisper -->|"POST /api/v1/transcripts/ingest"| API
    SupaAuth <-->|"PKCE -> Access + Refresh Token"| SAuth
    TQ <-->|"Bearer JWT (SELECT + RPC)"| SupaDB
    TQ <-->|"WebSocket Subscriptions"| SupaRT
    TQ <-->|"HTTPS Bearer JWT + Upload + SSE"| API
    API <-->|"Verify ES256/RS256 JWKS"| SAuth
    API -->|"Service Role (Job Status & Inserts)"| SupaDB
```

### 2. State Management & Offline-Safe Attempt Flow

```mermaid
flowchart LR
    Tap["User solves on paper & submits NAT / Self-Rate"] -->|"1. Instant FX"| Audio["Zustand: pushConfetti() + playAnvilSound()"]
    Tap -->|"2. Serialized Queue (scope: attempts)"| TQ["TanStack Query useMutation + Persist in Tauri Store"]
    TQ -->|"onMutate: preview"| Redux["Redux Toolkit: optimistic badge/FX preview"]
    TQ -->|"Online -> Supabase RPC"| RPC["Postgres SECURITY DEFINER: award_attempt_xp()"]
    TQ -->|"Offline -> Parked in Tauri Store"| Retry["Auto-replays with same client_mutation_id on reconnect"]
    Retry --> RPC
    RPC -->|"Authoritative XP, Combo, Boss HP, FSRS/SM-2"| Sync["onSettled: Reconcile TanStack Cache -> Redux"]
```

### 3. Night-Before Roadmap & Video -> PYQ-Grounded Quest Sequence

```mermaid
sequenceDiagram
    actor User
    participant App as Tauri App
    participant Colab as Colab T4 / Local Whisper
    participant API as FastAPI PC Worker
    participant NB as Open Notebook (OpenRouter + PYQs)
    participant Supa as Supabase (DB + Realtime)

    Note over User,NB: One-Time Setup: Ingest GATE CSE 2010-2025 PDFs per subject into Open Notebook
    User->>App: Add tomorrow's lectures to Study Roadmap (Day T+1)
    alt Pre-Transcribed on Colab T4 or Local
        Colab-->>User: Download transcript_segments.json
        User->>API: POST /api/v1/transcripts/ingest (roadmap_id, segments)
    else Direct YouTube / Local PC Video
        App->>API: POST /api/v1/videos/ingest (roadmap_id, source_uri)
        API->>Colab: Extract 16kHz mono WAV + faster-whisper (HI/EN)
    end
    API->>Supa: INSERT video_transcripts; UPDATE video_jobs progress=55
    API->>NB: Chunk 25-min windows + query Subject PYQ Notebook via OpenRouter
    NB-->>API: 5 Pen-and-Paper GATE Problems (nat/derivation/proof + source_timestamp_sec)
    API->>Supa: INSERT quest + questions; UPDATE roadmap='ready'
    Supa-->>App: Realtime push -> Tomorrow's Boss Quest Ready!
```

### 4. Pen-and-Paper Solving, NAT Gate & Lazy Midnight Streak State Machine

```mermaid
stateDiagram-v2
    [*] --> VideoAssigned: Roadmap Quest Ready
    VideoAssigned --> SolvingPaper: Click "Watched" (Zustand Timer Starts)
    SolvingPaper --> NatCheck: question_type == 'nat' -> Enter Paper Answer
    SolvingPaper --> SolutionRevealed: question_type != 'nat' -> Click "Reveal Solution"
    NatCheck --> SolutionRevealed: Checked vs expected_answer (with tolerance)
    SolutionRevealed --> RatedEasy: Rate Easy (Interval grows, Boss DMG 1.5x)
    SolutionRevealed --> RatedHard: Rate Hard (Shorter interval, Boss DMG 1.0x)
    SolutionRevealed --> RatedFailed: Rate Failed + Tag (Calc/Concept/Formula) + Jump Timestamp
    RatedFailed --> SolvingPaper: Re-queued after cooldown
    RatedEasy --> QuestCheck: Check all quest questions done
    RatedHard --> QuestCheck
    QuestCheck --> [*]: All done -> Quest Complete + Bonus XP + Heal 5 HP

    note right of VideoAssigned
      Lazy Server Evaluation on Session Open:
      sync_daily_streak() checks user iana_timezone
      Missed day -> consume Freeze OR (-20 HP, streak=0)
    end note
```

### 5. Database Schema (Supabase Postgres + Roadmap & Non-Realtime Transcript Split)

```mermaid
erDiagram
    user_profiles ||--o{ study_roadmap : plans
    user_profiles ||--o{ video_jobs : owns
    user_profiles ||--o{ quests : owns
    user_profiles ||--o{ questions : owns
    user_profiles ||--o{ boss_encounters : fights
    study_roadmap ||--o| video_jobs : triggers
    video_jobs ||--|| video_transcripts : stores
    video_jobs ||--o{ quests : unlocks
    quests ||--o{ questions : contains
    questions ||--o{ question_attempts : logs

    user_profiles {
        uuid user_id PK
        text iana_timezone
        date last_penalty_date
        int total_xp
        int level
        text rank_title
        int combo_count
        timestamptz last_combo_at
        int hp
        int max_hp
        int streak_days
        int streak_freezes
        jsonb attributes
        text worker_base_url
    }
    study_roadmap {
        uuid id PK
        uuid user_id FK
        date target_date
        text subject
        text title
        text source_type
        text source_uri
        text status
    }
    video_jobs {
        uuid id PK
        uuid user_id FK
        uuid roadmap_id FK
        text source_type
        text source_uri
        text url_hash
        text subject
        text status
        int progress
        text detected_language
        text open_notebook_id
        timestamptz heartbeat_at
        text error_message
    }
    video_transcripts {
        uuid job_id PK
        uuid user_id FK
        text transcript_md
        jsonb segments_json
    }
    quests {
        uuid id PK
        uuid user_id FK
        uuid video_job_id FK
        text title
        text attribute
        text status
        int xp_reward
        date due_date
    }
    questions {
        uuid id PK
        uuid quest_id FK
        uuid user_id FK
        text question_type
        text prompt_md
        text solution_md
        text expected_answer
        float tolerance
        int source_timestamp_sec
        float anki_ease
        int anki_repetitions
        int anki_interval_days
        timestamptz next_review_at
        timestamptz last_rated_at
    }
    question_attempts {
        uuid id PK
        uuid question_id FK
        uuid user_id FK
        uuid client_mutation_id UK
        text rating
        text mistake_tag
        int solve_seconds
        int xp_awarded
        int boss_damage
    }
    boss_encounters {
        uuid id PK
        uuid user_id FK
        int week_number
        text boss_name
        text weak_attribute
        int hp_remaining
        int hp_max
        boolean defeated
    }
```

---

## File Structure (New Monorepo: `gate-xp-farmer/`)

```text
gate-xp-farmer/
├── docker-compose.yml                   # Open Notebook (127.0.0.1:5055, OpenRouter) + M2 DeepTutor profile
├── .env.example                         # SUPABASE, OPENROUTER_API_KEY, SENTRY_DSN, POSTHOG, ALLOWED_LECTURE_DIRS
├── colab/
│   └── gate_whisper_batch.ipynb         # Free Colab T4 batch transcriber -> downloads JSON for Roadmap ingest
├── apps/
│   └── desktop-mobile/                  # Tauri 2.0 + React 19 + Vite client
│       ├── package.json
│       ├── tsconfig.json
│       ├── vite.config.ts
│       ├── src-tauri/
│       │   ├── Cargo.toml               # tauri v2, store, sentry (minidump non-android), auth-session (M2)
│       │   ├── tauri.conf.json
│       │   ├── capabilities/default.json
│       │   └── src/lib.rs
│       └── src/
│           ├── main.tsx                 # Sentry + PostHog + Persisted QueryClient + Redux Provider
│           ├── lib/
│           │   ├── auth.ts              # Supabase PKCE loopback (M1 Win) + Custom Tabs (M2 Android)
│           │   ├── supabase.ts          # Supabase client backed by tauri-plugin-store
│           │   ├── api.ts               # Configurable worker URL + fetch-SSE + transcript/video upload
│           │   └── telemetry.ts         # Sentry ErrorBoundary (regex PII scrubber) + PostHog events
│           ├── store/
│           │   ├── uiStore.ts           # Zustand: solveTimer, soundEnabled, confettiQueue, activeTheme
│           │   ├── rpgSlice.ts          # Redux Toolkit: reconciled RPG presentation, badges, DevTools
│           │   ├── store.ts
│           │   └── forgeMath.ts         # Documented XP curve, ranks, subject->attribute map
│           ├── hooks/
│           │   ├── useQuests.ts         # TanStack Query + offline-persisted serialized mutations
│           │   └── useJobRealtime.ts    # Supabase Realtime (video_jobs/roadmap) + fetch-SSE fallback
│           └── features/
│               ├── today/TodayView.tsx
│               ├── roadmap/RoadmapPlanner.tsx
│               ├── solve/PaperSolveArena.tsx
│               ├── boss/WeeklyBossCard.tsx
│               ├── ingest/VideoIngestModal.tsx
│               └── settings/WorkerSettingsModal.tsx
├── services/
│   └── worker-api/
│       ├── pyproject.toml
│       ├── app/
│       │   ├── main.py                  # FastAPI + SentryAsgiMiddleware + Tauri CORS + lifespan reaper
│       │   ├── config.py                # Pydantic settings (ALLOWED_LECTURE_DIRS, OPENROUTER, SUPABASE_JWKS)
│       │   ├── logging_setup.py         # structlog JSON + request_id/job_id + regex Bearer scrubber
│       │   ├── auth/supabase_jwt.py     # PyJWKClient ES256/RS256 verification against Supabase JWKS
│       │   ├── routers/
│       │   │   ├── videos.py            # /ingest, /upload, /transcripts/ingest, /jobs/{id}/stream, DELETE
│       │   │   ├── pyqs.py              # POST /api/v1/pyqs/seed (indexes official GATE CSE PDFs by subject)
│       │   │   └── health.py            # GET /health (Whisper, Open Notebook, OpenRouter, M2 DeepTutor)
│       │   ├── pipeline/
│       │   │   ├── transcriber.py       # URL/path security validation + ffmpeg 16kHz + faster-whisper
│       │   │   ├── open_notebook.py     # Async httpx client (180s read timeout) for :5055
│       │   │   ├── pyq_seeder.py        # Indexes GATE 2010-2025 CS PDFs into subject notebooks
│       │   │   ├── deeptutor.py         # Milestone 2 optional client for :8001
│       │   │   └── question_gen.py      # 25-min chunking + LaTeX sanitizer + non-MCQ Pydantic gate
│       │   └── jobs/runner.py           # DB-backed worker queue, Semaphore(1), 15s heartbeat, CUDA cleanup
│       └── tests/
│           ├── test_rls_and_rpc.py
│           ├── test_supabase_jwt.py
│           ├── test_transcriber.py
│           ├── test_open_notebook_client.py
│           └── test_question_schema.py
└── supabase/
    └── migrations/
        ├── 001_initial_schema.sql
        └── 002_rpg_rpcs.sql             # ensure_user_profile, sync_daily_streak, award_attempt_xp
```

---

## Bite-Sized Implementation Tasks

### Milestone 1: Windows `.exe` + Roadmap + Open Notebook (OpenRouter + PYQs) + Supabase

#### Task 0: Walking Skeleton — Monorepo, Docker (`open-notebook` + OpenRouter), & Windows Tauri Build

**Files:**
- Create: `docker-compose.yml`, `.env.example`, `colab/gate_whisper_batch.ipynb`
- Create: `apps/desktop-mobile/package.json`, `apps/desktop-mobile/src-tauri/Cargo.toml`, `apps/desktop-mobile/src-tauri/tauri.conf.json`, `apps/desktop-mobile/src-tauri/capabilities/default.json`, `apps/desktop-mobile/src-tauri/src/lib.rs`

- [ ] **Step 1: Scaffold `docker-compose.yml` & `.env.example`**
  - Bind `open-notebook` strictly to `127.0.0.1:5055:5055` and `127.0.0.1:8502:8502` (pinned tag), configured with `OPENROUTER_API_KEY`. Place `deeptutor` under Docker Compose `profiles: ["m2-deeptutor"]`.
- [ ] **Step 2: Initialize Tauri 2.0 Windows shell + Cargo dependencies**
  - Gate `sentry-minidump` behind `[target.'cfg(not(target_os = "android"))'.dependencies]` in `Cargo.toml`.
  - Configure `capabilities/default.json` (`core:default`, `store:default`, `sentry:default`, `shell:allow-open`).
- [ ] **Step 3: Verify Windows walking-skeleton build**
  - Run: `npm run tauri build -- --target x86_64-pc-windows-msvc` -> Expected: `.exe`/`.msi` builds cleanly.
- [ ] **Step 4: Commit**
  - `git add docker-compose.yml .env.example colab/ apps/desktop-mobile/ && git commit -m "chore: bootstrap M1 monorepo, Open Notebook compose, and Windows Tauri skeleton"`

#### Task 1: Supabase Schema, `SELECT`-Only RLS, & `SECURITY DEFINER` RPG RPCs

**Files:**
- Create: `supabase/migrations/001_initial_schema.sql`, `supabase/migrations/002_rpg_rpcs.sql`
- Test: `services/worker-api/tests/test_rls_and_rpc.py`

**Interfaces:**
- Produces RPCs: `ensure_user_profile(p_timezone text) -> jsonb`, `sync_daily_streak() -> jsonb`, `award_attempt_xp(p_question_id uuid, p_client_mutation_id uuid, p_rating text, p_solve_seconds int, p_mistake_tag text) -> jsonb`

- [ ] **Step 1: Write failing RLS & RPC tests using a non-superuser `authenticated` role with simulated `auth.uid()`**

```python
def test_client_cannot_directly_patch_xp_and_rpc_prevents_xp_farming(non_superuser_conn, user_a_jwt, seeded_question):
    set_jwt(non_superuser_conn, user_a_jwt)
    with pytest.raises(InsufficientPrivilege):
        non_superuser_conn.execute("UPDATE user_profiles SET total_xp = 999999")
    m1, m2 = str(uuid.uuid4()), str(uuid.uuid4())
    r1 = non_superuser_conn.execute("SELECT award_attempt_xp(%s, %s, 'easy', 90, NULL)", (seeded_question, m1)).fetchone()[0]
    r2 = non_superuser_conn.execute("SELECT award_attempt_xp(%s, %s, 'easy', 90, NULL)", (seeded_question, m2)).fetchone()[0]
    assert r1["xp_awarded"] > 0
    assert r2["xp_awarded"] == 0
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `pytest services/worker-api/tests/test_rls_and_rpc.py -v` -> Expected: FAIL

- [ ] **Step 3: Implement `001_initial_schema.sql` and `002_rpg_rpcs.sql`**
  - Enable `SELECT`-only RLS (`auth.uid() = user_id`) on `user_profiles`, `study_roadmap`, `boss_encounters`, `quests`, `questions`, `question_attempts`, and `video_transcripts`.
  - Add composite indexes `(user_id, next_review_at)` on `questions` and `(user_id, due_date, status)` on `quests`.
  - Enable Supabase Realtime only on `video_jobs`, `study_roadmap`, and `boss_encounters`.
  - Implement `ensure_user_profile`, `sync_daily_streak` (lazy `iana_timezone` + `last_penalty_date` check), and `award_attempt_xp` (`client_mutation_id` idempotency, `next_review_at <= now()` cooldown, `anki_repetitions` + `GREATEST(1, ...)` clamping, `combo_count`, quest rollup `+5 HP`).

- [ ] **Step 4: Run test to verify it passes**
  - Run: `pytest services/worker-api/tests/test_rls_and_rpc.py -v` -> Expected: PASS

- [ ] **Step 5: Commit**
  - `git add supabase/ services/worker-api/tests/test_rls_and_rpc.py && git commit -m "feat(db): add Supabase Auth RLS, roadmap schema, and SECURITY DEFINER RPG RPCs"`

#### Task 2: FastAPI Worker Core — Supabase JWKS Auth, `structlog` PII Scrubbing, Sentry & Health

**Files:**
- Create: `services/worker-api/pyproject.toml`, `services/worker-api/app/config.py`, `services/worker-api/app/logging_setup.py`, `services/worker-api/app/auth/supabase_jwt.py`, `services/worker-api/app/routers/health.py`, `services/worker-api/app/main.py`
- Test: `services/worker-api/tests/test_supabase_jwt.py`

- [ ] **Step 1: Write failing unit tests for Supabase ES256/RS256 JWKS verification & regex Bearer scrubber**

```python
def test_rejects_invalid_token_and_scrubs_bearer_from_logs(mock_jwks):
    with pytest.raises(HTTPException) as exc:
        verify_supabase_token("Bearer invalid.jwt.token", jwks_client=mock_jwks)
    assert exc.value.status_code == 401
    scrubbed = scrub_sensitive_data(None, None, {"msg": "Authorization: Bearer eyJabc.def.ghi"})
    assert "eyJabc" not in scrubbed["msg"]
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `pytest services/worker-api/tests/test_supabase_jwt.py -v` -> Expected: FAIL

- [ ] **Step 3: Implement `supabase_jwt.py`, `logging_setup.py`, `health.py`, and `main.py`**
  - Verify tokens via `PyJWKClient(f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json", cache_keys=True)` checking `ES256`/`RS256`, `audience="authenticated"`, `exp`, and `sub`.
  - Configure `structlog` JSON + Sentry `before_send` regex scrubbing + Tauri CORS (`http://tauri.localhost`, `tauri://localhost`, `http://localhost:1420`).

- [ ] **Step 4: Run test to verify it passes**
  - Run: `pytest services/worker-api/tests/test_supabase_jwt.py -v` -> Expected: PASS

- [ ] **Step 5: Commit**
  - `git add services/worker-api/ && git commit -m "feat(api): add FastAPI core with Supabase JWKS auth, structlog, and Sentry"`

#### Task 3: Secure Multilingual Video -> Audio -> `faster-whisper` Pipeline

**Files:**
- Create: `services/worker-api/app/pipeline/transcriber.py`
- Test: `services/worker-api/tests/test_transcriber.py`

- [ ] **Step 1: Write failing tests for UNC/path-traversal rejection, SSRF rejection, and 16kHz Hindi/English transcription**

```python
def test_rejects_unc_path_traversal_and_localhost_ssrf(tmp_path):
    with pytest.raises(ValueError):
        validate_source_input("local", r"\\attacker.example\share\a.mp4", [tmp_path])
    with pytest.raises(ValueError):
        validate_source_input("local", str(tmp_path / ".." / ".env"), [tmp_path])
    with pytest.raises(ValueError):
        validate_source_input("youtube", "http://127.0.0.1:5055/api/notebooks", [tmp_path])
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `pytest services/worker-api/tests/test_transcriber.py -v` -> Expected: FAIL

- [ ] **Step 3: Implement `transcriber.py`**
  - Validate `local` paths against `ALLOWED_LECTURE_DIRS` (`Path.resolve().is_relative_to(...)`, no UNC paths).
  - Validate `youtube` URLs (`https://`, host allowlist, non-private DNS IP check, `--proto https`).
  - Extract 16kHz mono WAV via `ffmpeg`; transcribe with `WhisperModel("large-v3-turbo", ...)` + `vad_filter=True` + GATE CS Hinglish `initial_prompt`; explicitly release CUDA/RAM in `finally`.

- [ ] **Step 4: Run test to verify it passes**
  - Run: `pytest services/worker-api/tests/test_transcriber.py -v` -> Expected: PASS

- [ ] **Step 5: Commit**
  - `git add services/worker-api/app/pipeline/transcriber.py services/worker-api/tests/test_transcriber.py && git commit -m "feat(whisper): add SSRF/path-hardened HI/EN transcriber with VRAM cleanup"`

#### Task 4: DB-Backed Runner, `open-notebook` (OpenRouter + PYQs), Colab Transcript Ingest & SSE

**Files:**
- Create: `services/worker-api/app/pipeline/open_notebook.py`, `services/worker-api/app/pipeline/pyq_seeder.py`, `services/worker-api/app/pipeline/question_gen.py`, `services/worker-api/app/jobs/runner.py`, `services/worker-api/app/routers/videos.py`, `services/worker-api/app/routers/pyqs.py`
- Test: `services/worker-api/tests/test_open_notebook_client.py`, `services/worker-api/tests/test_question_schema.py`

**Interfaces:**
- Produces HTTP/SSE: `POST /api/v1/videos/ingest`, `POST /api/v1/videos/upload`, `POST /api/v1/transcripts/ingest` (accepts Colab/local `segments_json`), `POST /api/v1/pyqs/seed`, `GET /api/v1/jobs/{job_id}/stream`, `DELETE /api/v1/jobs/{job_id}`, `POST /api/v1/jobs/{job_id}/regenerate`

- [ ] **Step 1: Write failing tests for LaTeX JSON recovery, non-MCQ gate, `source_timestamp_sec`, and Colab transcript ingest**

```python
def test_rejects_mcq_preserves_timestamp_and_recovers_latex_escapes():
    raw = r'[{"question_type":"nat","prompt_md":"Find $\\frac{1}{2}$","solution_md":"$0.5$","expected_answer":"0.5","tolerance":0.01,"source_timestamp_sec":842,"difficulty":"gate_hard"}]'
    problems = parse_and_validate_gate_problems(raw)
    assert problems[0].source_timestamp_sec == 842
    with pytest.raises(ValidationError):
        parse_and_validate_gate_problems('[{"question_type":"mcq","prompt_md":"Pick A"}]')
```

- [ ] **Step 2: Run tests to verify they fail**
  - Run: `pytest services/worker-api/tests/test_question_schema.py services/worker-api/tests/test_open_notebook_client.py -v` -> Expected: FAIL

- [ ] **Step 3: Implement `open_notebook.py`, `pyq_seeder.py`, `question_gen.py`, `runner.py`, `videos.py`, and `pyqs.py`**
  - `pyq_seeder.py`: indexes official GATE CSE 2010–2025 PDFs (`downloads/previous year papers/`) into per-subject Open Notebook notebooks so generated problems match real IIT GATE rigor.
  - `open_notebook.py`: `httpx.AsyncClient(timeout=httpx.Timeout(180.0, connect=10.0))` calling `/api/notebooks`, `/api/sources`, `/api/chat/context`, `/api/chat/execute`.
  - `question_gen.py`: chunks long transcripts into 25-minute windows, repairs LaTeX JSON escapes, enforces non-MCQ Pydantic schema + `source_timestamp_sec`.
  - `runner.py`: `asyncio.Semaphore(1)` DB-backed queue with 15s `heartbeat_at` and startup stale-job reaper (`>60s`).

- [ ] **Step 4: Run tests to verify they pass**
  - Run: `pytest services/worker-api/tests/test_question_schema.py services/worker-api/tests/test_open_notebook_client.py -v` -> Expected: PASS

- [ ] **Step 5: Commit**
  - `git add services/worker-api/ && git commit -m "feat(worker): add Open Notebook OpenRouter pipeline, PYQ seeder, Colab ingest, and runner"`

#### Task 5: Tauri Supabase PKCE Auth, Configurable Worker URL & Telemetry

**Files:**
- Create: `apps/desktop-mobile/src/lib/auth.ts`, `apps/desktop-mobile/src/lib/supabase.ts`, `apps/desktop-mobile/src/lib/api.ts`, `apps/desktop-mobile/src/lib/telemetry.ts`, `apps/desktop-mobile/src/features/settings/WorkerSettingsModal.tsx`
- Test: `apps/desktop-mobile/src/lib/__tests__/auth.test.ts`

- [ ] **Step 1: Write failing test for Supabase PKCE loopback session persistence in `tauri-plugin-store`**

```ts
it("persists Supabase PKCE session in Tauri Store and refreshes before SSE/API calls", async () => {
  const token = await getValidBearerToken(mockSupabaseClient);
  expect(token).toBe("fresh_supabase_jwt");
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run src/lib/__tests__/auth.test.ts` -> Expected: FAIL

- [ ] **Step 3: Implement `auth.ts`, `supabase.ts`, `api.ts`, `telemetry.ts`, and `WorkerSettingsModal.tsx`**
  - Wire Supabase PKCE (`flowType: 'pkce'`, custom `storage` adapter backed by `tauri-plugin-store`, desktop localhost loopback redirect).
  - `api.ts`: reads `worker_base_url` from settings/`user_profiles`, implements `fetch`-SSE with fresh Bearer headers, and handles `worker_offline` cleanly.
  - Wire `@sentry/react` (`normalizeUrlsIntegration()` + regex `beforeSend` scrubber) and `posthog-js`.

- [ ] **Step 4: Run test to verify it passes**
  - Run: `npx vitest run src/lib/__tests__/auth.test.ts` -> Expected: PASS

- [ ] **Step 5: Commit**
  - `git add apps/desktop-mobile/src/ && git commit -m "feat(client): add Supabase PKCE auth, configurable worker client, and Sentry/PostHog"`

#### Task 6: State Triad (TanStack Query + Zustand + Redux) & Documented Forge RPG Math

**Files:**
- Create: `apps/desktop-mobile/src/store/forgeMath.ts`, `apps/desktop-mobile/src/store/rpgSlice.ts`, `apps/desktop-mobile/src/store/uiStore.ts`, `apps/desktop-mobile/src/store/store.ts`, `apps/desktop-mobile/src/hooks/useQuests.ts`, `apps/desktop-mobile/src/hooks/useJobRealtime.ts`
- Test: `apps/desktop-mobile/src/store/__tests__/rpgSlice.test.ts`

- [ ] **Step 1: Write failing unit tests for documented Forge XP curve, GATE CSE subject-to-attribute map, and offline serialized queue**

```ts
it("maps GATE CSE subjects to Forge attributes and computes deterministic rank progression", () => {
  expect(mapSubjectToAttribute("Theory of Computation")).toBe("Mind");
  expect(calculateLevelAndRank(2500).rankTitle).toBe("Apprentice");
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run src/store/__tests__/rpgSlice.test.ts` -> Expected: FAIL

- [ ] **Step 3: Implement `forgeMath.ts`, `rpgSlice.ts`, `uiStore.ts`, `useQuests.ts`, and `useJobRealtime.ts`**
  - Exact XP curve (`xpForLevel(L) = 100 * L * L`), rank ladder (*Initiate -> Apprentice -> Journeyman -> Artisan -> Forgemaster*), GATE CSE mapping (`TOC/OS/CN/DBMS/COA/CD -> Mind`, `Algo/DS/C -> Craft`, `Discrete & Engg Math/Aptitude -> Discipline`).
  - Persisted TanStack Query mutation cache (`scope: { id: 'attempts' }`); reconcile `rpgSlice` from Postgres RPC responses.

- [ ] **Step 4: Run test to verify it passes**
  - Run: `npx vitest run src/store/__tests__/rpgSlice.test.ts` -> Expected: PASS

- [ ] **Step 5: Commit**
  - `git add apps/desktop-mobile/src/ && git commit -m "feat(state): add persisted offline mutation queue, Zustand UI store, and Forge RPG slice"`

#### Task 7: Pen-and-Paper Solve Arena, Roadmap Planner, NAT Gate & M1 Windows Build

**Files:**
- Create: `apps/desktop-mobile/src/features/today/TodayView.tsx`, `apps/desktop-mobile/src/features/roadmap/RoadmapPlanner.tsx`, `apps/desktop-mobile/src/features/solve/PaperSolveArena.tsx`, `apps/desktop-mobile/src/features/boss/WeeklyBossCard.tsx`, `apps/desktop-mobile/src/features/ingest/VideoIngestModal.tsx`
- Test: `apps/desktop-mobile/src/features/solve/__tests__/PaperSolveArena.test.tsx`

- [ ] **Step 1: Write failing UI test for NAT pre-reveal gate, `source_timestamp_sec` jump link, and mistake tag**

```tsx
it("gates NAT solution behind numeric paper answer input and displays lecture timestamp jump", async () => {
  render(<PaperSolveArena question={sampleNatQuestion} />);
  expect(screen.getByRole("button", { name: /jump to 14:02/i })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /check & reveal/i })).toBeDisabled();
  await userEvent.type(screen.getByLabelText(/paper answer/i), "0.5");
  await userEvent.click(screen.getByRole("button", { name: /check & reveal/i }));
  expect(screen.getByText(sampleNatQuestion.solution_md)).toBeVisible();
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run src/features/solve/__tests__/PaperSolveArena.test.tsx` -> Expected: FAIL

- [ ] **Step 3: Implement UI views, Web Audio FX, KaTeX rendering, Roadmap Planner & Ingest Modal**
  - `RoadmapPlanner.tsx`: schedule tomorrow's lectures and attach Colab/local transcripts.
  - `PaperSolveArena.tsx`: Zustand solve timer, KaTeX, NAT tolerance gate, `Calc`/`Concept`/`Formula` mistake tag, and 1-click `source_timestamp_sec` jump link.
  - `TodayView.tsx`: runs `ensure_user_profile()` + `sync_daily_streak()` on mount.

- [ ] **Step 4: Run full Milestone 1 tests & Windows release build**
  - Run: `npx vitest run` & `pytest services/worker-api/tests/` (All PASS)
  - Run: `npm run tauri build -- --target x86_64-pc-windows-msvc` (Windows `.exe`/`.msi` PASS)

- [ ] **Step 5: Commit**
  - `git add apps/desktop-mobile/ && git commit -m "feat(m1): ship Windows GATE XP Farmer with Roadmap, PYQ grounding, and PaperSolveArena"`

---

### Milestone 2: Android `.apk` (NDK + Custom Tabs) & Optional `HKUDS/DeepTutor`

#### Task 8: Android NDK Toolchain, `tauri-plugin-auth-session` & Signed `.apk` Build

**Files:**
- Modify: `apps/desktop-mobile/src-tauri/Cargo.toml`, `apps/desktop-mobile/src-tauri/capabilities/default.json`, `apps/desktop-mobile/src/lib/auth.ts`
- Create: `services/worker-api/app/pipeline/deeptutor.py`

- [ ] **Step 1: Add Android NDK targets & `tauri-plugin-auth-session` (Chrome Custom Tabs PKCE redirect)**
  - Run `rustup target add aarch64-linux-android armv7-linux-androideabi` and `npm run tauri android init`.
  - Wire `tauri-plugin-auth-session` for Android Supabase OAuth redirects and `POST /api/v1/videos/upload` for Android local file uploads.
- [ ] **Step 2: Add optional `deeptutor.py` integration (`--profile m2-deeptutor`)**
  - Connect DeepTutor `/api/v1/question/generate` and Mastery Path endpoints as an optional secondary question generator with automatic fallback to Open Notebook.
- [ ] **Step 3: Build & verify signed Android `.apk`**
  - Run: `npm run tauri android build -- --apk` -> Expected: signed `.apk` installs and completes full OAuth + Solve + Sync flow on Android 9+.
- [ ] **Step 4: Commit**
  - `git add apps/desktop-mobile/ services/worker-api/ && git commit -m "feat(m2): add Android NDK APK build, Custom Tabs auth, and optional DeepTutor profile"`
