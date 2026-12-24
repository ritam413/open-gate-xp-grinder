/**
 * @file Zero-dependency React error boundary wired to optional Sentry capture.
 *
 * Replaces `Sentry.ErrorBoundary` so `@sentry/react` is never pulled into the
 * main app bundle unless a real `SENTRY_DSN` is configured at runtime.
 */
import { Component, type ErrorInfo, type ReactNode } from "react";
import { captureException } from "./telemetry";

export interface TelemetryErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface TelemetryErrorBoundaryState {
  hasError: boolean;
}

/** Catch unexpected render crashes and report them when Sentry is initialized. */
export class TelemetryErrorBoundary extends Component<
  TelemetryErrorBoundaryProps,
  TelemetryErrorBoundaryState
> {
  state: TelemetryErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): TelemetryErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo): void {
    captureException(error);
  }

  render(): ReactNode {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}
