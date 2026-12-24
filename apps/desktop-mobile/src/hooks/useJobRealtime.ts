/**
 * @file Job progress hook: Supabase Realtime on `video_jobs` with `fetch`-SSE fallback.
 *
 * Subscribes only to `public.video_jobs` (never `video_transcripts`) so WebSocket
 * payloads stay tiny. Falls back to FastAPI's `fetch`-SSE when unconfigured or failing.
 */
import { useEffect, useRef, useState } from "react";
import type { JobProgressPayload } from "@gate/api-client";
import { supabaseClient, workerClient } from "../lib/clients";

interface RealtimeChannelLike {
  on(event: string, filter: Record<string, unknown>, cb: (p: { new: Record<string, unknown> }) => void): RealtimeChannelLike;
  subscribe(cb: (status: string) => void): RealtimeChannelLike;
}
export interface SupabaseRealtimeLike {
  channel(name: string): RealtimeChannelLike;
  removeChannel(channel: RealtimeChannelLike): Promise<unknown>;
}
export interface WorkerStreamLike {
  streamJob(jobId: string, onProgress: (payload: JobProgressPayload) => void, signal?: AbortSignal): Promise<void>;
}
export type JobTransport = "idle" | "realtime" | "sse";
export interface UseJobRealtimeOptions {
  jobId: string | null;
  supabase?: SupabaseRealtimeLike | null;
  worker?: WorkerStreamLike;
  onUpdate?: (payload: JobProgressPayload) => void;
}

function normalizeJobRow(row: Record<string, unknown>, fallbackId: string): JobProgressPayload {
  return {
    job_id: typeof row.id === "string" ? row.id : fallbackId,
    status: typeof row.status === "string" ? row.status : "unknown",
    progress: typeof row.progress === "number" ? row.progress : 0,
    error_message: typeof row.error_message === "string" ? row.error_message : null,
  };
}

/** Subscribe to progress updates for one lecture ingestion job with automatic SSE fallback. */
export function useJobRealtime({
  jobId,
  supabase = supabaseClient as unknown as SupabaseRealtimeLike | null,
  worker = workerClient,
  onUpdate,
}: UseJobRealtimeOptions) {
  const [transport, setTransport] = useState<JobTransport>("idle");
  const [latest, setLatest] = useState<JobProgressPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;
  // Keep worker in a ref so inline `{ streamJob }` literals never trigger reconnect loops.
  const workerRef = useRef(worker);
  workerRef.current = worker;

  useEffect(() => {
    if (!jobId) {
      setTransport("idle"); setLatest(null); setError(null);
      return;
    }

    let cancelled = false;
    let sseStarted = false;
    let activeChannel: RealtimeChannelLike | null = null;
    const sseAbort = new AbortController();

    const emit = (payload: JobProgressPayload) => {
      if (cancelled) return;
      setLatest(payload);
      onUpdateRef.current?.(payload);
    };

    const startSseFallback = () => {
      if (cancelled || sseStarted) return;
      sseStarted = true;
      setTransport("sse");
      void workerRef.current.streamJob(jobId, emit, sseAbort.signal).catch((err) => {
        if (!cancelled && !sseAbort.signal.aborted) {
          setError(err instanceof Error ? err.message : "Lost job progress stream.");
        }
      });
    };

    if (!supabase) {
      startSseFallback();
    } else {
      setTransport("realtime");
      const channel = supabase.channel(`video-job-${jobId}`);
      // Assign before .subscribe() so synchronous CHANNEL_ERROR callbacks can still remove the channel.
      activeChannel = channel;
      channel
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "video_jobs", filter: `id=eq.${jobId}` },
          (payload) => emit(normalizeJobRow(payload.new, jobId)),
        )
        .subscribe((status) => {
          if (cancelled) return;
          if (status === "SUBSCRIBED") {
            setTransport("realtime");
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            if (activeChannel) {
              const failed = activeChannel;
              activeChannel = null;
              void supabase.removeChannel(failed);
            }
            startSseFallback();
          }
        });
    }

    return () => {
      cancelled = true;
      sseAbort.abort();
      if (supabase && activeChannel) void supabase.removeChannel(activeChannel);
    };
  }, [jobId, supabase]);

  return { transport, latest, error };
}
