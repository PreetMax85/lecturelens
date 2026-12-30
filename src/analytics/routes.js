// Feedback from students, and the creator's view of it.

const crypto = require("crypto");
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { answerEvent } = require("./record");
const { summarize } = require("./summary");

const digest = (text) => crypto.createHash("sha256").update(text).digest();

function createAnalytics({ store, creatorToken, storeQuestions }) {
  const router = express.Router();
  const limiter = () =>
    rateLimit({
      windowMs: 10 * 60 * 1000,
      limit: 120,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { error: "Too many requests. Wait a minute and try again." },
    });
  const feedbackLimiter = limiter();
  const statsLimiter = limiter();

  const findAnswer = (id) => store.all().find((e) => e.type === "answer" && e.id === id);

  router.post("/feedback", feedbackLimiter, (req, res) => {
    const { answerId, vote } = req.body ?? {};
    if (!["up", "down", null].includes(vote)) return res.status(400).json({ error: "vote must be up, down or null" });
    if (!findAnswer(answerId)) return res.status(404).json({ error: "unknown answer" });
    store.add({ type: "vote", answerId, vote });
    res.status(204).end();
  });

  // A student opened a source. Only a lesson the answer used is accepted, so
  // nobody can write their own text into the creator's dashboard.
  router.post("/opened", feedbackLimiter, (req, res) => {
    const { answerId, module, lesson } = req.body ?? {};
    const used = findAnswer(answerId)?.lessons.find((l) => l.module === module && l.lesson === lesson);
    if (!used) return res.status(404).json({ error: "unknown source" });
    store.add({ type: "open", answerId, ...used });
    res.status(204).end();
  });

  // Off unless CREATOR_TOKEN is set, since this shows what students asked.
  router.get("/creator/stats", statsLimiter, (req, res) => {
    if (!creatorToken) return res.status(404).json({ error: "The creator dashboard isn't switched on." });
    const given = (req.get("authorization") || "").replace(/^Bearer /, "");
    if (!crypto.timingSafeEqual(digest(given), digest(creatorToken))) {
      return res.status(401).json({ error: "That access key isn't right." });
    }
    res.set("Cache-Control", "no-store").json({ ...summarize(store.all()), storesQuestions: storeQuestions });
  });

  // Records an answer and returns its id for feedback. A failure here must
  // never cost the student their answer.
  function record(question, result) {
    if (result.blocked) return undefined;
    try {
      const event = answerEvent(question, result, { storeQuestions });
      store.add(event);
      return event.id;
    } catch (err) {
      console.error("[analytics] not recorded:", err.message);
      return undefined;
    }
  }

  return { router, record };
}

module.exports = { createAnalytics };
