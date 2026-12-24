/**
 * @file Shared types, error class, and URL validator for the FastAPI worker client.
 */

export type WorkerErrorCode = "worker_offline" | "invalid_url" | "http_error";

/** Typed error distinguishing unreachable workers from HTTP 4xx/5xx responses. */
export class WorkerApiError extends Error {
  constructor(
    message: string,
    public readonly code: WorkerErrorCode,
    public readonly statusCode?: number,
  ) {
    super(message);
    this.name = "WorkerApiError";
  }
}

/** Shape returned by `GET /health` on `services/worker-api`. */
export interface WorkerHealthResponse {
  status: string;
  whisper: { available: boolean; model_size: string };
  open_notebook: { configured: boolean; reachable: boolean; status_code: number | null };
  openrouter_configured: boolean;
  deeptutor: { configured: boolean; reachable: boolean; status_code: number | null };
}

/** Payload sent to `POST /api/v1/videos/ingest`. */
export interface VideoIngestPayload {
  source_type: "youtube" | "local";
  source_uri: string;
  subject: string;
  title?: string;
  roadmap_id?: string | null;
}

/** Payload sent to `POST /api/v1/transcripts/ingest` for Colab/local transcripts. */
export interface TranscriptIngestPayload {
  subject: string;
  title?: string;
  segments_json: Array<Record<string, unknown>>;
  detected_language?: string;
  roadmap_id?: string | null;
  source_uri?: string | null;
}

/** Dynamic URL/token providers so one client stays valid across URL edits and JWT refreshes. */
export interface WorkerClientOptions {
  getBaseUrl: () => string;
  getToken: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
}

/** Trim trailing slashes and allow only `http:` or `https:` worker endpoints. */
export function normalizeWorkerBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new WorkerApiError(
      "Enter a valid worker URL (for example http://127.0.0.1:8000).",
      "invalid_url",
    );
  }
  // Block javascript:/file: schemes that could arrive from tampered persisted settings.
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new WorkerApiError("Worker URL must start with http:// or https://.", "invalid_url");
  }
  return trimmed.replace(/\/+$/, "");
}
