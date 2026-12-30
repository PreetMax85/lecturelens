const test = require("node:test");
const assert = require("node:assert/strict");

process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY || "test-key";
const { createApp } = require("../server");
const { createStore } = require("../analytics/store");
const { readUpload, LIMITS } = require("./validate");
const { createCourseStore } = require("./store");

const vtt = (text) => `WEBVTT\n\n00:00:01.000 --> 00:00:09.000\n${text}\n`;
const file = (path, content = vtt("words")) => ({ path, content });

test("rejects wrong types, too many files, oversize files and files with no cues", () => {
  const rejects = (files, pattern) => assert.throws(() => readUpload({ files }), pattern);
  rejects([], /at least one/);
  rejects([file("notes.txt")], /isn't a \.srt/);
  rejects(Array.from({ length: LIMITS.files + 1 }, (_, i) => file(`${i}.vtt`)), /at most/);
  rejects([file("big.vtt", "x".repeat(LIMITS.fileBytes + 1))], /over 500 KB/);
  rejects(Array.from({ length: 8 }, (_, i) => file(`${i}.vtt`, "x".repeat(450 * 1024))), /Together/);
  rejects([file("empty.vtt", "WEBVTT\n")], /No timed subtitles/);
  rejects([{ path: "a.vtt" }], /couldn't be read/);
});

test("names lessons from their folders and keeps duplicates apart", () => {
  const { lessons } = readUpload({
    files: [file("module 1/01_Intro/subs.vtt"), file("module 1/02_Intro/subs.vtt")],
  });
  assert.deepEqual(lessons.map((l) => l.lesson), ["Intro", "Intro 2"]);
});

test("a line of unclosed tags parses quickly", () => {
  const started = Date.now();
  assert.throws(() => readUpload({ files: [file("a.vtt", vtt("<".repeat(400000)))] }), /far too long/);
  assert.ok(Date.now() - started < 2000);
});

test("accepts times without hours and bare carriage returns", () => {
  const { lessons } = readUpload({ files: [file("a.vtt", "WEBVTT\r\r00:01.000 --> 00:09.000\rHello.\r")] });
  assert.equal(lessons[0].chunks[0].start, 1);
});

test("lesson names stay distinct to the citation check, in any script", () => {
  const names = ["01_Intro.vtt", "02_Intro.vtt", "03_Intro 2.vtt", "04_Урок.vtt", "05_Тема.vtt"];
  const { lessons } = readUpload({ files: names.map((n) => file(n)) });
  const compared = lessons.map((l) => l.lesson.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim());
  assert.equal(new Set(compared).size, names.length);
});

test("the oldest courses make way when the passage budget is full", () => {
  const store = createCourseStore({ maxChunks: 3 });
  const make = () => store.create({ chunks: [{}, {}], status: "ready" }).id;
  const first = make();
  const second = make();
  assert.equal(store.get(first), null);
  assert.ok(store.get(second));
});

test("a search only ever sees its own course", () => {
  const store = createCourseStore();
  const make = (text) => {
    const course = store.create({ chunks: [{ text }], status: "ready" });
    course.vectors.push([1, 0]);
    return course.id;
  };
  const a = make("alpha");
  make("beta");
  assert.deepEqual(store.search(a, [1, 0], 10).map((r) => r.payload.text), ["alpha"]);
  assert.deepEqual(store.search("no-such-id", [1, 0], 10), []);
});

async function serve(uploads) {
  const prompts = [];
  const llm = async (prompt, opts) => {
    prompts.push(prompt);
    return opts.systemInstruction ? "rewritten" : "Answer.";
  };
  const embed = async () => [1, 0];
  const app = createApp({
    chat: { llm },
    analytics: { store: createStore() },
    uploads: { embed, embedBatch: (texts) => Promise.all(texts.map(embed)), ...uploads },
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (route, body) =>
    fetch(url + route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { url, post, prompts, close: () => server.close() };
}

test("two uploaded courses never answer from each other", async () => {
  const { url, post, prompts, close } = await serve({ enabled: true });
  try {
    const upload = async (text) =>
      (await (await post("/courses", { title: text, files: [file("a.vtt", vtt(`only ${text} here`))] })).json()).id;
    const first = await upload("zebra");
    await new Promise((r) => setTimeout(r, 20));
    const second = await upload("walrus");
    await new Promise((r) => setTimeout(r, 20));

    const stream = await (await post(`/courses/${second}/chat/stream`, { message: "q" })).text();
    assert.match(stream, /"type":"done"/);
    assert.match(prompts.at(-1), /walrus/);
    assert.doesNotMatch(prompts.at(-1), /zebra/);
    assert.equal(stream.includes("zebra"), false);

    const described = await (await fetch(`${url}/courses/${first}`)).text();
    assert.equal(described.includes("only zebra here"), false, "passage text must not be listed");
    assert.equal((await fetch(`${url}/courses/${first}`, { method: "DELETE" })).status, 204);
    assert.equal((await post(`/courses/${first}/chat/stream`, { message: "q" })).status, 404);
  } finally {
    close();
  }
});

test("uploads are off unless switched on", async () => {
  const { url, post, close } = await serve({ enabled: false });
  try {
    assert.equal((await (await fetch(`${url}/uploads`)).json()).enabled, false);
    assert.equal((await post("/courses", { sample: true })).status, 404);
  } finally {
    close();
  }
});
