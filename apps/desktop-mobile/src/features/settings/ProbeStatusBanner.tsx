import type { WorkerHealthResponse } from "@gate/api-client";
import { FIERY_OCEAN_COLORS } from "@gate/ui";
import { CheckCircle2, WifiOff } from "lucide-react";

export type ProbeState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "online"; health: WorkerHealthResponse }
  | { kind: "error"; message: string };

/** Displays worker `/health` probe success or offline/validation errors. */
export function ProbeStatusBanner({ probe }: { probe: ProbeState }) {
  if (probe.kind === "online") {
    return (
      <div
        style={{
          padding: "0.65rem 0.75rem",
          borderRadius: 8,
          fontSize: "0.85rem",
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          background: FIERY_OCEAN_COLORS.surfaceDeep, // Changing this updates the health status box background color
          border: `1px solid ${FIERY_OCEAN_COLORS.emerald}`, // Changing this updates the online status box border color
          color: FIERY_OCEAN_COLORS.emerald, // Changing this updates the online status text color
        }}
      >
        <CheckCircle2 size={16} />
        Worker online (Whisper: {probe.health.whisper.available ? "ready" : "missing"}, Open
        Notebook: {probe.health.open_notebook.reachable ? "up" : "offline"})
      </div>
    );
  }

  if (probe.kind === "error") {
    return (
      <div
        role="alert"
        style={{
          padding: "0.65rem 0.75rem",
          borderRadius: 8,
          fontSize: "0.85rem",
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          background: FIERY_OCEAN_COLORS.surfaceDeep, // Changing this updates the error status box background color
          border: `1px solid ${FIERY_OCEAN_COLORS.crimsonDeep}`, // Changing this updates the error status box border color
          color: FIERY_OCEAN_COLORS.strawberryRed, // Changing this updates the error status text color
        }}
      >
        <WifiOff size={16} />
        {probe.message}
      </div>
    );
  }

  return null;
}
