// The real routes on a fake LLM and a fake vector store, over the sample
// course, so the app can be worked on with no keys and no quota:
//   npm run dev:fake
// Words in a question pick a path: "crash" fails partway through the answer,
// "badcite" adds a citation that matches no excerpt, "pasta" is refused.
// FAKE_WAKE_MS delays /health to imitate a sleeping server.
// The creator dashboard opens with the access key "demo".

const express = require("express");
const { createApp, start } = require("../src/server");
const { sampleLessons } = require("../src/sample-course");
const { buildOutline } = require("../src/outline");
const { createStore } = require("../src/analytics/store");

const DELTA_MS = Number(process.env.FAKE_DELTA_MS ?? 40);
const WAKE_MS = Number(process.env.FAKE_WAKE_MS ?? 0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chunks = sampleLessons().flatMap((lesson) => lesson.chunks);
const words = (text) => new Set(text.toLowerCase().match(/[a-z]{3,}/g) || []);
const COMMON = words("the and what how does why when where with for are you this that from was can");

async function retrieve(question) {
  await sleep(DELTA_MS * 10);
  const asked = [...words(question)].filter((w) => !COMMON.has(w));
  const results = chunks
    .map((payload, id) => {
      const have = words(`${payload.lesson} ${payload.text}`);
      const score = asked.filter((w) => have.has(w)).length / (asked.length || 1);
      return { id, score, payload };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  return { results };
}

function fakeAnswer(prompt) {
  const sources = [...prompt.matchAll(/Module: (.+)\nLesson: (.+)\nTimestamp: (.+)\nTranscript:\n(.+)/g)];
  const question = prompt.slice(prompt.lastIndexOf("Student question: "));
  const cite = ([, module, lesson, time]) => `(${module}, Lesson: ${lesson}, at ${time})`;
  const firstSentence = (text) => text.split(/(?<=[.?!])\s/)[0];
  let answer = `**Short answer:** ${firstSentence(sources[0][4])} ${cite(sources[0])}\n\n`;
  answer += sources
    .slice(1)
    .map((s) => `- ${firstSentence(s[4])} ${cite(s)}`)
    .join("\n");
  answer += "\n\nIn code it looks *roughly* like this:\n\n```js\nconst res = await fetch(url);\nif (!res.ok) throw new Error(res.status);\n```\n";
  if (/badcite/i.test(question)) answer += "\nIt is also covered later (Module 9, Lesson: A lesson that does not exist, at 59:00).\n";
  return answer;
}

// One question per excerpt, quoting only a few of its words: the quiz rejects
// anything that copies a long run of the transcript.
function fakeQuiz(prompt) {
  const excerpts = [...prompt.matchAll(/^\[(\d+)\] (.+?[.?!])/gm)].slice(0, 4);
  return JSON.stringify(
    excerpts.map(([, n, sentence], i) => {
      const options = ["It is never mentioned", "Only on Tuesdays", "The opposite is true"];
      options.splice(i % 4, 0, `${sentence.split(" ").slice(0, 8).join(" ")}…`);
      return { question: `Which of these is said in part ${n}?`, options, answer: i % 4, excerpt: Number(n) };
    })
  );
}

async function llm(prompt, { systemInstruction, onText } = {}) {
  if (systemInstruction?.startsWith("You write quiz")) {
    await sleep(DELTA_MS * 15);
    return fakeQuiz(prompt);
  }
  if (systemInstruction) return /pasta/i.test(prompt) ? "REJECT" : "ALLOW";
  const answer = fakeAnswer(prompt);
  const pieces = answer.match(/[\s\S]{1,12}/g);
  for (const [i, piece] of pieces.entries()) {
    await sleep(DELTA_MS);
    if (i === 8 && /Student question:.*crash/i.test(prompt)) throw new Error("fake failure");
    onText?.(piece);
  }
  return answer;
}

const app = express();
const awake = Date.now() + WAKE_MS;
app.get("/health", async (req, res, next) => {
  await sleep(Math.max(0, awake - Date.now()));
  next();
});
const course = async () => ({
  title: "How the web works (sample course)",
  starters: [
    "What happens when I type a URL?",
    "Why doesn't a DNS change show up at once?",
    "What does a 429 status mean?",
    "How do I centre something with flexbox?",
  ],
  lessons: buildOutline(chunks),
});

// The dashboard key for local work only: "demo".
const analytics = { store: createStore(), creatorToken: "demo", storeQuestions: true };
// Uploads are on here, with a stand-in embedder: each word adds to one of 256
// slots, so passages sharing words with a question score highest.
const embed = async (text) => {
  const vector = new Array(256).fill(0);
  for (const word of words(text)) {
    if (!COMMON.has(word)) vector[[...word].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 256, 7)] += 1;
  }
  const length = Math.hypot(...vector) || 1;
  return vector.map((v) => v / length);
};
const embedBatch = async (texts) => {
  await sleep(DELTA_MS * 10);
  return Promise.all(texts.map(embed));
};
const uploads = { enabled: true, embed, embedBatch };
const lessonChunks = async (module, lesson) => chunks.filter((c) => c.module === module && c.lesson === lesson);
app.use(createApp({ chat: { llm, retrieve }, course, lessonChunks, analytics, uploads }));
start(app);
