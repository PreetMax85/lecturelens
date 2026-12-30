import { useEffect, useRef, useState } from "react";
import { streamChat, post } from "./api.js";
import { chatHistory } from "./history.js";

const FAILED = "Something went wrong answering that.";

function load(storageKey) {
  try {
    // A reply still streaming when the page closed never finished, so drop it.
    const parsed = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(parsed)) return [];
    // Conversations saved by the previous version open with a greeting that
    // answers no question, so anything before the first question is dropped.
    const first = parsed.findIndex((m) => m.role === "user");
    return first < 0 ? [] : parsed.slice(first).filter((m) => !m.pending);
  } catch {
    return [];
  }
}

// One conversation: the messages, sending, stopping and retrying. A reply is
// added straight away, marked pending, and filled in as the stream arrives.
export function useChat({ storageKey, path = "/chat/stream" }) {
  const [messages, setMessages] = useState(() => load(storageKey));
  const abortRef = useRef(null);
  const busy = messages.some((m) => m.pending);

  useEffect(() => {
    // Saved once the reply is complete rather than on every streamed piece.
    if (busy) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages));
    } catch {
      // storage full or unavailable - non-fatal, chat just won't persist
    }
  }, [messages, busy, storageKey]);

  async function send(text, previous = messages) {
    const question = text.trim();
    if (!question || busy) return;

    const history = chatHistory(previous);
    const id = `${Date.now()}`;
    const update = (patch) =>
      setMessages((all) => all.map((m) => (m.id === id ? { ...m, ...patch(m) } : m)));
    const settle = (patch) => update(() => ({ pending: false, ...patch }));
    const fail = (content, limited) => settle({ content, sources: [], failed: true, limited });

    setMessages([
      ...previous,
      { role: "user", content: question },
      { id, role: "assistant", content: "", sources: [], pending: true, stage: "searching" },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    let finished = false;
    try {
      await streamChat(
        path,
        { message: question, history },
        (event) => {
          if (event.type === "sources") {
            update(() => ({ sources: event.sources, stage: "writing" }));
          } else if (event.type === "delta") {
            update((m) => ({ content: m.content + event.text }));
          } else if (event.type === "done") {
            finished = true;
            // The final answer replaces the streamed text, since it is the
            // same text plus whatever arrived after the last delta.
            settle({
              content: event.answer,
              sources: event.sources || [],
              unverified: event.citationCheck?.unverified || [],
              answerId: event.answerId,
            });
          } else if (event.type === "error") {
            finished = true;
            // Gemini can cut an answer off partway, so text already shown is
            // taken back rather than left looking complete.
            fail(event.error || FAILED);
          }
        },
        controller.signal
      );
      if (!finished) throw new Error("stream ended without a result");
    } catch (err) {
      if (finished) return;
      if (controller.signal.aborted) settle({ stopped: true });
      // fetch rejects with a TypeError when the request never got through.
      else if (err instanceof TypeError) fail("Couldn't reach the server.");
      else fail(err.serverMessage || FAILED, err.status === 429);
    }
  }

  // Thumbs up or down on an answer; pressing the same one again takes it back.
  function rate(answerId, vote) {
    const set = (value) => setMessages((all) => all.map((m) => (m.answerId === answerId ? { ...m, vote: value } : m)));
    const before = messages.find((m) => m.answerId === answerId)?.vote ?? null;
    const next = before === vote ? null : vote;
    set(next);
    post("/feedback", { answerId, vote: next }).catch((err) => {
      set(before);
      // The server no longer has this answer, after a restart for instance.
      if (err.status === 404) {
        setMessages((all) => all.map((m) => (m.answerId === answerId ? { ...m, answerId: null, unratable: true } : m)));
      }
    });
  }

  // Asks the last question again, in place of the reply that didn't finish.
  function retry() {
    const question = messages.at(-2);
    if (question?.role === "user") send(question.content, messages.slice(0, -2));
  }

  return {
    messages,
    busy,
    send,
    retry,
    rate,
    stop: () => abortRef.current?.abort(),
    clear: () => {
      abortRef.current?.abort();
      setMessages([]);
    },
  };
}
