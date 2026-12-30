import test from "node:test";
import assert from "node:assert/strict";

import { checkFiles } from "./courses.js";

const limits = { files: 2, fileBytes: 1024, totalBytes: 1536 };
const file = (name, size = 10) => ({ name, size });

test("keeps subtitles from a folder and counts what it skipped", () => {
  const { subtitles, skipped, problem } = checkFiles([file("a.srt"), file("video.mp4", 9e9)], limits);
  assert.deepEqual([subtitles.length, skipped, problem], [1, 1, ""]);
});

test("explains too many, too large and nothing usable", () => {
  assert.match(checkFiles([file("a.txt")], limits).problem, /None of those/);
  assert.match(checkFiles([file("a.vtt"), file("b.vtt"), file("c.vtt")], limits).problem, /at most 2/);
  assert.match(checkFiles([file("a.vtt", 2000)], limits).problem, /over 1 KB/);
  assert.match(checkFiles([file("a.vtt", 900), file("b.vtt", 900)], limits).problem, /Together/);
});
