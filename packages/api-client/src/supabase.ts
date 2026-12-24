/**
 * @file Optional Supabase JS client factory configured for Tauri PKCE auth.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { KeyValueStorage } from "./storage";

/**
 * Create a Supabase client using PKCE (Proof Key for Code Exchange, a safer
 * OAuth login flow for desktop/mobile apps that avoids exposing secrets).
 *
 * Returns `null` when either `supabaseUrl` or `supabaseAnonKey` is empty so
 * local preview shells and offline tests keep running without cloud credentials.
 */
export function createGateSupabaseClient(
  supabaseUrl: string,
  supabaseAnonKey: string,
  storage: KeyValueStorage,
): SupabaseClient | null {
  const url = supabaseUrl.trim();
  const key = supabaseAnonKey.trim();
  if (!url || !key) {
    return null;
  }

  return createClient(url, key, {
    auth: {
      // Supabase defaults to 'implicit'; PKCE is required for Tauri desktop/mobile redirects.
      flowType: "pkce",
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      storage,
    },
  });
}
