const test = require("node:test");
const assert = require("node:assert/strict");
const { parseCourseFiles, lessonTitle } = require("./course-files");
const { sampleLessons } = require("./sample-course");
const { extractCitations } = require("./citations");

const vtt = "WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nHello there.\n";

test("orders lessons by module and file number, not by the order uploaded", () => {
  const lessons = parseCourseFiles([
    { path: "module 10/a.vtt", content: vtt },
    { path: "module 2/10_late.vtt", content: vtt },
    { path: "module 2/2_early.vtt", content: vtt },
  ]);
  assert.deepEqual(
    lessons.map((l) => `${l.module}:${l.lesson}`),
    ["Module 2:Early", "Module 2:Late", "Module 10:A"]
  );
});

test("lesson titles survive the citation format", () => {
  const title = lessonTitle("03_Using fetch() (part 2).srt");
  const [citation] = extractCitations(`(Module 1, Lesson: ${title}, at 00:01)`);
  assert.equal(citation.lesson, title);
});

test("the sample course parses into six lessons with timed chunks", () => {
  const lessons = sampleLessons();
  assert.equal(lessons.length, 6);
  for (const lesson of lessons) assert.ok(lesson.chunks.length >= 2, lesson.lesson);
});
