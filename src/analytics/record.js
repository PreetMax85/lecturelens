// Turns a finished answer into what the creator dashboard needs, and nothing
// about who asked: no address, user or session is ever recorded. The question
// text is kept only when `storeQuestions` is set, with the obvious personal
// details removed first.

const crypto = require("crypto");

// Below this best similarity the excerpts are probably not about the question.
// Chosen by judgement, not measured.
const WEAK_SCORE = 0.4;
const MAX_QUESTION_CHARS = 200;
const DECLINED = /couldn['’]t find|could not find|not (?:\w+ )?covered|(?:doesn['’]t|does not|isn['’]t|is not) (?:\w+ )?(?:cover|mention|discuss)/i;

function scrub(text) {
  return text
    .replace(/[^\s,;()<>]+@[^\s,;()<>]+\.[a-z]{2,}/gi, "[email]")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "[link]")
    .replace(/(^|\s)@[\w.-]+/g, "$1[handle]")
    .replace(/\+?\d[\d\s().-]{6,}\d/g, "[number]")
    .replace(/\b[A-Za-z0-9_-]{24,}\b/g, "[token]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_QUESTION_CHARS);
}

function answerEvent(question, result, { storeQuestions = false, now = Date.now() } = {}) {
  const sources = result.sources || [];
  const reasons = [];
  if (!sources.length || DECLINED.test(result.answer)) reasons.push("declined");
  else if (Math.max(...sources.map((s) => s.score)) < WEAK_SCORE) reasons.push("weak");
  if (result.citationCheck?.unverified?.length) reasons.push("unverified");

  const lessons = new Map(sources.map((s) => [`${s.module}|${s.lesson}`, { module: s.module, lesson: s.lesson }]));
  return {
    type: "answer",
    id: crypto.randomUUID(),
    at: now,
    ...(storeQuestions && { question: scrub(question) }),
    // In the order retrieved, so the first is the lesson the question is about.
    lessons: [...lessons.values()],
    reasons,
  };
}

module.exports = { answerEvent, scrub, WEAK_SCORE };
