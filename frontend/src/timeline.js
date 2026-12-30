// Places lessons and cited moments on one line, the whole course to scale.
import { rangeSeconds, sameLesson, splitCitations, findSource } from "./citations.js";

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

// Every moment the answers actually cite, once each. Excerpts that were
// retrieved but never cited do not light up.
export function citedMoments(messages) {
  const moments = new Map();
  for (const { sources, content } of messages) {
    if (!sources?.length) continue;
    for (const citation of splitCitations(content || "").filter(Array.isArray).flat()) {
      const source = findSource(citation, sources);
      if (!source) continue;
      const moment = { ...source, timestamp: citation.timestamp };
      moments.set(momentKey(moment), moment);
    }
  }
  return [...moments.values()];
}

// Whether two moments share any time in the same lesson.
export function overlaps(a, b) {
  if (!sameLesson(a, b)) return false;
  const x = rangeSeconds(a.timestamp);
  const y = rangeSeconds(b.timestamp);
  return x.start <= y.end && y.start <= x.end;
}

// Marks for the course strip, in course order. Moments closer together than
// `gap` (a fraction of the strip) share one mark, so none hides another.
export function marks(segments, moments, gap) {
  const placed = moments
    .map((moment) => ({ moment, at: onCourse(segments, moment) }))
    .filter((m) => m.at)
    .sort((a, b) => a.at.start - b.at.start);
  const out = [];
  for (const { moment, at } of placed) {
    const last = out.at(-1);
    if (last && at.start - last.start < gap) {
      last.moments.push(moment);
      last.span = Math.max(last.span, at.start + at.span - last.start);
    } else out.push({ start: at.start, span: at.span, moments: [moment] });
  }
  return out;
}

export function duration(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export const percent = (fraction) => `${(fraction * 100).toFixed(3)}%`;
