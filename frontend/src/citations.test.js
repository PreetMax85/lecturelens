import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

import { splitCitations, findSource } from "./citations.js";
import { closeOpenMarkdown } from "./markdown.js";

const server = createRequire(import.meta.url)("../../src/citations.js");

const SOURCES = [{ module: "Module 2", lesson: "CSS decides how it looks", timestamp: "00:12 – 00:58" }];
const asServer = (s) => ({ ...s, start: 12, end: 58.4 });

test("agrees with the server's verification on which citations are real", () => {
  const answers = [
    "Boxes (Module 2, Lesson: CSS decides how it looks, at 00:12 – 00:58).",
    "Taught in Module 2, Lesson: CSS decides how it looks, at 00:20.",
    "(Module 2, Lesson: CSS decides how it looks, at 00:12 – 00:30, 00:31 – 00:58, and 02:00 – 02:10)",
    "(Module 3, Lesson: CSS decides how it looks, at 00:12)",
    "(module 2, lesson: css decides how it looks, at 00:58 – 00:59) then 10:30 AM",
  ];
  for (const answer of answers) {
    const mine = splitCitations(answer)
      .filter(Array.isArray)
      .flat()
      .map((c) => [c.start, c.end, Boolean(findSource(c, SOURCES))]);
    const theirs = server
      .verifyCitations(answer, SOURCES.map(asServer))
      .citations.map((c) => [c.start, c.end, c.status === "verified"]);
    assert.deepEqual(mine, theirs, answer);
  }
});

test("takes the brackets around a citation and leaves the rest of the text", () => {
  const parts = splitCitations("See this (Module 1, Lesson: A, at 00:01). Done.");
  assert.equal(parts[0], "See this ");
  assert.equal(parts[2], ". Done.");
});

test("closes bold and code left open mid-stream, and leaves finished text alone", () => {
  assert.equal(closeOpenMarkdown("a **bol"), "a **bol**");
  assert.equal(closeOpenMarkdown("Boxes. (Module 2, Lesson: CSS, at 00"), "Boxes.");
  assert.equal(closeOpenMarkdown("a `cod"), "a `cod`");
  assert.equal(closeOpenMarkdown("a **"), "a ");
  assert.equal(closeOpenMarkdown("**done** and `x**y`"), "**done** and `x**y`");
  assert.equal(closeOpenMarkdown("```js\nconst a = `"), "```js\nconst a = `");
});
