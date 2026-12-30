const test = require("node:test");
const assert = require("node:assert/strict");

process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY || "test-key";
const { parseQuiz, sample } = require("./quiz");
const { createApp } = require("./server");
const { createStore } = require("./analytics/store");

const chunks = [{ module: "Module 1", lesson: "DNS", timestamp: "00:01", end: 9, text: "names become numbers here" }];
const good = { question: "Q?", options: ["a", "b", "c", "d"], answer: 2, excerpt: 1 };

test("keeps only well formed questions that point at a real passage", () => {
  const raw = JSON.stringify([
    good,
    { ...good, excerpt: 7 },
    { ...good, answer: 4 },
    { ...good, options: ["a", "a", "b", "c"] },
    { ...good, question: "" },
    null,
  ]);
  const questions = parseQuiz(`\`\`\`json\n${raw}\n\`\`\``, chunks);
  assert.equal(questions.length, 1);
  assert.equal(questions[0].source.timestamp, "00:01 – 00:09");
  assert.ok(!questions[0].source.excerpt.includes("here"), "never the whole passage");
});

test("drops a question that copies the transcript, and reads past trailing brackets", () => {
  const long = [{ ...chunks[0], text: "one two three four five six seven eight nine ten eleven twelve thirteen" }];
  const copied = { ...good, question: "One, two, three, four, five, six, seven, eight, nine, ten, eleven, twelve?" };
  const questions = parseQuiz(`${JSON.stringify([good, copied])} See excerpt [1].`, long);
  assert.deepEqual(questions.map((q) => q.question), ["Q?"]);
});

test("samples a long lesson from start to end", () => {
  const picked = sample(Array.from({ length: 100 }, (_, i) => i), 10);
  assert.deepEqual(picked, [0, 10, 20, 30, 40, 50, 60, 70, 80, 90]);
});

test("a lesson's quiz is written once and served again from memory", async () => {
  let calls = 0;
  const app = createApp({
    chat: { llm: async () => (calls++, JSON.stringify([good, { ...good, question: "R?" }])) },
    analytics: { store: createStore() },
    lessonChunks: async (module, lesson) => (lesson === "DNS" ? chunks : []),
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const post = (body) =>
    fetch(`http://127.0.0.1:${server.address().port}/quiz`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  try {
    for (let i = 0; i < 2; i++) {
      assert.equal((await (await post({ module: "Module 1", lesson: "DNS" })).json()).questions.length, 2);
    }
    assert.equal(calls, 1);
    assert.equal((await post({ module: "Module 1", lesson: "Nope" })).status, 404);
  } finally {
    server.close();
  }
});
