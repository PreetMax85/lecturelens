import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Brand from "./Brand.jsx";
import CourseStrip from "./CourseStrip.jsx";
import Outline from "./Outline.jsx";
import Quiz from "./Quiz.jsx";
import Reply from "./Reply.jsx";
import SourcePanel from "./SourcePanel.jsx";
import { ThemeToggle } from "./theme.jsx";
import { citedMoments } from "./timeline.js";
import { post } from "./api.js";

// Progress for screen readers. A failed reply is its own alert.
function announcement(last) {
  if (last?.role !== "assistant" || last.failed) return "";
  if (last.pending) return "Answering…";
  return last.stopped ? "Answer stopped." : "Answer ready.";
}

export default function Study({ serverStatus, chat, course, uploaded }) {
  const { messages, busy, send, retry, stop, clear, rate } = chat;
  const [input, setInput] = useState("");
  const [source, setSource] = useState(null);
  const [outlineOpen, setOutlineOpen] = useState(false);
  // The lesson being quizzed, shown in place of the conversation.
  const [quiz, setQuiz] = useState(null);
  const inputRef = useRef(null);
  const bottomRef = useRef(null);
  const listRef = useRef(null);
  const outlineButtonRef = useRef(null);
  const outlineCloseRef = useRef(null);
  // Tells the server which lesson a student went back to, if this answer can
  // still be matched.
  function openFrom(message, opened) {
    setSource(opened);
    if (message.answerId) {
      post("/opened", { answerId: message.answerId, module: opened.module, lesson: opened.lesson }).catch(() => {});
    }
  }
  const closeSource = useCallback(() => setSource(null), []);
  const moments = useMemo(() => citedMoments(messages), [messages]);

  const countRef = useRef(0);
  useEffect(() => {
    // Follow a new question, and otherwise only a reader who is already at the
    // bottom, so scrolling up to reread is not undone.
    const list = listRef.current;
    const added = messages.length !== countRef.current;
    countRef.current = messages.length;
    const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 150;
    if (messages.length && (added || nearBottom)) bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  // As a drawer, the outline takes focus when it opens and closes on Escape.
  useEffect(() => {
    if (!outlineOpen) return;
    outlineCloseRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && closeOutline();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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

  function startQuiz(lesson) {
    // A new object each time, so choosing the open lesson again refocuses it.
    setQuiz({ ...lesson });
    setOutlineOpen(false);
  }

  // Leaves any quiz. The question box can take focus only once it is back on
  // screen.
  function toQuestionBox() {
    setQuiz(null);
    requestAnimationFrame(() => inputRef.current.focus());
  }

  function pickLesson(lesson) {
    // A question already being typed is kept, and pointed at the lesson.
    setInput((draft) =>
      draft.trim()
        ? `${draft.trimEnd()} (in the lesson “${lesson.lesson}”)`
        : `What does the lesson “${lesson.lesson}” cover?`
    );
    setOutlineOpen(false);
    toQuestionBox();
  }

  const waiting = course.unavailable
    ? "The course timeline isn't available right now. Questions may still work."
    : "The course timeline appears here once the server is awake.";

  return (
    <div className="study">
      <button type="button" className="skip" onClick={toQuestionBox}>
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
          <a className="topbar-link" href={uploaded ? "#/courses" : "#/creator"}>
            {uploaded ? "Your courses" : "For creators"}
          </a>
          {messages.length > 0 && (
            <button
              type="button"
              className="quiet"
              onClick={() => {
                clear();
                setSource(null);
                toQuestionBox();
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
          // Tabbing or clicking out of the drawer closes it.
          onBlur={(e) => {
            const to = e.relatedTarget;
            if (to && to !== outlineButtonRef.current && !e.currentTarget.contains(to)) setOutlineOpen(false);
          }}
        >
          <div className="outline-head">
            <h2>Lessons</h2>
            <button type="button" className="quiet outline-toggle" ref={outlineCloseRef} onClick={closeOutline}>
              Close
            </button>
          </div>
          {course.lessons.length ? (
            <Outline
              lessons={course.lessons}
              moments={moments}
              onPick={pickLesson}
              onQuiz={uploaded ? undefined : startQuiz}
            />
          ) : (
            <p className="note">{course.unavailable ? "The outline isn't available right now." : "Loading…"}</p>
          )}
        </nav>

        <main className={quiz ? "conversation quizzing" : "conversation"}>
          {quiz && (
            <Quiz key={`${quiz.module}|${quiz.lesson}`} lesson={quiz} onOpenSource={setSource} onClose={toQuestionBox} />
          )}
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
                  onOpenSource={(opened) => openFrom(m, opened)}
                  onRate={rate}
                  onRetry={i === messages.length - 1 && !busy ? retry : undefined}
                />
              )
            )}
            <div ref={bottomRef} />
          </div>

          <div className="composer">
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
          </div>
        </main>

        <SourcePanel source={source} lessons={course.lessons} onClose={closeSource} />
      </div>
    </div>
  );
}
