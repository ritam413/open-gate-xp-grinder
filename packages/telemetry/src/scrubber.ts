/**
 * @file Regex PII and secret scrubber applied to Sentry events before upload.
 *
 * Strips Bearer tokens, JWTs (three dot-separated Base64URL segments), common
 * API key prefixes, auth/cookie headers, query secrets, and user email addresses.
 */

const BEARER_REGEX = /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
// Matches three dot-separated Base64URL segments starting with the JSON header prefix `eyJ`.
const JWT_REGEX = /\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\b/g;
// Covers OpenRouter (`sk-or-v1-`), OpenAI (`sk-`), and PostHog (`phc_`) key prefixes.
const API_KEY_REGEX = /\b(?:sk-or-v1-|sk-|phc_)[A-Za-z0-9_-]{8,}\b/gi;
const QUERY_SECRET_REGEX = /([?&](?:access_token|refresh_token|code|token|key)=)[^&\s]+/gi;
// Stored lowercase because HTTP header casing varies across Fetch and browser stacks.
const SENSITIVE_HEADERS = new Set(["authorization", "cookie", "set-cookie", "x-api-key"]);

/** Minimal structural shape matching `@sentry/react` `ErrorEvent`. */
export interface ScrubbableSentryEvent {
  message?: string;
  user?: { id?: string; email?: string; [key: string]: unknown };
  request?: {
    url?: string;
    headers?: Record<string, string>;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

/** Replace Bearer tokens, JWTs, API keys, and query secrets with `[REDACTED]`. */
export function scrubSensitiveText(input: string): string {
  return input
    .replace(BEARER_REGEX, "Bearer [REDACTED]")
    .replace(JWT_REGEX, "[REDACTED]")
    .replace(API_KEY_REGEX, "[REDACTED]")
    .replace(QUERY_SECRET_REGEX, "$1[REDACTED]");
}

/**
 * Strip user email, auth headers, and secret tokens from a Sentry event payload.
 */
export function scrubSentryEvent<T extends ScrubbableSentryEvent>(event: T): T {
  const next: ScrubbableSentryEvent = { ...event };

  if (typeof next.message === "string") {
    next.message = scrubSensitiveText(next.message);
  }

  if (next.user) {
    const safeUser = { ...next.user };
    // Drop email to avoid leaking PII while keeping user.id for crash grouping.
    delete safeUser.email;
    next.user = safeUser;
  }

  if (next.request) {
    const safeRequest = { ...next.request };
    if (typeof safeRequest.url === "string") {
      safeRequest.url = scrubSensitiveText(safeRequest.url);
    }
    if (safeRequest.headers) {
      const safeHeaders: Record<string, string> = {};
      for (const [key, value] of Object.entries(safeRequest.headers)) {
        safeHeaders[key] = SENSITIVE_HEADERS.has(key.toLowerCase())
          ? "[REDACTED]"
          : scrubSensitiveText(value);
      }
      safeRequest.headers = safeHeaders;
    }
    next.request = safeRequest;
  }

  return next as T;
}
