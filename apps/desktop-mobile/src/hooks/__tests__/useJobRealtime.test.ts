import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { JobProgressPayload } from "@gate/api-client";
import { useJobRealtime } from "../useJobRealtime";

function createFakeSupabase(statusToEmit: string) {
  let changeHandler: ((payload: { new: Record<string, unknown> }) => void) | null = null;
  const removeChannel = vi.fn().mockResolvedValue("ok");
  const channelObj = {
    on: vi.fn((_event, _filter, cb) => {
      changeHandler = cb;
      return channelObj;
    }),
    subscribe: vi.fn((cb: (status: string) => void) => {
      cb(statusToEmit);
      return channelObj;
    }),
  };
  const client = {
    channel: vi.fn(() => channelObj),
    removeChannel,
  };
  return {
    client,
    channelObj,
    removeChannel,
    emit(row: Record<string, unknown>) {
      changeHandler?.({ new: row });
    },
  };
}

describe("useJobRealtime", () => {
  it("subscribes to video_jobs postgres_changes and cleans up on unmount", () => {
    const fake = createFakeSupabase("SUBSCRIBED");
    const onUpdate = vi.fn();

    const { result, unmount } = renderHook(() =>
      useJobRealtime({
        jobId: "job-42",
        supabase: fake.client as never,
        onUpdate,
      }),
    );

    expect(result.current.transport).toBe("realtime");
    expect(fake.channelObj.on).toHaveBeenCalledWith(
      "postgres_changes",
      expect.objectContaining({
        table: "video_jobs",
        filter: "id=eq.job-42",
      }),
      expect.any(Function),
    );

    act(() => {
      fake.emit({
        id: "job-42",
        status: "generating",
        progress: 65,
      });
    });

    expect(onUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ job_id: "job-42", status: "generating", progress: 65 }),
    );
    expect(result.current.latest?.progress).toBe(65);

    unmount();
    expect(fake.removeChannel).toHaveBeenCalledWith(fake.channelObj);
  });

  it("falls back to fetch-SSE when Supabase Realtime is unavailable", async () => {
    const onUpdate = vi.fn();
    const streamJob = vi.fn(
      async (_jobId: string, cb: (payload: JobProgressPayload) => void) => {
        cb({ job_id: "job-99", status: "completed", progress: 100 });
      },
    );

    const { result } = renderHook(() =>
      useJobRealtime({
        jobId: "job-99",
        supabase: null,
        worker: { streamJob },
        onUpdate,
      }),
    );

    await waitFor(() => {
      expect(result.current.transport).toBe("sse");
      expect(result.current.latest?.status).toBe("completed");
    });
    expect(streamJob).toHaveBeenCalledWith(
      "job-99",
      expect.any(Function),
      expect.any(AbortSignal),
    );
    expect(onUpdate).toHaveBeenCalledWith({
      job_id: "job-99",
      status: "completed",
      progress: 100,
    });
  });

  it("falls back to fetch-SSE when Realtime reports CHANNEL_ERROR", async () => {
    const fake = createFakeSupabase("CHANNEL_ERROR");
    const streamJob = vi.fn(
      async (_jobId: string, cb: (payload: JobProgressPayload) => void) => {
        cb({ job_id: "job-7", status: "transcribing", progress: 25 });
      },
    );

    const { result } = renderHook(() =>
      useJobRealtime({
        jobId: "job-7",
        supabase: fake.client as never,
        worker: { streamJob },
      }),
    );

    await waitFor(() => {
      expect(result.current.transport).toBe("sse");
      expect(result.current.latest?.progress).toBe(25);
    });
    expect(fake.removeChannel).toHaveBeenCalledWith(fake.channelObj);
  });
});
