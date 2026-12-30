import { useMemo } from "react";
import { layout, onCourse, momentKey, percent, duration } from "./timeline.js";

// The whole course as one reel. Each block is a lesson, drawn to length; a
// cited moment lights up where it happens and opens its source.
export default function CourseStrip({ lessons, moments, active, onOpen, waiting }) {
  const segments = useMemo(() => layout(lessons), [lessons]);
  if (!segments.length) {
    return <p className="strip-empty">{waiting}</p>;
  }
  const modules = [];
  for (const s of segments) {
    const last = modules.at(-1);
    if (last?.module === s.module) last.span += s.span;
    else modules.push({ module: s.module, start: s.start, span: s.span });
  }
  const total = lessons.reduce((sum, l) => sum + l.seconds, 0);

  return (
    <div className="strip">
      <p className="strip-total">
        {lessons.length} lessons, {duration(total)}
        {moments.length > 0 && <strong> · {moments.length} cited</strong>}
      </p>
      <div className="reel">
        {segments.map((s) => (
          <span
            key={`${s.module}|${s.lesson}`}
            className="reel-lesson"
            style={{ left: percent(s.start), width: percent(s.span) }}
            title={`${s.lesson} (${duration(s.seconds)})`}
          />
        ))}
        {moments.map((source) => {
          const at = onCourse(segments, source);
          if (!at) return null;
          return (
            <button
              type="button"
              key={momentKey(source)}
              className="reel-mark"
              aria-current={active && momentKey(active) === momentKey(source) ? "true" : undefined}
              aria-label={`Cited moment: ${source.lesson}, ${source.timestamp}`}
              title={`${source.lesson} · ${source.timestamp}`}
              style={{ left: percent(at.start), width: percent(at.span) }}
              onClick={() => onOpen({ ...source, verified: true })}
            />
          );
        })}
      </div>
      <div className="reel-modules" aria-hidden="true">
        {modules.map((m) => (
          <span key={m.module} style={{ left: percent(m.start), width: percent(m.span) }}>
            {m.span > 0.18 ? m.module : m.module.replace(/^Module\s+/i, "")}
          </span>
        ))}
      </div>
    </div>
  );
}
