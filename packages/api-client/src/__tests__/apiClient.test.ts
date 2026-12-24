import { describe, expect, it, vi } from "vitest";
import {
  WorkerApiError,
  WorkerClient,
  createGateSupabaseClient,
  createTauriStoreAdapter,
  getValidBearerToken,
  normalizeWorkerBaseUrl,
  parseSseChunk,
  type SupabaseAuthLike,
} from "../index";

describe("@gate/api-client storage & Supabase PKCE", () => {
  it("falls back to an in-memory store outside Tauri and persists keys", async () => {
    const adapter = createTauriStoreAdapter("test-settings.json", {
      isTauri: false,
      webStorage: null,
    });
    await adapter.setItem("worker_base_url", "https://pc.tailnet.ts.net");
    expect(await adapter.getItem("worker_base_url")).toBe("https://pc.tailnet.ts.net");
    await adapter.removeItem("worker_base_url");
    expect(await adapter.getItem("worker_base_url")).toBeNull();
  });

  it("returns null client when Supabase URL or anon key is empty", () => {
    const adapter = createTauriStoreAdapter("empty.json", { isTauri: false, webStorage: null });
    expect(createGateSupabaseClient("", "anon", adapter)).toBeNull();
    expect(createGateSupabaseClient("https://example.supabase.co", "", adapter)).toBeNull();
  });

  it("refreshes an expiring Supabase PKCE session before returning Bearer JWT", async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const mockSupabase: SupabaseAuthLike = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: {
            session: {
              access_token: "stale_jwt",
              expires_at: nowSec + 10,
            },
          },
          error: null,
        }),
        refreshSession: vi.fn().mockResolvedValue({
          data: {
            session: {
              access_token: "fresh_supabase_jwt",
              expires_at: nowSec + 3600,
            },
          },
          error: null,
        }),
      },
    };

    const token = await getValidBearerToken(mockSupabase);
    expect(token).toBe("fresh_supabase_jwt");
    expect(mockSupabase.auth.refreshSession).toHaveBeenCalledTimes(1);
  });

  it("returns null without throwing when Supabase is unconfigured", async () => {
    expect(await getValidBearerToken(null)).toBeNull();
  });
});

describe("@gate/api-client WorkerClient & fetch-SSE", () => {
  it("normalizes worker base URLs and rejects unsafe schemes", () => {
    expect(normalizeWorkerBaseUrl("https://my-pc.ts.net/")).toBe("https://my-pc.ts.net");
    expect(normalizeWorkerBaseUrl("http://127.0.0.1:8000")).toBe("http://127.0.0.1:8000");
    expect(() => normalizeWorkerBaseUrl("javascript:alert(1)")).toThrow(/http/i);
    expect(() => normalizeWorkerBaseUrl("not-a-url")).toThrow(/valid/i);
  });

  it("parses SSE progress events while ignoring keepalive comments", () => {
    const raw = [
      ": keepalive",
      "",
      "event: progress",
      'data: {"job_id":"j1","status":"transcribing","progress":40}',
      "",
      "",
    ].join("\n");

    const parsed = parseSseChunk(raw);
    expect(parsed.events).toHaveLength(1);
    expect(parsed.events[0]).toEqual({
      event: "progress",
      data: { job_id: "j1", status: "transcribing", progress: 40 },
    });
    expect(parsed.remainder).toBe("");

    const partial = parseSseChunk("event: progress\ndata: {\"job_id\":");
    expect(partial.events).toHaveLength(0);
    expect(partial.remainder).toContain("event: progress");
  });

  it("maps network failures to WorkerApiError with worker_offline code", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const client = new WorkerClient({
      getBaseUrl: () => "https://worker.example.ts.net",
      getToken: async () => "jwt_123",
      fetchImpl: fetchMock,
    });

    await expect(client.checkHealth()).rejects.toMatchObject({
      name: "WorkerApiError",
      code: "worker_offline",
    } satisfies Partial<WorkerApiError>);
  });

  it("attaches fresh Bearer JWT to multipart upload and SSE job streaming", async () => {
    const encoder = new TextEncoder();
    const sseBody = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(": keepalive\n\n"));
        controller.enqueue(
          encoder.encode(
            'event: progress\ndata: {"job_id":"job-9","status":"completed","progress":100}\n\n',
          ),
        );
        controller.close();
      },
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ job_id: "job-9", status: "queued" }), {
          status: 202,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(sseBody, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        }),
      );

    const getToken = vi.fn().mockResolvedValue("fresh_jwt");
    const client = new WorkerClient({
      getBaseUrl: () => "https://worker.example.ts.net",
      getToken,
      fetchImpl: fetchMock,
    });

    const file = new File([new Uint8Array([1, 2, 3])], "lec.mp4", { type: "video/mp4" });
    const queued = await client.uploadVideo(file, "Operating Systems", "road-1");
    expect(queued).toEqual({ job_id: "job-9", status: "queued" });

    const seen: unknown[] = [];
    await client.streamJob("job-9", (event) => seen.push(event));
    expect(seen).toEqual([
      { job_id: "job-9", status: "completed", progress: 100 },
    ]);

    const uploadHeaders = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    const sseHeaders = new Headers(fetchMock.mock.calls[1]?.[1]?.headers);
    expect(uploadHeaders.get("Authorization")).toBe("Bearer fresh_jwt");
    expect(sseHeaders.get("Authorization")).toBe("Bearer fresh_jwt");
    expect(getToken).toHaveBeenCalledTimes(2);
  });
});
