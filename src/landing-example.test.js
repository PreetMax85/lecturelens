const test = require("node:test");
const assert = require("node:assert/strict");
const { buildExample, OUT } = require("../scripts/landing-example");
const { verifyCitations } = require("./citations");

test("the landing page example matches the sample course", () => {
  const committed = require(OUT);
  assert.deepEqual(committed, buildExample());
});

test("every citation in the example verifies", () => {
  const { answer, sources } = buildExample();
  const spans = sources.map((s) => {
    const [start, end] = s.timestamp.split(" – ").map((t) => t.split(":").reduce((a, p) => a * 60 + Number(p), 0));
    return { ...s, start, end };
  });
  const check = verifyCitations(answer, spans);
  assert.equal(check.verified, 2);
  assert.equal(check.total, 2);
});
