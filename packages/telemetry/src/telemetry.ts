/**
 * @file Optional, lazily loaded Sentry (`@sentry/react`) and PostHog (`posthog-js`) wrappers.
 *
 * Both SDKs are dynamically imported only when their keys are present so local
 * preview builds keep startup bundles small and make zero external network calls.
 */
import { scrubSentryEvent, type ScrubbableSentryEvent } from "./scrubber";

export interface TelemetryConfig {
  sentryDsn?: string;
  posthogKey?: string;
  posthogHost?: string;
  environment?: string;
}

export interface TelemetryStatus {
  sentryEnabled: boolean;
  posthogEnabled: boolean;
}

type SentryCaptureFn = (error: unknown) => unknown;
type PostHogCaptureFn = (name: string, properties?: Record<string, unknown>) => unknown;

// Hold initialized SDK callbacks in module scope; guard against StrictMode double-init.
let sentryCapture: SentryCaptureFn | null = null;
let posthogCapture: PostHogCaptureFn | null = null;

async function enableSentry(dsn: string, environment: string): Promise<void> {
  const Sentry = await import("@sentry/react");
  Sentry.init({
    dsn,
    environment,
    // Scrub auth headers, tokens, and emails before any event leaves the device.
    beforeSend(event) {
      return scrubSentryEvent(event as unknown as ScrubbableSentryEvent) as unknown as typeof event;
    },
  });
  sentryCapture = (error) => Sentry.captureException(error);
}

async function enablePostHog(apiKey: string, apiHost: string): Promise<void> {
  const { default: posthog } = await import("posthog-js");
  posthog.init(apiKey, {
    api_host: apiHost,
    // Disable automatic DOM/URL capture so study notes and OAuth query params never leak.
    autocapture: false,
    capture_pageview: false,
  });
  posthogCapture = (name, properties) => posthog.capture(name, properties);
}

/**
 * Dynamically load and initialize Sentry and PostHog only when keys are configured.
 */
export async function initTelemetry(config: TelemetryConfig): Promise<TelemetryStatus> {
  const dsn = config.sentryDsn?.trim() ?? "";
  const posthogKey = config.posthogKey?.trim() ?? "";
  const tasks: Promise<void>[] = [];

  if (dsn && !sentryCapture) {
    tasks.push(enableSentry(dsn, config.environment ?? "development"));
  }
  if (posthogKey && !posthogCapture) {
    tasks.push(
      enablePostHog(posthogKey, config.posthogHost?.trim() || "https://us.i.posthog.com"),
    );
  }

  if (tasks.length > 0) {
    await Promise.all(tasks);
  }
  return {
    sentryEnabled: sentryCapture !== null,
    posthogEnabled: posthogCapture !== null,
  };
}

/** Capture a product analytics event when PostHog is initialized. */
export function captureEvent(name: string, properties?: Record<string, unknown>): void {
  posthogCapture?.(name, properties);
}

/** Report an error to Sentry when a DSN is configured and initialized. */
export function captureException(error: unknown): void {
  sentryCapture?.(error);
}

/** Reset module state between unit tests. */
export function resetTelemetryForTests(): void {
  sentryCapture = null;
  posthogCapture = null;
}
