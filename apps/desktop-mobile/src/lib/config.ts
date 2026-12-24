/**
 * @file Optional runtime configuration read from Vite env vars.
 * All cloud services stay optional so local preview mode runs with zero keys.
 */

export const WORKER_URL_STORAGE_KEY = "worker_base_url";
// Use 127.0.0.1 instead of localhost to match FastAPI binding and skip IPv6 delays on Windows.
export const DEFAULT_WORKER_BASE_URL = "http://127.0.0.1:8000";

export interface AppRuntimeConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  defaultWorkerBaseUrl: string;
  sentryDsn: string;
  posthogKey: string;
  posthogHost: string;
  sentryEnvironment: string;
}

/** Read optional client env vars with safe empty defaults for preview mode. */
export function readAppRuntimeConfig(): AppRuntimeConfig {
  const env = import.meta.env;
  return {
    supabaseUrl: env.VITE_SUPABASE_URL?.trim() ?? "",
    supabaseAnonKey: env.VITE_SUPABASE_ANON_KEY?.trim() ?? "",
    defaultWorkerBaseUrl: env.VITE_WORKER_BASE_URL?.trim() || DEFAULT_WORKER_BASE_URL,
    sentryDsn: env.VITE_SENTRY_DSN?.trim() ?? "",
    posthogKey: env.VITE_POSTHOG_KEY?.trim() ?? "",
    posthogHost: env.VITE_POSTHOG_HOST?.trim() || "https://us.i.posthog.com",
    sentryEnvironment: env.VITE_SENTRY_ENVIRONMENT?.trim() || "development",
  };
}
