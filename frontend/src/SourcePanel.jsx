import { useEffect, useRef } from "react";
import { sameLesson } from "./citations.js";
import { inLesson, percent, duration } from "./timeline.js";

// One cited moment: where it is, the opening words, and how far into the
// lesson it falls. `inline` shows it as part of the page (the landing
// example), without taking focus or offering to close.
export default function SourcePanel({ source, lessons = [], onClose, inline }) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const openerRef = useRef(null);
  const shownRef = useRef(source);
  const open = Boolean(source) && !inline;

  // Focus moves into the panel, and Close hands it back to whatever last
  // opened a source.
  useEffect(() => {
    if (!open) return;
    if (!panelRef.current.contains(document.activeElement)) openerRef.current = document.activeElement;
    closeRef.current.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, source, onClose]);

  useEffect(() => {
    if (!open) return;
    return () => openerRef.current?.focus?.();
  }, [open]);

  // On the landing page the panel can be below the fold when it changes.
  useEffect(() => {
    if (!inline || shownRef.current === source) return;
    shownRef.current = source;
    panelRef.current.scrollIntoView({ block: "nearest" });
  }, [inline, source]);

  if (!source) {
    return (
      <aside className="source-panel source-empty" aria-label="Source">
        <p>Open a citation to see the moment in the lecture it came from.</p>
      </aside>
    );
  }

  const lesson = lessons.find((l) => sameLesson(l, source));
  const at = source.verified && inLesson(lesson, source);

  return (
    <aside
      ref={panelRef}
      aria-live={inline ? "polite" : undefined}
      className="source-panel"
      role={inline ? undefined : "dialog"}
      aria-labelledby="source-title"
      aria-describedby="source-body"
    >
      {!inline && (
        <button type="button" className="quiet source-close" ref={closeRef} onClick={onClose}>
          Close
        </button>
      )}
      <p className="source-module">{source.module}</p>
      <h2 id="source-title">{source.lesson}</h2>
      <div id="source-body">
        <p className="source-range">{source.timestamp}</p>
        {at && (
          <div className="source-position">
            <span className="track" aria-hidden="true">
              <i style={{ left: percent(at.start), width: percent(at.span) }} />
            </span>
            <small>Lesson length {duration(lesson.seconds)}</small>
          </div>
        )}
        {!source.verified ? (
          <p className="warning">
            This citation doesn't match any excerpt the answer was built on. Check the lesson before relying on it.
          </p>
        ) : source.excerpt ? (
          <>
            <blockquote>{source.excerpt}</blockquote>
            <p className="note">Opening words of the excerpt. Watch the lesson for the rest.</p>
          </>
        ) : (
          <p className="note">No excerpt was saved with this answer. Ask again to see one.</p>
        )}
      </div>
    </aside>
  );
}
