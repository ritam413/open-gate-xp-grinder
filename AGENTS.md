File & Function Size Caps (Stop Giant Unreadable Files):
Utilities/helpers <= 120 lines, React components <= 180 lines, pages/containers <= 250 lines. If a file crosses the cap, extract hooks (hooks/useX.ts), pure logic (lib/), or subcomponents before adding more JSX.
Zero Inline Raw SVG Blobs in Feature/UI Files:
Never embed raw <svg><path d="..."/></svg> artwork or icons inside feature/page/component .tsx files. Use lucide-react for standard UI icons, Mermaid for dynamic GATE question diagrams, or place .svg files inside an assets/ folder (e.g. packages/assets/src/ or src/assets/), export them from an index.ts barrel file, and import them where used.
Zustand Store Placement Rule (No Same-File Store + Consumer):
Never call create(...) inside a component/feature file and consume it in that same file:
Single-component UI state -> useState / useReducer.
App-wide / cross-component client state -> define once under src/store/ (e.g. src/store/uiStore.ts) with typed slices and consume via narrow selectors useUiStore((s) => s.field) (or useShallow for multi-field picks).
Server data -> TanStack Query only, never mirrored into Zustand.
Post-Edit Simplicity Check (Before Saying "Done"):
Run /ponytail-review (or /karpathy-guidelines: "Could 200 lines be 50? Can any wrapper or unrequested config be deleted?") + ensure every changed line traces directly to the request.
Post-Feature Review Prompt (Mandatory After Big Features / Stages):
After implementing any major feature or multi-file stage, ALWAYS explicitly ask the user if they want to run the post-feature cleanup & architecture review step before moving on — recommending the matching slash commands: /ponytail-review, /karpathy-guidelines, /clean-code, /fractal-architecture (plus /olakunlevpn-react-skills, /vercel-composition-patterns, and /vercel-react-best-practices for React/UI work).
Code Commenting & Documentation Rules:
- Small changes -> add brief inline comments explaining *why* it changed or why a non-obvious check/constant exists (never narrate *what* the code already says).
- Big features / multi-file stages -> run the full documentation pipeline: /code-quality-docs -> /code-documenter -> /docs-guard (plus /codebase-onboarding if module boundaries or entry points changed), and ask the user before running if it touches many untouched files.
- Comment Voice & Plain-English Rule (/humanizer): Always apply /humanizer when writing comments or docs so there is zero AI fluff or robotic phrasing. Write in plain, conversational English, verify exact technical terms against official docs (or `docs/stack/`), and pair technical terms with a short 8–10 word plain-English description so anyone reading the repo can follow along.
- Searchable UI Color Commenting Rule: Whenever styling a page, navbar, card/box, button, input, or text element (in CSS, HTML, token maps, or JSX styles), add an inline comment right next to each color value or token stating which UI surface it changes (e.g., `// Changing this updates the page background color`, `// Changing this updates the card box background and border`, `// Changing this updates the navbar background color`, `// Changing this updates the body text color`). Keep labels consistent so anyone can search for `"page background"`, `"navbar"`, `"box"`, or `"text color"` and jump straight to the color.

Monorepo & Workspace Package Boundaries:
- Reuse shared workspace packages instead of duplicating logic inside `apps/desktop-mobile/src/`: `@gate/rpg-engine` (XP curve, rank ladder, subject mapper, preview Boss damage, `gradeNatAnswer`), `@gate/ui` (Fiery Ocean tokens and shared RPG primitives), `@gate/api-client` (`createTauriStoreAdapter`, optional Supabase PKCE client, Bearer JWT refresh, `parseSseChunk`, `WorkerClient`), and `@gate/telemetry` (regex PII scrubber and no-op-safe Sentry/PostHog wrappers).
- Never create `apps/desktop-mobile/src/store/forgeMath.ts`; import RPG math directly from `@gate/rpg-engine`.

State Triad Rules (`apps/desktop-mobile`):
- Installed packages: `@tanstack/react-query`, `@tanstack/query-async-storage-persister`, `@tanstack/react-query-persist-client`, `zustand`, `@reduxjs/toolkit`, and `react-redux`.
- Persist TanStack Query's offline mutation queue (`scope: { id: 'attempts' }`) through `createTauriStoreAdapter("query-cache.json", ...)` from `@gate/api-client`.
- Keep Zustand strictly under `src/store/uiStore.ts` (ephemeral 60fps timer, SFX, confetti, theme) and consume via narrow selectors. Keep Redux Toolkit under `src/store/rpgSlice.ts` strictly for deterministic RPG presentation reconciled from Postgres RPC responses.

Question Types & Build Environment Constraints:
- Backend and DB allow `nat`, solve-required `mcq` (enforcing `options_json` JSON array with `>= 2` options), `derivation`, and `proof`, plus optional `diagram_mermaid` rendered via Mermaid.
- Supabase, Sentry, and PostHog MUST stay optional (safe no-ops when env vars are blank) so local preview mode and unit tests run with zero cloud keys.
- Open Notebook runs natively on Windows without Docker (`docs/guides/open-notebook-native-windows.md`), and Windows `.exe`/`.msi` installers build in GitHub Actions `windows-latest` (`.github/workflows/build-windows.yml`) so low-disk/8 GB hosts need no local Rust/MSVC.
- Keep `*.tsbuildinfo` gitignored across all TypeScript packages.