/**
 * @file App-level singleton adapters for Tauri Store, Supabase PKCE, WorkerClient, and telemetry.
 */
import {
  WorkerClient,
  createGateSupabaseClient,
  createTauriStoreAdapter,
  getValidBearerToken,
  normalizeWorkerBaseUrl,
  type TauriStoreLike,
} from "@gate/api-client";
import { initTelemetry, type TelemetryStatus } from "@gate/telemetry";
import { WORKER_URL_STORAGE_KEY, readAppRuntimeConfig } from "./config";

const runtimeConfig = readAppRuntimeConfig();

// Lazy-import Tauri's store plugin so plain browser previews and Vitest jsdom still load cleanly.
async function loadPluginStore(fileName: string): Promise<TauriStoreLike> {
  const { load } = await import("@tauri-apps/plugin-store");
  return load(fileName);
}

/** Persistent store for Supabase PKCE tokens (isolated from WebView cookies). */
export const authStorage = createTauriStoreAdapter("auth.json", {
  loadTauriStore: loadPluginStore,
});

/** Persistent store for user-editable desktop settings such as `worker_base_url`. */
export const settingsStorage = createTauriStoreAdapter("settings.json", {
  loadTauriStore: loadPluginStore,
});

/** Persistent store for TanStack Query's offline cache and queued attempt mutations. */
export const queryCacheStorage = createTauriStoreAdapter("query-cache.json", {
  loadTauriStore: loadPluginStore,
});

/** Returns `null` when Supabase env vars are blank (local preview mode). */
export const supabaseClient = createGateSupabaseClient(
  runtimeConfig.supabaseUrl,
  runtimeConfig.supabaseAnonKey,
  authStorage,
);

let activeWorkerBaseUrl = runtimeConfig.defaultWorkerBaseUrl;

/** Return the currently active FastAPI worker URL held in memory. */
export function getActiveWorkerBaseUrl(): string {
  return activeWorkerBaseUrl;
}

/** Load any saved `worker_base_url` from Tauri Store / localStorage at startup. */
export async function hydrateWorkerBaseUrl(): Promise<string> {
  const saved = await settingsStorage.getItem(WORKER_URL_STORAGE_KEY);
  if (saved) {
    try {
      activeWorkerBaseUrl = normalizeWorkerBaseUrl(saved);
    } catch {
      // Ignore corrupt saved URLs and fall back to default config.
    }
  }
  return activeWorkerBaseUrl;
}

/** Validate, update in memory, and persist the configured FastAPI worker URL. */
export async function saveWorkerBaseUrl(rawUrl: string): Promise<string> {
  const normalized = normalizeWorkerBaseUrl(rawUrl);
  activeWorkerBaseUrl = normalized;
  await settingsStorage.setItem(WORKER_URL_STORAGE_KEY, normalized);
  return normalized;
}

/**
 * Singleton worker HTTP + `fetch`-SSE client. Uses getter callbacks so edited
 * worker URLs and refreshed PKCE Bearer JWTs take effect without rebuilding it.
 */
export const workerClient = new WorkerClient({
  getBaseUrl: getActiveWorkerBaseUrl,
  getToken: () => getValidBearerToken(supabaseClient),
});

/** Initialize Sentry and PostHog lazily only when keys exist in the environment. */
export function initAppTelemetry(): Promise<TelemetryStatus> {
  return initTelemetry({
    sentryDsn: runtimeConfig.sentryDsn,
    posthogKey: runtimeConfig.posthogKey,
    posthogHost: runtimeConfig.posthogHost,
    environment: runtimeConfig.sentryEnvironment,
  });
}
