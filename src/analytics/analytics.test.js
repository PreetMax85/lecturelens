const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY || "test-key";
const { createStore } = require("./store");
const { answerEvent, scrub } = require("./record");
const { summarize } = require("./summary");
const { createApp } = require("../server");

const source = { module: "Module 1", lesson: "DNS", score: 0.8 };

test("strips obvious personal details from a question", () => {
  const out = scrub("I am jo@example.com, +91 98765 43210, see https://x.test/me and @jo_dev");
  assert.equal(out, "I am [email], [number], see [link] and [handle]");
});

test("keeps no question text unless asked to", () => {
  assert.equal("question" in answerEvent("why?", { answer: "a", sources: [source] }), false);
  assert.equal(answerEvent("why?", { answer: "a", sources: [source] }, { storeQuestions: true }).question, "why?");
});

test("flags declined, weak and unverified answers", () => {
  const reasons = (result) => answerEvent("q", result).reasons;
  assert.deepEqual(reasons({ answer: "That isn't covered in this course.", sources: [source] }), ["declined"]);
  assert.deepEqual(reasons({ answer: "x", sources: [{ ...source, score: 0.2 }] }), ["weak"]);
  assert.deepEqual(reasons({ answer: "x", sources: [source], citationCheck: { unverified: [{}] } }), ["unverified"]);
  assert.deepEqual(reasons({ answer: "x", sources: [source] }), []);
});

test("does not mistake course talk for a refusal, or package names for handles", () => {
  const reasons = (answer) => answerEvent("q", { answer, sources: [source] }).reasons;
  assert.deepEqual(reasons("If Metro says it couldn't find the module, reinstall."), []);
  assert.deepEqual(reasons("I couldn't find that in the course."), ["declined"]);
  const kept = "why does @react-navigation/native break getDerivedStateFromProps";
  assert.equal(scrub(kept), kept);
});

test("repeated clicks replace themselves and never push answers out", () => {
  const store = createStore({ max: 3 });
  store.add({ type: "answer", id: "a" });
  for (let i = 0; i < 20; i++) store.add({ type: "open", answerId: "a", module: "M", lesson: "L" });
  for (let i = 0; i < 20; i++) store.add({ type: "vote", answerId: "a", vote: i % 2 ? "up" : "down" });
  assert.deepEqual(store.all().map((e) => e.type), ["answer", "open", "vote"]);
});

test("an unusable file path leaves a working in-memory store", () => {
  const store = createStore({ file: os.tmpdir() });
  store.add({ type: "answer", id: "a" });
  assert.equal(store.all().length, 1);
});

test("counts the latest vote on an answer, and a thumbs down makes it a poor one", () => {
  const event = answerEvent("q", { answer: "x", sources: [source] });
  const votes = ["up", "down"].map((vote) => ({ type: "vote", answerId: event.id, vote }));
  const { totals, trouble } = summarize([event, ...votes]);
  assert.deepEqual(totals, { questions: 1, up: 0, down: 1, poor: 1 });
  assert.deepEqual(trouble[0].reasons, ["thumbs down"]);
});

test("the file store survives a restart and a half-written line", async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ll-")), "events.jsonl");
  fs.writeFileSync(file, '{"type":"answer","id":"1"}\nnull\n{"type":"op');
  createStore({ file }).add({ type: "answer", id: "2" });
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(createStore({ file }).all().map((e) => e.id), ["1", "2"]);
});

// The routes, on a fake LLM and retrieval.
async function serve(options) {
  const llm = async (prompt, opts) => (opts.systemInstruction ? "ALLOW" : "Fine answer.");
  const retrieve = async () => ({ results: [{ id: 1, score: 0.9, payload: { ...source, timestamp: "00:01", end: 9, text: "some words here" } }] });
  const app = createApp({ chat: { llm, retrieve }, analytics: { store: createStore(), ...options } });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (route, body) =>
    fetch(url + route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { url, post, close: () => server.close() };
}

test("an answer can be rated, and only the key holder sees the result", async () => {
  const { url, post, close } = await serve({ creatorToken: "secret" });
  try {
    const { answerId } = await (await post("/chat", { message: "q" })).json();
    assert.equal((await post("/feedback", { answerId, vote: "down" })).status, 204);
    assert.equal((await post("/feedback", { answerId: "nope", vote: "up" })).status, 404);
    assert.equal((await post("/opened", { answerId, module: "Module 1", lesson: "DNS" })).status, 204);
    assert.equal((await post("/opened", { answerId, module: "x", lesson: "<injected>" })).status, 404);

    assert.equal((await fetch(`${url}/creator/stats`)).status, 401);
    const stats = await (await fetch(`${url}/creator/stats`, { headers: { Authorization: "Bearer secret" } })).json();
    assert.equal(stats.totals.down, 1);
    assert.equal(stats.revisited[0].count, 1);
    assert.equal(stats.trouble[0].question, null);
  } finally {
    close();
  }
});

test("without a key configured the dashboard is off", async () => {
  const { url, close } = await serve({});
  try {
    assert.equal((await fetch(`${url}/creator/stats`)).status, 404);
  } finally {
    close();
  }
});
