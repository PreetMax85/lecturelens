import test from "node:test";
import assert from "node:assert/strict";

import { layout, onCourse, citedMoments } from "./timeline.js";

const segments = layout([
  { module: "Module 1", lesson: "A", seconds: 100 },
  { module: "Module 2", lesson: "A", seconds: 300 },
]);

test("places a moment by its lesson and time on the course-long line", () => {
  const at = onCourse(segments, { module: "module 2", lesson: "a", timestamp: "02:30 – 03:00" });
  const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);
  near(at.start, 0.625);
  near(at.span, 0.075);
});

test("keeps a moment inside its lesson and skips unknown lessons", () => {
  const over = onCourse(segments, { module: "Module 1", lesson: "A", timestamp: "09:00" });
  assert.equal(over.start, 0.25);
  assert.equal(over.span, 0);
  assert.equal(onCourse(segments, { module: "Module 3", lesson: "A", timestamp: "00:01" }), null);
});

test("lists each cited excerpt once", () => {
  const source = { module: "Module 1", lesson: "A", timestamp: "00:01" };
  assert.equal(citedMoments([{ sources: [source] }, { role: "user" }, { sources: [{ ...source }] }]).length, 1);
});
