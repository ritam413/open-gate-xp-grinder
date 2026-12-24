/**
 * @file Typed HTTP + `fetch`-SSE client for the FastAPI worker (`services/worker-api`).
 */
import { parseSseChunk, type JobProgressPayload } from "./sse";
import {
  WorkerApiError,
  normalizeWorkerBaseUrl,
  type TranscriptIngestPayload,
  type VideoIngestPayload,
  type WorkerClientOptions,
  type WorkerHealthResponse,
} from "./workerTypes";

/** Configurable client that attaches fresh Bearer JWTs on every request and SSE stream. */
export class WorkerClient {
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: WorkerClientOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  /** Shared fetch wrapper: validates URL, attaches Bearer JWT, and maps network errors. */
  private async openResponse(path: string, init: RequestInit = {}): Promise<Response> {
    const baseUrl = normalizeWorkerBaseUrl(this.options.getBaseUrl());
    const token = await this.options.getToken();
    const headers = new Headers(init.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    // Skip Content-Type for FormData so fetch adds the multipart boundary itself.
    if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    let response: Response;
    try {
      response = await this.fetchImpl(`${baseUrl}${path}`, { ...init, headers });
    } catch {
      throw new WorkerApiError("Worker is offline or unreachable.", "worker_offline");
    }
    if (!response.ok) {
      throw new WorkerApiError(`Worker returned HTTP ${response.status}.`, "http_error", response.status);
    }
    return response;
  }

  private async requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
    return (await (await this.openResponse(path, init)).json()) as T;
  }

  /** Probe FastAPI `/health` readiness for Whisper, Open Notebook, and OpenRouter. */
  checkHealth(signal?: AbortSignal): Promise<WorkerHealthResponse> {
    return this.requestJson("/health", { method: "GET", signal });
  }

  /** Queue a YouTube URL or allowed local lecture path for transcription and problem generation. */
  ingestVideo(payload: VideoIngestPayload): Promise<{ job_id: string; status: string }> {
    return this.requestJson("/api/v1/videos/ingest", { method: "POST", body: JSON.stringify(payload) });
  }

  /** Upload a local video file over multipart form data for remote worker processing. */
  uploadVideo(file: File, subject: string, roadmapId?: string): Promise<{ job_id: string; status: string }> {
    const form = new FormData();
    form.append("file", file);
    form.append("subject", subject);
    if (roadmapId) form.append("roadmap_id", roadmapId);
    return this.requestJson("/api/v1/videos/upload", { method: "POST", body: form });
  }

  /** Submit pre-transcribed segments (for example from Google Colab T4) directly to Open Notebook. */
  ingestTranscript(payload: TranscriptIngestPayload): Promise<{ job_id: string; status: string }> {
    return this.requestJson("/api/v1/transcripts/ingest", { method: "POST", body: JSON.stringify(payload) });
  }

  /** Request cancellation of a queued or running ingestion job. */
  cancelJob(jobId: string): Promise<{ job_id: string; status: string }> {
    return this.requestJson(`/api/v1/jobs/${encodeURIComponent(jobId)}`, { method: "DELETE" });
  }

  /** Re-run question generation for an existing job without re-transcribing the audio. */
  regenerateJob(jobId: string): Promise<{ job_id: string; status: string }> {
    return this.requestJson(`/api/v1/jobs/${encodeURIComponent(jobId)}/regenerate`, { method: "POST" });
  }

  /** Index official GATE CSE PYQ PDFs from an allowed worker directory into subject notebooks. */
  seedPyqs(pyqDir: string): Promise<Record<string, unknown>> {
    return this.requestJson("/api/v1/pyqs/seed", { method: "POST", body: JSON.stringify({ pyq_dir: pyqDir }) });
  }

  /** Stream job progress events via `fetch`-SSE (supports Bearer JWT headers). */
  async streamJob(
    jobId: string,
    onProgress: (payload: JobProgressPayload) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    const response = await this.openResponse(`/api/v1/jobs/${encodeURIComponent(jobId)}/stream`, {
      headers: { Accept: "text/event-stream" },
      signal,
    });
    if (!response.body) {
      throw new WorkerApiError("SSE stream returned an empty body.", "http_error", response.status);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parsed = parseSseChunk(buffer);
      buffer = parsed.remainder;
      for (const evt of parsed.events) onProgress(evt.data);
    }
  }
}
