// Bring your own course: upload subtitles, watch them being indexed, then ask
// questions of that course alone. This sits beside the main course's pipeline
// and shares none of its data.

const express = require("express");
const { rateLimit } = require("express-rate-limit");

const { handleChat } = require("../chat");
const { condenseQuery } = require("../answer");
const { generate } = require("../gemini");
const local = require("../local-embed");
const { buildOutline } = require("../outline");
const { sampleLessons } = require("../sample-course");
const { createCourseStore } = require("./store");
const { readUpload, UploadError, LIMITS } = require("./validate");

const BATCH = 16;
const TOP_K = 5;

// What the browser may know about a course: no passage text.
function describe(course) {
  const { id, title, status, done, chunks } = course;
  return {
    id,
    title,
    status,
    done,
    total: chunks.length,
    lessons: buildOutline(chunks),
    starters: [...new Set(chunks.map((c) => c.lesson))].slice(0, 4).map((l) => `What does the lesson “${l}” cover?`),
  };
}

function createCourseRoutes({
  enabled,
  limiters,
  readChatRequest,
  streamTurn,
  llm = generate,
  embed = local.embedText,
  embedBatch = local.embedBatch,
  store = createCourseStore(),
}) {
  const router = express.Router();
  router.get("/uploads", (req, res) => res.json({ enabled: Boolean(enabled), limits: LIMITS }));
  if (!enabled) return router;

  const uploadLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "That's a lot of uploads. Try again in an hour." },
  });
  let indexing = false;

  async function index(course) {
    try {
      for (let i = 0; i < course.chunks.length; i += BATCH) {
        course.vectors.push(...(await embedBatch(course.chunks.slice(i, i + BATCH).map((c) => c.text))));
        course.done = course.vectors.length;
      }
      course.status = "ready";
    } catch (err) {
      console.error("[courses] indexing failed:", err.message);
      course.status = "failed";
    } finally {
      indexing = false;
    }
  }

  // One course is indexed at a time, to bound memory and CPU.
  router.post("/courses", uploadLimiter, express.json({ limit: "5mb" }), (req, res) => {
    if (indexing) return res.status(429).json({ error: "Another course is being indexed. Try again in a minute." });
    let upload;
    try {
      upload = req.body?.sample
        ? { title: "How the web works (sample course)", lessons: sampleLessons() }
        : readUpload(req.body);
    } catch (err) {
      if (!(err instanceof UploadError)) throw err;
      return res.status(400).json({ error: err.message });
    }
    indexing = true;
    const chunks = upload.lessons.flatMap((lesson) =>
      // Lesson order for the outline, which otherwise sorts by folder name.
      lesson.chunks.map((c) => ({ ...c, lessonFolder: String(upload.lessons.indexOf(lesson)) }))
    );
    const course = store.create({ title: upload.title, chunks, status: "indexing", done: 0 });
    res.status(202).json(describe(course));
    index(course);
  });

  // Every route below works on the one course named in the address.
  router.param("courseId", (req, res, next, id) => {
    req.course = store.get(id);
    if (!req.course) return res.status(404).json({ error: "That course isn't here. The server may have restarted." });
    next();
  });

  router.get("/courses/:courseId", (req, res) => res.json(describe(req.course)));

  router.delete("/courses/:courseId", (req, res) => {
    store.delete(req.course.id);
    res.status(204).end();
  });

  router.post("/courses/:courseId/chat/stream", ...limiters, express.json({ limit: "100kb" }), async (req, res) => {
    const request = readChatRequest(req, res);
    if (!request) return;
    const { id, status } = req.course;
    if (status !== "ready") return res.status(409).json({ error: "This course is still being indexed." });

    const retrieve = async (message, history, { llm, trace }) => {
      const query = await condenseQuery(message, history, llm, trace);
      return { results: store.search(id, await embed(query), TOP_K) };
    };
    // The main course's guardrail only allows React Native questions, so it is
    // not used here. The answer prompt still holds answers to the excerpts.
    await streamTurn(res, (emit) =>
      handleChat(request.message, request.history, { llm, retrieve, guard: async () => true, emit })
    );
  });

  return router;
}

module.exports = { createCourseRoutes };
