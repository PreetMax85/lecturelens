require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { rateLimit } = require("express-rate-limit");

const { handleChat } = require("./chat");
const { embedText } = require("./local-embed");
const mainCourse = require("./course");
const { buildQuiz } = require("./quiz");
const { generate } = require("./gemini");
const { createAnalytics } = require("./analytics/routes");
const { createStore } = require("./analytics/store");
const { createCourseRoutes } = require("./courses/routes");

const MAX_MESSAGE_CHARS = 2000;

function isHistoryEntry(h) {
  return (
    h &&
    typeof h === "object" &&
    (h.role === "user" || h.role === "assistant") &&
    typeof h.content === "string" &&
    h.content.length <= MAX_MESSAGE_CHARS
  );
}

function readChatRequest(req, res) {
  const { message, history } = req.body ?? {};
  if (!message || typeof message !== "string" || !message.trim()) {
    res.status(400).json({ error: "message is required" });
    return null;
  }
  if (message.length > MAX_MESSAGE_CHARS) {
    res.status(400).json({ error: `message must be under ${MAX_MESSAGE_CHARS} characters` });
    return null;
  }
  const cleanHistory = Array.isArray(history) ? history.filter(isHistoryEntry).slice(-8) : [];
  return { message, history: cleanHistory };
}

// Sends one chat turn as server-sent events. `run` is given the emitter and
// returns the finished result.
async function streamTurn(res, run) {
  res.set({
    "Content-Type": "text/event-stream",
    // no-transform and X-Accel-Buffering ask any proxy in between not to
    // compress or hold back the stream.
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();
  const send = (event) => res.write(`data: ${JSON.stringify(event)}\n\n`);

  try {
    const result = await run(send);
    send({ type: "done", ...result });
  } catch (err) {
    console.error("[chat stream] error:", err);
    send({ type: "error", error: "Something went wrong answering that." });
  }
  res.end();
}

// `chat` is passed through to handleChat, so scripts/fake-server.js can run
// these routes against a fake LLM and vector store.
function analyticsFromEnv() {
  return {
    store: createStore({ file: process.env.ANALYTICS_FILE || null }),
    creatorToken: process.env.CREATOR_TOKEN,
    storeQuestions: process.env.ANALYTICS_STORE_QUESTIONS === "true",
  };
}

function createApp({
  chat = {},
  course = mainCourse.loadCourse,
  lessonChunks = mainCourse.lessonChunks,
  analytics = analyticsFromEnv(),
  // Public uploads spend the owner's quota and memory, so they are opt-in.
  uploads = { enabled: process.env.COURSE_UPLOADS === "true" },
} = {}) {
  const app = express();
  // Single proxy (Render) in front of the app, so per-IP limiting sees the
  // real client IP instead of the proxy's. Must be a number, never `true`.
  app.set("trust proxy", 1);
  app.use(
    cors({
      origin: process.env.FRONTEND_URL || "http://localhost:5173",
    })
  );

  // One visitor looping burns ~5 Gemini calls per question against a 500/day
  // free quota, so both limiters return the same friendly shape the frontend
  // already renders as a failed reply. /health is left unlimited.
  const TOO_BUSY = "Too many questions right now — wait a minute and try again.";
  const chatLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 30, // ~3 questions/min average, bursts OK for follow-ups
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: TOO_BUSY },
  });
  // Soft global backstop for several visitors at once. In-memory only, so it
  // resets on restart/sleep — the per-IP limiter above is the real control.
  const dailyLimiter = rateLimit({
    windowMs: 24 * 60 * 60 * 1000,
    limit: 90, // ~450 Gemini calls, headroom below the 500/day free quota
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: () => "global-chat",
    message: { error: "Daily question budget reached — try again tomorrow." },
  });

  // Before the small body cap below, because an upload needs a larger one.
  // Course chats share the same two limiters as the main one.
  app.use(
    createCourseRoutes({ ...uploads, llm: chat.llm, limiters: [chatLimiter, dailyLimiter], readChatRequest, streamTurn })
  );
  // Express already defaults to 100kb; stated explicitly so the cap is visible.
  app.use(express.json({ limit: "100kb" }));

  const { router, record } = createAnalytics(analytics);
  app.use(router);

  app.post("/chat", chatLimiter, dailyLimiter, async (req, res) => {
    const request = readChatRequest(req, res);
    if (!request) return;

    try {
      const result = await handleChat(request.message, request.history, chat);
      res.json({ ...result, answerId: record(request.message, result) });
    } catch (err) {
      console.error("[/chat] error:", err);
      res.status(500).json({ error: "Something went wrong answering that." });
    }
  });

  // The same turn as /chat, sent as server-sent events while it happens:
  // "sources", then one "delta" per piece of the answer, then "done" with the
  // full result (including the citation check, which needs the whole answer),
  // or "error". A POST, so the browser reads it with fetch, not EventSource.
  app.post("/chat/stream", chatLimiter, dailyLimiter, async (req, res) => {
    const request = readChatRequest(req, res);
    if (!request) return;
    await streamTurn(res, async (emit) => {
      const result = await handleChat(request.message, request.history, { ...chat, emit });
      return { ...result, answerId: record(request.message, result) };
    });
  });

  // One quiz per lesson, kept once written. Held as a promise, chunk load and
  // all, so students asking together make one model call.
  const quizzes = new Map();
  const quizKey = (req) => JSON.stringify([req.body?.module, req.body?.lesson]);
  // The chat limits protect the model quota, so only writing a quiz counts
  // against them. Serving a kept one costs nothing.
  const unlessKept = (limiter) => (req, res, next) =>
    quizzes.has(quizKey(req)) ? next() : limiter(req, res, next);

  async function writeQuiz({ module, lesson }) {
    const chunks = await lessonChunks(module, lesson);
    return chunks.length ? buildQuiz(chunks, chat.llm || generate) : null;
  }

  app.post("/quiz", unlessKept(chatLimiter), unlessKept(dailyLimiter), async (req, res) => {
    const key = quizKey(req);
    if (!quizzes.has(key)) {
      const written = writeQuiz(req.body ?? {});
      quizzes.set(key, written);
      // Neither a failure nor a missing lesson is kept.
      written.then((q) => q || quizzes.delete(key), () => quizzes.delete(key));
    }
    try {
      const questions = await quizzes.get(key);
      if (!questions) return res.status(404).json({ error: "That lesson isn't in the course." });
      res.json({ questions });
    } catch (err) {
      console.error("[/quiz] error:", err.message);
      res.status(500).json({ error: "Couldn't write a quiz for this lesson. Try again." });
    }
  });

  // Title, starter questions and lesson lengths. Cached after the first load.
  app.get("/course", async (req, res) => {
    try {
      res.json(await course());
    } catch (err) {
      console.error("[/course] error:", err.message);
      res.status(503).json({ error: "The course outline isn't available right now." });
    }
  });

  app.get("/health", (req, res) => res.json({ ok: true }));

  return app;
}

function start(app = createApp()) {
  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

if (require.main === module) {
  if (!process.env.QDRANT_URL || !process.env.GEMINI_API_KEY) {
    console.warn("[startup] QDRANT_URL or GEMINI_API_KEY not set - chat requests will fail");
  }
  start();
  // Load the embedding model now rather than on the first question, so a
  // visitor who wakes the server isn't also waiting on model init.
  embedText("warmup").catch((err) => console.error("[startup] embedder warmup failed:", err.message));
}

module.exports = { createApp, start };
