/**
 * @file Persistent key-value storage adapter for Supabase PKCE sessions and app settings.
 *
 * Inside Tauri, WebView cookies and localStorage can be isolated or cleared,
 * so callers inject `tauri-plugin-store` (`load(fileName)`). Outside Tauri,
 * this adapter falls back to `localStorage` or an in-memory `Map` for tests.
 */

/** Async-compatible storage contract accepted by Supabase Auth `storage`. */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/** Minimal structural subset of a Tauri `Store` instance from `@tauri-apps/plugin-store`. */
export interface TauriStoreLike {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<boolean>;
  save(): Promise<void>;
}

/** Options controlling runtime detection and storage fallbacks. */
export interface StoreAdapterOptions {
  /** Override Tauri runtime detection (handy in unit tests). */
  isTauri?: boolean;
  /** Optional loader that returns a Tauri `Store` instance for `fileName`. */
  loadTauriStore?: (fileName: string) => Promise<TauriStoreLike>;
  /** Override browser `localStorage` (pass `null` in tests to force memory fallback). */
  webStorage?: Storage | null;
}

function detectTauriRuntime(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return "__TAURI_INTERNALS__" in window;
}

function resolveWebStorage(override?: Storage | null): Storage | null {
  if (override !== undefined) return override;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    // Private browsing or sandboxed iframes throw SecurityError when reading localStorage.
    return null;
  }
}

/**
 * Create a persistent key-value adapter backed by Tauri Store when available.
 * Falls back to `localStorage` in browsers and an in-memory `Map` in Node tests.
 */
export function createTauriStoreAdapter(
  fileName: string,
  options: StoreAdapterOptions = {},
): KeyValueStorage {
  const isTauri = options.isTauri ?? detectTauriRuntime();
  const webStorage = resolveWebStorage(options.webStorage);
  const memory = new Map<string, string>();
  let storePromise: Promise<TauriStoreLike> | null = null;

  async function getTauriStore(): Promise<TauriStoreLike | null> {
    if (!isTauri || !options.loadTauriStore) {
      return null;
    }
    if (!storePromise) {
      storePromise = options.loadTauriStore(fileName);
    }
    return storePromise;
  }

  return {
    async getItem(key: string): Promise<string | null> {
      const store = await getTauriStore();
      if (store) {
        const value = await store.get<string>(key);
        return typeof value === "string" ? value : null;
      }
      if (webStorage) {
        return webStorage.getItem(key);
      }
      return memory.get(key) ?? null;
    },

    async setItem(key: string, value: string): Promise<void> {
      const store = await getTauriStore();
      if (store) {
        await store.set(key, value);
        // Flush immediately so PKCE verifiers survive a crash or app restart.
        await store.save();
        return;
      }
      if (webStorage) {
        webStorage.setItem(key, value);
        return;
      }
      memory.set(key, value);
    },

    async removeItem(key: string): Promise<void> {
      const store = await getTauriStore();
      if (store) {
        await store.delete(key);
        await store.save();
        return;
      }
      if (webStorage) {
        webStorage.removeItem(key);
        return;
      }
      memory.delete(key);
    },
  };
}
