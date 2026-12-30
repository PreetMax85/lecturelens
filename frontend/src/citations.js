// Finds the citations inside an answer so each can be a button. The pattern
// and the matching rule are the ones src/citations.js verifies with on the
// server; citations.test.js holds the two to the same results.

const TS = String.raw`\d{1,2}:\d{2}(?::\d{2})?(?!\d)`;
const RANGE = String.raw`${TS}(?:\s*(?:–|—|-|to)\s*${TS})?`;
const LIST_SEP = String.raw`(?:\s*[,;]\s*(?:and\s+)?|\s+and\s+)(?:at\s+)?`;
const LIST_ITEM = String.raw`${LIST_SEP}${RANGE}(?=\s*(?:[).;,\n]|and\b|$))`;
const CITATION_RE = new RegExp(
  String.raw`(Module\s+\d+(?:\s+hc)?)\s*,\s*Lesson:\s*([^()\n]+?)\s*,\s*at\s+(${RANGE}(?:${LIST_ITEM})*)`,
  "gi"
);
const RANGE_RE = new RegExp(String.raw`(${TS})(?:\s*(?:–|—|-|to)\s*(${TS}))?`, "g");

export function tsToSeconds(ts) {
  return ts.split(":").reduce((acc, part) => acc * 60 + Number(part), 0);
}

// "04:12 – 05:30" -> { start: 252, end: 330 }
export function rangeSeconds(timestamp) {
  const [start, end = start] = timestamp.split(/\s*[–—-]\s*/).map(tsToSeconds);
  return { start, end };
}

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export const sameLesson = (a, b) => norm(a.module) === norm(b.module) && norm(a.lesson) === norm(b.lesson);

// The excerpt a citation points into, or null when none holds its range.
export function findSource(citation, sources) {
  return (
    sources.find((s) => {
      const range = rangeSeconds(s.timestamp);
      return sameLesson(s, citation) && citation.start >= range.start - 1 && citation.end <= range.end + 1;
    }) || null
  );
}

// Splits text into plain strings and citation groups. A compound citation is
// one group holding a citation per time range. The brackets around a
// bracketed citation go with it.
export function splitCitations(text) {
  const parts = [];
  let done = 0;
  for (const m of text.matchAll(CITATION_RE)) {
    let from = m.index;
    let to = from + m[0].length;
    if (text[from - 1] === "(" && text[to] === ")") {
      from -= 1;
      to += 1;
    }
    if (from > done) parts.push(text.slice(done, from));
    parts.push(
      [...m[3].matchAll(RANGE_RE)].map((r) => ({
        module: m[1],
        lesson: m[2],
        timestamp: r[2] ? `${r[1]} – ${r[2]}` : r[1],
        start: tsToSeconds(r[1]),
        end: tsToSeconds(r[2] || r[1]),
      }))
    );
    done = to;
  }
  if (done < text.length) parts.push(text.slice(done));
  return parts;
}
