/**
 * @file Parser for FastAPI `fetch`-SSE (Server-Sent Events) progress streams.
 *
 * We use `fetch` instead of native `EventSource` because `EventSource` cannot
 * send custom `Authorization: Bearer <jwt>` headers required by the worker.
 */

/** Event payload emitted by `GET /api/v1/jobs/{job_id}/stream`. */
export interface JobProgressPayload {
  job_id: string;
  status: string;
  progress: number;
  error_message?: string | null;
}

/** Single parsed SSE event frame. */
export interface ParsedSseEvent {
  event: string;
  data: JobProgressPayload;
}

/** Result of parsing an incoming SSE text buffer. */
export interface ParseSseResult {
  events: ParsedSseEvent[];
  remainder: string;
}

function parseFrame(frame: string): ParsedSseEvent | null {
  let eventName = "message";
  const dataLines: string[] = [];

  for (const rawLine of frame.split("\n")) {
    const line = rawLine.trimEnd();
    // Skip empty lines and `: keepalive` comment pings emitted every 25 seconds.
    if (!line || line.startsWith(":")) {
      continue;
    }
    if (line.startsWith("event:")) {
      eventName = line.slice("event:".length).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice("data:".length).trim());
    }
  }

  if (dataLines.length === 0) {
    return null;
  }

  try {
    const parsed = JSON.parse(dataLines.join("\n")) as JobProgressPayload;
    return { event: eventName, data: parsed };
  } catch {
    // Drop malformed frames from interrupted proxies instead of killing the stream.
    return null;
  }
}

/**
 * Parse complete `\n\n`-delimited SSE frames and return any trailing partial chunk.
 */
export function parseSseChunk(buffer: string): ParseSseResult {
  // Normalize CRLF line endings sent by Windows servers or HTTP proxies.
  const normalized = buffer.replace(/\r\n/g, "\n");
  const blocks = normalized.split("\n\n");
  const remainder = blocks.pop() ?? "";
  const events: ParsedSseEvent[] = [];

  for (const block of blocks) {
    const parsed = parseFrame(block);
    if (parsed) {
      events.push(parsed);
    }
  }

  return { events, remainder };
}
