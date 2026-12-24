import { beforeEach, describe, expect, it, vi } from "vitest";

const { sentryInit, sentryCaptureException, posthogInit, posthogCapture } = vi.hoisted(() => ({
  sentryInit: vi.fn(),
  sentryCaptureException: vi.fn(),
  posthogInit: vi.fn(),
  posthogCapture: vi.fn(),
}));

vi.mock("@sentry/react", () => ({
  init: sentryInit,
  captureException: sentryCaptureException,
}));

vi.mock("posthog-js", () => ({
  default: {
    init: posthogInit,
    capture: posthogCapture,
  },
}));

import {
  captureEvent,
  captureException,
  initTelemetry,
  resetTelemetryForTests,
  scrubSensitiveText,
  scrubSentryEvent,
} from "../index";

describe("@gate/telemetry scrubber & optional SDK init", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetTelemetryForTests();
  });

  it("scrubs Bearer tokens, JWTs, OpenRouter keys, and user emails from Sentry events", () => {
    const raw = "Authorization: Bearer eyJabc.def.ghi key=sk-or-v1-1234567890abcdef";
    const cleaned = scrubSensitiveText(raw);
    expect(cleaned).not.toContain("eyJabc");
    expect(cleaned).not.toContain("sk-or-v1-1234567890abcdef");
    expect(cleaned).toContain("[REDACTED]");

    const event = scrubSentryEvent({
      message: raw,
      user: { id: "u-1", email: "student@example.com" },
      request: {
        headers: {
          Authorization: "Bearer super_secret_token",
          Cookie: "sb=123",
          Accept: "application/json",
        },
        url: "https://worker.example.ts.net/api?access_token=abc123",
      },
    });

    expect(event.user?.email).toBeUndefined();
    expect(event.user?.id).toBe("u-1");
    expect(event.request?.headers?.Authorization).toBe("[REDACTED]");
    expect(event.request?.headers?.Cookie).toBe("[REDACTED]");
    expect(event.request?.headers?.Accept).toBe("application/json");
    expect(event.request?.url).not.toContain("abc123");
    expect(event.message).not.toContain("eyJabc");
  });

  it("stays a safe no-op without loading SDKs when keys are empty", async () => {
    const status = await initTelemetry({ sentryDsn: "", posthogKey: "" });
    expect(status).toEqual({ sentryEnabled: false, posthogEnabled: false });
    captureEvent("attempt_rated", { rating: "easy" });
    captureException(new Error("preview error"));
    expect(sentryInit).not.toHaveBeenCalled();
    expect(posthogInit).not.toHaveBeenCalled();
    expect(posthogCapture).not.toHaveBeenCalled();
    expect(sentryCaptureException).not.toHaveBeenCalled();
  });

  it("lazily initializes Sentry and PostHog with scrubbing when keys are provided", async () => {
    const status = await initTelemetry({
      sentryDsn: "https://public@example.ingest.sentry.io/1",
      posthogKey: "phc_test_key",
      posthogHost: "https://us.i.posthog.com",
      environment: "development",
    });

    expect(status).toEqual({ sentryEnabled: true, posthogEnabled: true });
    expect(sentryInit).toHaveBeenCalledTimes(1);
    expect(posthogInit).toHaveBeenCalledWith("phc_test_key", {
      api_host: "https://us.i.posthog.com",
      autocapture: false,
      capture_pageview: false,
    });

    captureEvent("worker_health_checked", { ok: true });
    captureException(new Error("boom"));
    expect(posthogCapture).toHaveBeenCalledWith("worker_health_checked", { ok: true });
    expect(sentryCaptureException).toHaveBeenCalledTimes(1);
  });
});
