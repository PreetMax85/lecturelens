import { createSseParser } from "./sse.js";

export const API_BASE = import.meta.env?.VITE_API_URL || "";

export async function post(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
}

// Posts a question to a streaming chat endpoint and hands each server-sent
// event to onEvent as it arrives: "sources", "delta" (a piece of the answer),
// then "done" or "error". Resolves once the stream ends.
export async function streamChat(path, body, onEvent, signal) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  // A rate-limited or rejected request arrives as plain JSON, not an SSE
  // stream, so read the server's message before touching the event parser.
  if (!res.ok) {
    let serverMessage = null;
    try {
      serverMessage = (await res.json())?.error;
    } catch {
      // non-JSON error body - fall through to the status-based error below
    }
    const err = new Error(`HTTP ${res.status}`);
    err.serverMessage = serverMessage;
    err.status = res.status;
    throw err;
  }
  if (!res.body) throw new Error("empty response body");

  const parser = createSseParser((data) => {
    let event;
    try {
      event = JSON.parse(data);
    } catch {
      return; // one malformed event must not kill the stream
    }
    onEvent(event);
  });
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parser.push(decoder.decode(value, { stream: true }));
  }
  parser.push(decoder.decode());
  parser.end();
}
