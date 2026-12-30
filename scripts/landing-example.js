// Writes the landing page's worked example from the sample course, so it runs
// with no backend and its times and excerpts are real ones from that course.
//   node scripts/landing-example.js

const fs = require("fs");
const path = require("path");
const { sampleLessons } = require("../src/sample-course");
const { buildOutline } = require("../src/outline");
const { toSources } = require("../src/answer");

const OUT = path.join(__dirname, "..", "frontend", "src", "example.json");
const QUESTION = "I changed where my domain points. Why do some people still see the old site?";

function buildExample() {
  const chunks = sampleLessons().flatMap((l) => l.chunks);
  const pick = (phrase) => ({ score: 1, payload: chunks.find((c) => c.text.includes(phrase)) });
  const sources = toSources([pick("does not take effect"), pick("reuses the answer")].map(fix));
  const cite = (s) => `(${s.module}, Lesson: ${s.lesson}, at ${s.timestamp})`;
  const answer =
    "Because the **old answer is still cached**. Every DNS answer carries a *time to live*, " +
    `the number of seconds it may be remembered before asking again ${cite(sources[0])}.\n\n` +
    "Your own computer keeps a copy too, and reuses it without asking anyone " +
    `${cite(sources[1])}. Once the time to live runs out, the new address is picked up.`;
  return { question: QUESTION, answer, sources, lessons: buildOutline(chunks) };
}

const fix = (r) => {
  if (!r.payload) throw new Error("the sample course no longer contains a passage the example cites");
  return r;
};

if (require.main === module) {
  fs.writeFileSync(OUT, `${JSON.stringify(buildExample(), null, 2)}\n`);
}

module.exports = { buildExample, OUT };
