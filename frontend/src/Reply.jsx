import { useState } from "react";
import Answer from "./Answer.jsx";

function statusText(message, waking) {
  if (waking) return "Waking the server. This can take up to a minute…";
  return message.stage === "writing" ? "Writing the answer…" : "Searching the lectures…";
}

function CopyButton({ text }) {
  const [label, setLabel] = useState("Copy answer");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setLabel("Copied");
    } catch {
      setLabel("Couldn't copy");
    }
    setTimeout(() => setLabel("Copy answer"), 2000);
  }
  return (
    <button type="button" className="quiet" onClick={copy}>
      {label}
    </button>
  );
}

// The excerpts behind the answer, one row per lesson in the order retrieved.
function Sources({ sources, onOpenSource }) {
  const lessons = new Map();
  for (const s of sources) {
    const key = `${s.module}|${s.lesson}`;
    lessons.set(key, [...(lessons.get(key) || []), s]);
  }
  return (
    <ul className="sources" aria-label="Excerpts this answer used">
      {[...lessons].map(([key, excerpts]) => (
        <li key={key}>
          <span>
            {excerpts[0].lesson} <small>{excerpts[0].module}</small>
          </span>
          <span className="source-times">
            {excerpts.map((s) => (
              <button
                type="button"
                key={s.timestamp}
                aria-label={`${s.lesson}, ${s.timestamp}`}
                onClick={() => onOpenSource({ ...s, verified: true })}
              >
                {s.timestamp}
              </button>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function Reply({ message, waking, onOpenSource, onRetry }) {
  const { content, sources = [], pending, failed, limited, stopped, unverified } = message;
  // ranges of one compound citation share its text, so count distinct texts
  const unverifiedCount = new Set(unverified?.map((u) => u.text)).size;

  if (failed) {
    return (
      <div className={limited ? "notice notice-limit" : "notice notice-error"} role="alert">
        <p>
          <strong>{limited ? "Question limit reached. " : "That didn't work. "}</strong>
          {content}
        </p>
        {onRetry && (
          <button type="button" className="quiet" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  }

  return (
    <article className="reply" aria-busy={pending || undefined}>
      {pending && !content && <p className="status">{statusText(message, waking)}</p>}
      {content && <Answer text={content} sources={sources} streaming={pending || stopped} onOpenSource={onOpenSource} />}
      {pending && content && <span className="caret" aria-hidden="true" />}
      {stopped && <p className="note">You stopped this answer, so it may be incomplete.</p>}
      {unverifiedCount > 0 && (
        <p className="warning">
          {unverifiedCount === 1
            ? "1 citation above doesn't match the excerpts it was based on, so double-check it."
            : `${unverifiedCount} citations above don't match the excerpts they were based on, so double-check them.`}
        </p>
      )}
      {sources.length > 0 && <Sources sources={sources} onOpenSource={onOpenSource} />}
      {!pending && (
        <div className="reply-actions">
          {content && <CopyButton text={content} />}
          {stopped && onRetry && (
            <button type="button" className="quiet" onClick={onRetry}>
              Ask again
            </button>
          )}
        </div>
      )}
    </article>
  );
}
