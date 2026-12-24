import { useEffect, useId, useState } from "react";
import {
  WorkerApiError,
  normalizeWorkerBaseUrl,
  type WorkerHealthResponse,
} from "@gate/api-client";
import { FIERY_OCEAN_COLORS } from "@gate/ui";
import { Server, X } from "lucide-react";
import { useModalFocus } from "../../hooks/useModalFocus";
import { ProbeStatusBanner, type ProbeState } from "./ProbeStatusBanner";

export interface WorkerSettingsModalProps {
  open: boolean;
  initialUrl: string;
  onClose: () => void;
  onSave: (normalizedUrl: string) => Promise<void>;
  onTestHealth: (normalizedUrl: string) => Promise<WorkerHealthResponse>;
}

/**
 * Modal for configuring the FastAPI worker URL (localhost, Tailscale MagicDNS,
 * or Cloudflare Tunnel) and running a live `/health` readiness check.
 */
export function WorkerSettingsModal({ open, initialUrl, onClose, onSave, onTestHealth }: WorkerSettingsModalProps) {
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [probe, setProbe] = useState<ProbeState>({ kind: "idle" });
  const [saving, setSaving] = useState(false);
  const titleId = useId();
  const inputId = useId();
  const { containerRef, initialFocusRef } = useModalFocus({ open, onClose });

  useEffect(() => {
    if (open) {
      setUrlInput(initialUrl);
      setProbe({ kind: "idle" });
    }
  }, [open, initialUrl]);

  if (!open) return null;

  function parseInput(): string | null {
    try {
      return normalizeWorkerBaseUrl(urlInput);
    } catch (err) {
      setProbe({
        kind: "error",
        message: err instanceof Error ? err.message : "Invalid worker URL.",
      });
      return null;
    }
  }

  async function handleTest() {
    const normalized = parseInput();
    if (!normalized) return;
    setProbe({ kind: "checking" });
    try {
      setProbe({ kind: "online", health: await onTestHealth(normalized) });
    } catch (err) {
      const isOffline = err instanceof WorkerApiError && err.code === "worker_offline";
      const message = isOffline
        ? "Worker offline. Check FastAPI is running and your Tailscale/tunnel URL is reachable."
        : err instanceof Error
          ? err.message
          : "Health check failed.";
      setProbe({ kind: "error", message });
    }
  }

  async function handleSave() {
    const normalized = parseInput();
    if (!normalized) return;
    setSaving(true);
    try {
      await onSave(normalized);
      onClose();
    } catch (err) {
      setProbe({ kind: "error", message: err instanceof Error ? err.message : "Could not save worker URL." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      style={{
        position: "fixed", inset: 0, zIndex: 50,
        display: "grid", placeItems: "center", padding: "1rem",
        background: "rgba(11, 9, 10, 0.82)", // Changing this updates the modal backdrop overlay color
      }}
    >
      <div
        ref={containerRef}
        style={{
          width: "100%", maxWidth: 480, borderRadius: 14, padding: "1.25rem",
          background: FIERY_OCEAN_COLORS.surfaceInk, // Changing this updates the settings modal box background color
          border: `1px solid ${FIERY_OCEAN_COLORS.borderSubtle}`, // Changing this updates the settings modal box border color
          color: FIERY_OCEAN_COLORS.textPrimary, // Changing this updates the modal text color
          display: "grid", gap: "1rem",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 id={titleId} style={{ margin: 0, fontSize: "1.1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Server size={18} color={FIERY_OCEAN_COLORS.turquoise} /> {/* Changing this updates the modal title icon color */}
            Worker Connection
          </h2>
          <button
            type="button"
            aria-label="Close worker settings"
            onClick={onClose}
            style={{
              background: "transparent", border: "none", cursor: "pointer", padding: 4,
              color: FIERY_OCEAN_COLORS.textMuted, // Changing this updates the modal close icon color
            }}
          >
            <X size={18} />
          </button>
        </div>

        <label htmlFor={inputId} style={{ display: "grid", gap: "0.4rem", fontSize: "0.875rem" }}>
          <span style={{ color: FIERY_OCEAN_COLORS.textMuted /* Changing this updates the worker URL input label text color */ }}>
            Worker Base URL
          </span>
          <input
            ref={initialFocusRef}
            id={inputId}
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://your-pc.tailnet.ts.net"
            style={{
              width: "100%", boxSizing: "border-box", borderRadius: 8, padding: "0.6rem 0.75rem",
              background: FIERY_OCEAN_COLORS.surfaceDeep, // Changing this updates the worker URL input background color
              border: `1px solid ${FIERY_OCEAN_COLORS.borderSubtle}`, // Changing this updates the worker URL input border color
              color: FIERY_OCEAN_COLORS.textPrimary, // Changing this updates the worker URL input text color
              fontSize: "0.9rem",
            }}
          />
        </label>

        <ProbeStatusBanner probe={probe} />

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem" }}>
          <button
            type="button"
            onClick={handleTest}
            disabled={probe.kind === "checking"}
            style={{
              padding: "0.55rem 0.9rem", borderRadius: 8, cursor: "pointer", fontWeight: 600, fontSize: "0.85rem",
              background: FIERY_OCEAN_COLORS.surfaceDeep, // Changing this updates the test button background color
              border: `1px solid ${FIERY_OCEAN_COLORS.cobalt}`, // Changing this updates the test button border color
              color: FIERY_OCEAN_COLORS.textPrimary, // Changing this updates the test button text color
            }}
          >
            {probe.kind === "checking" ? "Testing..." : "Test Connection"}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            style={{
              padding: "0.55rem 0.95rem", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: "0.85rem", border: "none",
              background: FIERY_OCEAN_COLORS.turquoise, // Changing this updates the save button background color
              color: FIERY_OCEAN_COLORS.voidBg, // Changing this updates the save button text color
            }}
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </div>
    </div>
  );
}
