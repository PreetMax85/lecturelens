// Places lessons and cited moments on one line, the whole course to scale.
import { rangeSeconds, sameLesson } from "./citations.js";

export function layout(lessons) {
  const total = lessons.reduce((sum, l) => sum + l.seconds, 0) || 1;
  let before = 0;
  return lessons.map((l) => {
    const segment = { ...l, start: before / total, span: l.seconds / total };
    before += l.seconds;
    return segment;
  });
}

// Where a source sits inside its lesson, as fractions of the lesson. Null when
// the lesson isn't in the outline.
export function inLesson(lesson, source) {
  if (!lesson?.seconds) return null;
  const { start, end } = rangeSeconds(source.timestamp);
  const from = Math.min(start / lesson.seconds, 1);
  return { start: from, span: Math.max(Math.min(end / lesson.seconds, 1) - from, 0) };
}

export function onCourse(segments, source) {
  const segment = segments.find((s) => sameLesson(s, source));
  const at = inLesson(segment, source);
  return at && { start: segment.start + at.start * segment.span, span: at.span * segment.span };
}

export const momentKey = (s) => `${s.module}|${s.lesson}|${s.timestamp}`;

// Every excerpt the conversation has cited, once each.
export function citedMoments(messages) {
  const moments = new Map();
  for (const m of messages) {
    for (const s of m.sources || []) moments.set(momentKey(s), s);
  }
  return [...moments.values()];
}

export function duration(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export const percent = (fraction) => `${(fraction * 100).toFixed(3)}%`;
