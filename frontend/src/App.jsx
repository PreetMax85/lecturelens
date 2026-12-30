import { useCallback, useEffect, useRef, useState } from "react";
import CourseHeader from "./CourseHeader.jsx";
import Reply from "./Reply.jsx";
import SourcePanel from "./SourcePanel.jsx";
import { useChat } from "./useChat.js";
import { useServerStatus } from "./useServerStatus.js";

const GREETING = "Hi! Ask me anything about the course — what was covered, or when a topic was taught.";

// Progress for screen readers. A failed reply is its own alert.
function announcement(last) {
  if (last?.role !== "assistant" || last.failed) return "";
  if (last.pending) return "Answering…";
  return last.stopped ? "Answer stopped." : "Answer ready.";
}

export default function App() {
  const { messages, busy, send, retry, stop, clear } = useChat({ storageKey: "lecturelens_chat_history" });
  const [input, setInput] = useState("");
  const [source, setSource] = useState(null);
  const serverStatus = useServerStatus();
  const bottomRef = useRef(null);
  const listRef = useRef(null);
  const closeSource = useCallback(() => setSource(null), []);

  useEffect(() => {
    // Follow a streaming answer only if the reader is already at the bottom,
    // so scrolling up to reread is not undone by the next words.
    const list = listRef.current;
    const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 150;
    if (!busy || nearBottom) bottomRef.current?.scrollIntoView({ behavior: busy ? "auto" : "smooth" });
  }, [messages, busy]);

  function submit() {
    if (!input.trim() || busy) return;
    send(input);
    setInput("");
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <CourseHeader />
        <button
          className="clear-chat-btn"
          onClick={() => {
            clear();
            setSource(null);
          }}
        >
          Clear chat
        </button>
      </aside>

      <main className="main-panel">
        {serverStatus === "waking" && (
          <div className="server-banner" role="status">
            Waking up the server. The free hosting tier sleeps when idle, so the first load can take up to a
            minute. You can type your question meanwhile.
          </div>
        )}
        {serverStatus === "down" && (
          <div className="server-banner down" role="alert">
            Can't reach the server right now. Try refreshing in a minute.
          </div>
        )}
        <p className="sr-only" role="status">
          {announcement(messages.at(-1))}
        </p>
        <div className="chat-messages" ref={listRef}>
          <p className="greeting">{GREETING}</p>
          {messages.map((m, i) =>
            m.role === "user" ? (
              <p key={i} className="question">
                {m.content}
              </p>
            ) : (
              <Reply
                key={i}
                message={m}
                waking={serverStatus === "waking"}
                onOpenSource={setSource}
                onRetry={i === messages.length - 1 && !busy ? retry : undefined}
              />
            )
          )}
          <div ref={bottomRef} />
        </div>

        <div className="chat-input-row">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about the course..."
            aria-label="Your question"
            maxLength={2000}
            rows={1}
          />
          {busy ? (
            // Keyed apart from Ask, and deaf to the second click of a double
            // click, so asking cannot immediately stop itself.
            <button key="stop" type="button" onClick={(e) => e.detail < 2 && stop()}>
              Stop
            </button>
          ) : (
            <button key="ask" type="button" onClick={submit}>
              Ask
            </button>
          )}
        </div>
      </main>

      {source && <SourcePanel source={source} onClose={closeSource} />}
    </div>
  );
}
