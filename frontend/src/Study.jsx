import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Brand from "./Brand.jsx";
import CourseStrip from "./CourseStrip.jsx";
import Outline from "./Outline.jsx";
import Reply from "./Reply.jsx";
import SourcePanel from "./SourcePanel.jsx";
import { ThemeToggle } from "./theme.jsx";
import { citedMoments } from "./timeline.js";
import { useChat } from "./useChat.js";
import { useCourse } from "./useCourse.js";

// Progress for screen readers. A failed reply is its own alert.
function announcement(last) {
  if (last?.role !== "assistant" || last.failed) return "";
  if (last.pending) return "Answering…";
  return last.stopped ? "Answer stopped." : "Answer ready.";
}

export default function Study({ serverStatus }) {
  const { messages, busy, send, retry, stop, clear } = useChat({ storageKey: "lecturelens_chat_history" });
  const course = useCourse(serverStatus);
  const [input, setInput] = useState("");
  const [source, setSource] = useState(null);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const inputRef = useRef(null);
  const bottomRef = useRef(null);
  const listRef = useRef(null);
  const outlineButtonRef = useRef(null);
  const outlineCloseRef = useRef(null);
  const closeSource = useCallback(() => setSource(null), []);
  const moments = useMemo(() => citedMoments(messages), [messages]);

  useEffect(() => {
    // Follow a streaming answer only if the reader is already at the bottom,
    // so scrolling up to reread is not undone by the next words.
    const list = listRef.current;
    const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 150;
    if (messages.length && (!busy || nearBottom)) bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, busy]);

  // As a drawer, the outline takes focus when it opens.
  useEffect(() => {
    if (outlineOpen) outlineCloseRef.current?.focus();
  }, [outlineOpen]);

  function submit() {
    if (!input.trim() || busy) return;
    send(input);
    setInput("");
  }

  function closeOutline() {
    setOutlineOpen(false);
    outlineButtonRef.current?.focus();
  }

  function pickLesson(lesson) {
    setInput(`What does the lesson “${lesson.lesson}” cover?`);
    setOutlineOpen(false);
    inputRef.current?.focus();
  }

  const waiting = course.unavailable
    ? "The course timeline isn't available right now. Questions may still work."
    : "The course timeline appears here once the server is awake.";

  return (
    <div className="study">
      <button type="button" className="skip" onClick={() => inputRef.current?.focus()}>
        Skip to the question box
      </button>
      <header className="topbar">
        <Brand />
        <h1>{course.title}</h1>
        <div className="topbar-actions">
          <button
            type="button"
            className="quiet outline-toggle"
            ref={outlineButtonRef}
            aria-expanded={outlineOpen}
            onClick={() => setOutlineOpen(!outlineOpen)}
          >
            Lessons
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              className="quiet"
              onClick={() => {
                clear();
                setSource(null);
              }}
            >
              Clear
            </button>
          )}
          <ThemeToggle />
        </div>
      </header>

      <CourseStrip lessons={course.lessons} moments={moments} active={source} onOpen={setSource} waiting={waiting} />

      <div className="workspace">
        <nav
          className={outlineOpen ? "outline-pane open" : "outline-pane"}
          aria-label="Course outline"
          onKeyDown={(e) => e.key === "Escape" && closeOutline()}
        >
          <div className="outline-head">
            <h2>Lessons</h2>
            <button type="button" className="quiet outline-toggle" ref={outlineCloseRef} onClick={closeOutline}>
              Close
            </button>
          </div>
          {course.lessons.length ? (
            <Outline lessons={course.lessons} moments={moments} onPick={pickLesson} />
          ) : (
            <p className="note">{course.unavailable ? "The outline isn't available right now." : "Loading…"}</p>
          )}
        </nav>

        <main className="conversation">
          {serverStatus === "waking" && (
            <p className="banner" role="status">
              Waking up the server. The free hosting tier sleeps when idle, so this can take up to a minute. You can
              ask your question meanwhile.
            </p>
          )}
          {serverStatus === "down" && (
            <p className="banner banner-down" role="alert">
              Can't reach the server right now. Try refreshing in a minute.
            </p>
          )}
          <p className="sr-only" role="status">
            {announcement(messages.at(-1))}
          </p>
          <div className="messages" ref={listRef}>
            {messages.length === 0 && (
              <div className="start">
                <h2>What are you stuck on?</h2>
                <p>Every answer points to the lesson and the minute it comes from.</p>
                <ul>
                  {course.starters.map((q) => (
                    <li key={q}>
                      <button type="button" onClick={() => send(q)}>
                        {q}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {messages.map((m, i) =>
              m.role === "user" ? (
                <h2 key={i} className="question">
                  {m.content}
                </h2>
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

          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder="Ask about the course"
              aria-label="Your question"
              maxLength={2000}
              rows={1}
            />
            {busy ? (
              // Keyed apart from Ask, and deaf to the second click of a double
              // click, so asking cannot immediately stop itself.
              <button key="stop" type="button" className="primary" onClick={(e) => e.detail < 2 && stop()}>
                Stop
              </button>
            ) : (
              <button key="ask" type="button" className="primary" onClick={submit}>
                Ask
              </button>
            )}
          </form>
        </main>

        <SourcePanel source={source} lessons={course.lessons} onClose={closeSource} />
      </div>
    </div>
  );
}
