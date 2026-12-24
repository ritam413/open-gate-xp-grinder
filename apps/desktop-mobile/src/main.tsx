import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import "@gate/ui/tokens.css";
import { TelemetryErrorBoundary } from "@gate/telemetry";
import { FIERY_OCEAN_COLORS } from "@gate/ui";
import { App } from "./App";
import { initAppTelemetry } from "./lib/clients";
import { QUERY_CACHE_MAX_AGE_MS, queryClient, queryPersister } from "./lib/queryClient";
import { store } from "./store/store";

// Non-blocking and safe no-op when SENTRY_DSN / POSTHOG_KEY are empty in preview mode.
void initAppTelemetry();

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Missing #root mount element in index.html");
}

createRoot(rootEl).render(
  <StrictMode>
    <TelemetryErrorBoundary
      fallback={
        <div
          style={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            padding: "2rem",
            background: FIERY_OCEAN_COLORS.voidBg, // Changing this updates the crash fallback page background color
            color: FIERY_OCEAN_COLORS.textPrimary, // Changing this updates the crash fallback text color
          }}
        >
          Something went wrong. Please restart GATE XP Farmer.
        </div>
      }
    >
      <Provider store={store}>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{ persister: queryPersister, maxAge: QUERY_CACHE_MAX_AGE_MS }}
        >
          <App />
        </PersistQueryClientProvider>
      </Provider>
    </TelemetryErrorBoundary>
  </StrictMode>,
);
