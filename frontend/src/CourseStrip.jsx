import { useEffect, useMemo, useRef, useState } from "react";
import { layout, marks, overlaps, momentKey, percent, duration } from "./timeline.js";

const MARK_PX = 24; // the smallest target that is easy to press

// The reel's width, to know how close two marks can be.
function useWidth(ref, ready) {
  const [width, setWidth] = useState(1000);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width || 1000));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, ready]);
  return width;
}

// The whole course as one reel. Each block is a lesson, drawn to length; a
// cited moment lights up where it happens and opens its source.
export default function CourseStrip({ lessons, moments, active, onOpen, waiting }) {
  const segments = useMemo(() => layout(lessons), [lessons]);
  const reelRef = useRef(null);
  const width = useWidth(reelRef, segments.length > 0);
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
        {lessons.length} {lessons.length === 1 ? "lesson" : "lessons"}, {duration(total)}
        {moments.length > 0 && <strong> · {moments.length} cited</strong>}
      </p>
      <div className="reel" ref={reelRef}>
        {segments.map((s) => (
          <span
            key={`${s.module}|${s.lesson}`}
            className="reel-lesson"
            style={{ left: percent(s.start), width: percent(s.span) }}
            title={`${s.lesson} (${duration(s.seconds)})`}
          />
        ))}
        {marks(segments, moments, MARK_PX / width).map((mark) => {
          // Pressing a shared mark again moves on to its next moment.
          const current = active ? mark.moments.findIndex((m) => overlaps(m, active)) : -1;
          const next = mark.moments[(current + 1) % mark.moments.length];
          const label = mark.moments.map((m) => `${m.lesson}, ${m.timestamp}`).join("; ");
          return (
            <button
              type="button"
              key={momentKey(mark.moments[0])}
              className="reel-mark"
              aria-current={current >= 0 ? "true" : undefined}
              aria-label={`Cited: ${label}`}
              title={label}
              style={{ left: percent(mark.start + mark.span / 2), "--span": `${Math.min(mark.span * width, MARK_PX)}px` }}
              onClick={() => onOpen({ ...next, verified: true })}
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
