/**
 * @file Supabase PKCE bearer token retrieval and sign-in/out helpers.
 */

/** Minimal session slice needed to check JWT expiry before API/SSE calls. */
export interface AuthSessionLike {
  access_token: string;
  expires_at?: number;
}

/** Structural subset of `SupabaseClient` so auth helpers stay easy to mock. */
export interface SupabaseAuthLike {
  auth: {
    getSession(): Promise<{
      data: { session: AuthSessionLike | null };
      error: unknown;
    }>;
    refreshSession(): Promise<{
      data: { session: AuthSessionLike | null };
      error: unknown;
    }>;
  };
}

/** Structural subset for starting an OAuth PKCE flow and signing out. */
export interface SupabaseSignInLike extends SupabaseAuthLike {
  auth: SupabaseAuthLike["auth"] & {
    signInWithOAuth(options: {
      provider: "google" | "github";
      options?: { redirectTo?: string; skipBrowserRedirect?: boolean };
    }): Promise<{ data: { url?: string | null }; error: unknown }>;
    exchangeCodeForSession(code: string): Promise<{ error: unknown }>;
    signOut(): Promise<{ error: unknown }>;
  };
}

// Refresh 60 seconds early so a JWT never expires mid-upload or during SSE connect.
const REFRESH_BUFFER_SECONDS = 60;

/**
 * Return a non-expired Supabase Bearer JWT, refreshing it when close to expiry.
 * Returns `null` when Supabase is unconfigured (preview mode) or no user is signed in.
 */
export async function getValidBearerToken(
  client: SupabaseAuthLike | null,
  nowMs: number = Date.now(),
): Promise<string | null> {
  if (!client) {
    return null;
  }

  const { data, error } = await client.auth.getSession();
  if (error || !data.session) {
    return null;
  }

  const session = data.session;
  const nowSec = Math.floor(nowMs / 1000);
  const expiresSoon =
    typeof session.expires_at === "number" &&
    session.expires_at <= nowSec + REFRESH_BUFFER_SECONDS;

  if (!expiresSoon) {
    return session.access_token;
  }

  const refreshed = await client.auth.refreshSession();
  if (refreshed.error || !refreshed.data.session) {
    return null;
  }
  return refreshed.data.session.access_token;
}

/**
 * Start a PKCE OAuth flow targeting a desktop localhost loopback callback URL.
 * Returns the external browser URL so Tauri can open it via `plugin-opener`.
 */
export async function startPkceLoopbackSignIn(
  client: SupabaseSignInLike,
  provider: "google" | "github",
  redirectTo: string = "http://127.0.0.1:1420/auth/callback",
): Promise<string> {
  const { data, error } = await client.auth.signInWithOAuth({
    provider,
    // Keep skipBrowserRedirect true so Tauri opens the system browser via plugin-opener.
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data.url) {
    throw new Error("Could not generate Supabase PKCE sign-in URL.");
  }
  return data.url;
}

/**
 * Exchange the `?code=...` parameter from a PKCE redirect URL for a session.
 */
export async function handleAuthCallbackUrl(
  client: SupabaseSignInLike,
  callbackUrl: string,
): Promise<void> {
  const parsed = new URL(callbackUrl);
  const code = parsed.searchParams.get("code");
  if (!code) {
    throw new Error("Missing OAuth PKCE authorization code in callback URL.");
  }
  const { error } = await client.auth.exchangeCodeForSession(code);
  if (error) {
    throw new Error("Supabase PKCE code exchange failed.");
  }
}

/** Clear the persisted Supabase session from Tauri Store / localStorage. */
export async function signOutGateUser(client: SupabaseSignInLike | null): Promise<void> {
  if (!client) {
    return;
  }
  await client.auth.signOut();
}
