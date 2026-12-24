/**
 * @file Optional Sentry (`@sentry/react`) and PostHog (`posthog-js`) wrappers.
 *
 * When DSN or API keys are empty (local preview mode / unit tests), every
 * function stays a safe no-op so no external network calls are made.
 */
import * as Sentry from "@sentry/react";
import posthog from "posthog-js";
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

// Module flags guard against double-init under React StrictMode dev remounts.
let sentryEnabled = false;
let posthogEnabled = false;

/**
 * Initialize Sentry and PostHog only when their corresponding keys are present.
 */
export function initTelemetry(config: TelemetryConfig): TelemetryStatus {
  const dsn = config.sentryDsn?.trim() ?? "";
  const posthogKey = config.posthogKey?.trim() ?? "";

  if (dsn && !sentryEnabled) {
    Sentry.init({
      dsn,
      environment: config.environment ?? "development",
      // Scrub auth headers, tokens, and emails before any event leaves the device.
      beforeSend(event) {
        return scrubSentryEvent(event as unknown as ScrubbableSentryEvent) as unknown as typeof event;
      },
    });
    sentryEnabled = true;
  }

  if (posthogKey && !posthogEnabled) {
    posthog.init(posthogKey, {
      api_host: config.posthogHost?.trim() || "https://us.i.posthog.com",
      // Disable automatic DOM/URL capture so study notes and OAuth query params never leak.
      autocapture: false,
      capture_pageview: false,
    });
    posthogEnabled = true;
  }

  return { sentryEnabled, posthogEnabled };
}

/** Capture a product analytics event when PostHog is enabled. */
export function captureEvent(name: string, properties?: Record<string, unknown>): void {
  if (!posthogEnabled) {
    return;
  }
  posthog.capture(name, properties);
}

/** Report an error to Sentry when a DSN is configured. */
export function captureException(error: unknown): void {
  if (!sentryEnabled) {
    return;
  }
  Sentry.captureException(error);
}

/** Re-export Sentry's React ErrorBoundary for top-level crash containment. */
export const TelemetryErrorBoundary = Sentry.ErrorBoundary;

/** Reset module flags between unit tests. */
export function resetTelemetryForTests(): void {
  sentryEnabled = false;
  posthogEnabled = false;
}
