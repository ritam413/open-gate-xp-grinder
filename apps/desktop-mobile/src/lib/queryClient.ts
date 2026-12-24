/**
 * @file TanStack Query v5 client and persisted offline storage adapter (`query-cache.json`).
 *
 * Uses `createTauriStoreAdapter` from `@gate/api-client` so queued offline
 * attempts survive app restarts while avoiding `QuotaExceededError` crashes
 * when falling back to browser `localStorage`.
 */
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { QueryClient } from "@tanstack/react-query";
import type { KeyValueStorage } from "@gate/api-client";
import { queryCacheStorage } from "./clients";

/** Serializes attempt RPC replays so offline submissions keep their original combo order. */
export const ATTEMPTS_MUTATION_SCOPE = { id: "attempts" } as const;

/** Keep cached server rows and paused offline mutations for 24 hours. */
export const QUERY_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Stable TanStack Query keys for all Supabase-backed reads. */
export const queryKeys = {
  profile: ["user-profile"] as const,
  boss: ["active-boss"] as const,
  quests: ["quests"] as const,
  job: (jobId: string) => ["video-job", jobId] as const,
};

function isQuotaExceededError(err: unknown): boolean {
  // Use duck-typing instead of instanceof Error because jsdom DOMException can cross realms.
  if (typeof err !== "object" || err === null) return false;
  const candidate = err as { name?: unknown; code?: unknown };
  if (
    candidate.name === "QuotaExceededError" ||
    candidate.name === "NS_ERROR_DOM_QUOTA_REACHED"
  ) {
    return true;
  }
  return candidate.code === 22 || candidate.code === 1014;
}

/**
 * Wrap any async storage adapter so `localStorage` quota exhaustion warns
 * instead of throwing an unhandled rejection during background persistence.
 */
export function createSafePersisterStorage(storage: KeyValueStorage): KeyValueStorage {
  return {
    getItem: (key) => storage.getItem(key),
    async setItem(key, value) {
      try {
        await storage.setItem(key, value);
      } catch (err) {
        if (isQuotaExceededError(err)) {
          console.warn("[query-cache] Storage quota exceeded; skipping cache write.");
          return;
        }
        throw err;
      }
    },
    removeItem: (key) => storage.removeItem(key),
  };
}

/** Shared QueryClient configured for offline-durable desktop/mobile study sessions. */
export function createGateQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Keep stale data warm across restarts so students can review offline.
        gcTime: QUERY_CACHE_MAX_AGE_MS,
        staleTime: 30_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
      mutations: {
        // Pause mutations when offline so Persister resumes them with fixed client_mutation_id.
        networkMode: "offlineFirst",
        retry: 2,
      },
    },
  });
}

export const queryClient = createGateQueryClient();

export const queryPersister = createAsyncStoragePersister({
  storage: createSafePersisterStorage(queryCacheStorage),
  key: "gate-xp-farmer-query-cache",
});
