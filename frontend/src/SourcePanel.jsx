import { useEffect, useRef } from "react";

export default function SourcePanel({ source, onClose }) {
  const closeRef = useRef(null);
  // Focus moves into the panel when it opens and back to the citation after.
  const openerRef = useRef(null);

  useEffect(() => {
    openerRef.current = document.activeElement;
    return () => openerRef.current?.focus?.();
  }, []);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [source, onClose]);

  return (
    <aside className="source-panel" role="dialog" aria-labelledby="source-title" aria-describedby="source-body">
      <button type="button" className="quiet source-close" ref={closeRef} onClick={onClose}>
        Close
      </button>
      <p className="source-module">{source.module}</p>
      <h2 id="source-title">{source.lesson}</h2>
      <div id="source-body">
      <p className="source-range">{source.timestamp}</p>
      {source.verified ? (
        source.excerpt ? (
          <>
            <blockquote>{source.excerpt}</blockquote>
            <p className="note">Opening words of the excerpt. Watch the lesson for the rest.</p>
          </>
        ) : (
          <p className="note">No excerpt was saved with this answer. Ask again to see one.</p>
        )
      ) : (
        <p className="warning">
          This citation doesn't match any excerpt the answer was built on. Check the lesson before relying on it.
        </p>
      )}
      </div>
    </aside>
  );
}
