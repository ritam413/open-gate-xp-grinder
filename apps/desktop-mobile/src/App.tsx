import { useEffect, useRef, useState } from "react";
import {
  WorkerClient,
  getValidBearerToken,
  handleAuthCallbackUrl,
  signOutGateUser,
  startPkceLoopbackSignIn,
} from "@gate/api-client";
import { calculateLevelAndRank, mapSubjectToAttribute } from "@gate/rpg-engine";
import { captureEvent } from "@gate/telemetry";
import {
  AttributeChip,
  BossHpBar,
  FIERY_OCEAN_COLORS,
  RankBadge,
  XpBar,
} from "@gate/ui";
import { AuthStatusBar } from "./features/auth/AuthStatusBar";
import { WorkerSettingsModal } from "./features/settings/WorkerSettingsModal";
import {
  getActiveWorkerBaseUrl,
  hydrateWorkerBaseUrl,
  saveWorkerBaseUrl,
  supabaseClient,
} from "./lib/clients";

const PREVIEW_XP = 900;
const PREVIEW_SUBJECT = "Operating Systems";

/**
 * Main Tauri 2.0 shell wired to optional Supabase PKCE auth, configurable
 * FastAPI worker settings, and no-op-safe Sentry/PostHog telemetry.
 */
export function App() {
  const [workerUrl, setWorkerUrl] = useState(() => getActiveWorkerBaseUrl());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const handledOAuthCodeRef = useRef(false);

  const progress = calculateLevelAndRank(PREVIEW_XP);
  const attribute = mapSubjectToAttribute(PREVIEW_SUBJECT);

  useEffect(() => {
    // Restore any saved Tailscale/tunnel worker URL from Tauri Store on startup.
    void hydrateWorkerBaseUrl().then(setWorkerUrl);
    if (!supabaseClient) return;

    // Exchange browser/loopback PKCE callback `?code=` once (guards StrictMode double-run).
    const currentUrl = window.location.href;
    if (!handledOAuthCodeRef.current && new URL(currentUrl).searchParams.has("code")) {
      handledOAuthCodeRef.current = true;
      void handleAuthCallbackUrl(supabaseClient, currentUrl)
        .then(() => window.history.replaceState({}, "", window.location.pathname))
        .catch((err) => setAuthMessage(err instanceof Error ? err.message : "Sign-in callback failed."));
    }

    void supabaseClient.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user.email ?? null);
    });
    const { data: subscription } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user.email ?? null);
    });
    return () => subscription.subscription.unsubscribe();
  }, []);

  async function handleSignIn() {
    if (!supabaseClient) return;
    setAuthMessage(null);
    try {
      const url = await startPkceLoopbackSignIn(supabaseClient, "google");
      // Dynamic import keeps browser/test environments working without Tauri IPC globals.
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(url);
      captureEvent("pkce_sign_in_started", { provider: "google" });
    } catch (err) {
      setAuthMessage(err instanceof Error ? err.message : "Could not start sign-in.");
    }
  }

  async function handleSignOut() {
    setAuthMessage(null);
    try {
      await signOutGateUser(supabaseClient);
      setUserEmail(null);
    } catch (err) {
      setAuthMessage(err instanceof Error ? err.message : "Could not sign out.");
    }
  }

  async function handleTestHealth(normalizedUrl: string) {
    const probeClient = new WorkerClient({
      getBaseUrl: () => normalizedUrl,
      getToken: () => getValidBearerToken(supabaseClient),
    });
    const health = await probeClient.checkHealth();
    captureEvent("worker_health_checked", { ok: health.status === "ok" });
    return health;
  }

  async function handleSaveWorkerUrl(normalizedUrl: string) {
    const saved = await saveWorkerBaseUrl(normalizedUrl);
    setWorkerUrl(saved);
    captureEvent("worker_url_saved");
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "2rem",
        background: FIERY_OCEAN_COLORS.voidBg, // Changing this updates the page background color
        color: FIERY_OCEAN_COLORS.textPrimary, // Changing this updates the body text color
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <div style={{ maxWidth: 880, margin: "0 auto", display: "grid", gap: "1.25rem" }}>
        <header
          style={{
            display: "flex", flexWrap: "wrap", justifyContent: "space-between",
            alignItems: "center", gap: "0.75rem", paddingBottom: "1rem",
            borderBottom: `1px solid ${FIERY_OCEAN_COLORS.borderSubtle}`, // Changing this updates the navbar divider border color
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: "1.75rem", letterSpacing: "-0.02em" }}>
              GATE XP Farmer
            </h1>
            <p
              style={{
                margin: "0.25rem 0 0",
                color: FIERY_OCEAN_COLORS.textMuted, // Changing this updates the subtitle text color
                fontSize: "0.9rem",
              }}
            >
              Lv. {progress.level} shell | Worker: {workerUrl}
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem" }}>
            <AuthStatusBar
              supabaseConfigured={Boolean(supabaseClient)}
              userEmail={userEmail}
              onSignIn={() => void handleSignIn()}
              onSignOut={() => void handleSignOut()}
              onOpenSettings={() => setSettingsOpen(true)}
            />
            <RankBadge totalXp={PREVIEW_XP} />
          </div>
        </header>

        {authMessage ? (
          <div
            role="alert"
            style={{
              padding: "0.65rem 0.9rem", borderRadius: 8, fontSize: "0.85rem",
              background: FIERY_OCEAN_COLORS.surfaceDeep, // Changing this updates the alert box background color
              border: `1px solid ${FIERY_OCEAN_COLORS.crimsonDeep}`, // Changing this updates the alert box border color
              color: FIERY_OCEAN_COLORS.strawberryRed, // Changing this updates the alert box text color
            }}
          >
            {authMessage}
          </div>
        ) : null}

        <section
          style={{
            background: FIERY_OCEAN_COLORS.surfaceInk, // Changing this updates the card box background color
            border: `1px solid ${FIERY_OCEAN_COLORS.borderSubtle}`, // Changing this updates the card box border color
            borderRadius: 12, padding: "1.25rem", display: "grid", gap: "1rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
            <AttributeChip attribute={attribute} />
            <span
              style={{
                color: FIERY_OCEAN_COLORS.textMuted, // Changing this updates the card caption text color
                fontSize: "0.875rem",
              }}
            >
              Sample subject: {PREVIEW_SUBJECT}
            </span>
          </div>
          <XpBar totalXp={PREVIEW_XP} comboCount={3} />
          <BossHpBar
            bossName="Deadlock Leviathan (Preview)"
            weekNumber={1}
            weakAttribute={attribute}
            hpRemaining={720}
            hpMax={1000}
          />
        </section>

        <section
          style={{
            background: FIERY_OCEAN_COLORS.surfaceDeep, // Changing this updates the status box background color
            border: `1px dashed ${FIERY_OCEAN_COLORS.borderSubtle}`, // Changing this updates the status box border color
            borderRadius: 12, padding: "1rem 1.25rem", fontSize: "0.9rem", lineHeight: 1.6,
          }}
        >
          <strong>Next up in this shell:</strong>
          <ul style={{ margin: "0.5rem 0 0", paddingLeft: "1.25rem" }}>
            <li>Stage 6: TanStack Query offline queue, Zustand timer/SFX, and Redux RPG sync.</li>
            <li>Stage 7: Pen-and-paper Solve Arena, Mermaid diagrams, and Roadmap Planner.</li>
          </ul>
        </section>
      </div>

      <WorkerSettingsModal
        open={settingsOpen}
        initialUrl={workerUrl}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveWorkerUrl}
        onTestHealth={handleTestHealth}
      />
    </main>
  );
}
