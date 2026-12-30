const test = require("node:test");
const assert = require("node:assert/strict");
const { buildOutline, cachedOutline } = require("./outline");

test("orders lessons as the course does and never carries transcript text", () => {
  const outline = buildOutline([
    { module: "Module 10", lesson: "Z", lessonFolder: "01_z", end: 5, text: "secret" },
    { module: "Module 2", lesson: "B", lessonFolder: "10_b", end: 30.2, text: "secret" },
    { module: "Module 2", lesson: "A", lessonFolder: "2_a", end: 10, text: "secret" },
    { module: "Module 2", lesson: "A", lessonFolder: "2_a", end: 90, text: "secret" },
  ]);
  assert.deepEqual(outline, [
    { module: "Module 2", lesson: "A", seconds: 90 },
    { module: "Module 2", lesson: "B", seconds: 31 },
    { module: "Module 10", lesson: "Z", seconds: 5 },
  ]);
});

test("loads once, but tries again after a failure", async () => {
  let calls = 0;
  const load = cachedOutline(async () => {
    if (++calls === 1) throw new Error("asleep");
    return calls;
  });
  await assert.rejects(load);
  assert.equal(await load(), 2);
  assert.equal(await load(), 2);
});
