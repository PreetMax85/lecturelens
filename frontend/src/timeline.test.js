import test from "node:test";
import assert from "node:assert/strict";

import { layout, onCourse, citedMoments, marks } from "./timeline.js";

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

test("lights only what an answer cites, once each", () => {
  const sources = [
    { module: "Module 1", lesson: "A", timestamp: "00:01 – 00:40" },
    { module: "Module 2", lesson: "A", timestamp: "00:01 – 00:40" },
  ];
  const content = "Yes (Module 1, Lesson: A, at 00:10). Again (Module 1, Lesson: A, at 00:10).";
  const lit = citedMoments([{ role: "user" }, { content, sources }]);
  assert.deepEqual(lit.map((m) => [m.module, m.timestamp]), [["Module 1", "00:10"]]);
});

test("moments too close to press apart share a mark and none is lost", () => {
  const at = (timestamp) => ({ module: "Module 2", lesson: "A", timestamp });
  const grouped = marks(segments, [at("04:00"), at("00:10"), at("00:12")], 0.05);
  assert.deepEqual(grouped.map((g) => g.moments.map((m) => m.timestamp)), [["00:10", "00:12"], ["04:00"]]);
});
