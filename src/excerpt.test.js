const test = require("node:test");
const assert = require("node:assert/strict");
const { excerptOf, MAX_CHARS } = require("./excerpt");

test("never exposes more than the cap, or the whole of a short passage", () => {
  const long = "word ".repeat(400);
  assert.ok(excerptOf(long).length <= MAX_CHARS + 1);
  const short = "a short passage that must not be shown in full";
  assert.ok(!excerptOf(short).includes("in full"));
  const unbroken = "x".repeat(1000);
  assert.ok(excerptOf(unbroken).length <= MAX_CHARS + 1);
  assert.equal(excerptOf(""), "");
});
