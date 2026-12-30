// Turns a finished answer into what the creator dashboard needs, and nothing
// about who asked: no address, user or session is ever recorded. The question
// text is kept only when `storeQuestions` is set, with the obvious personal
// details removed first.

const crypto = require("crypto");

// Below this best similarity the excerpts are probably not about the question.
// Chosen by judgement, not measured.
const WEAK_SCORE = 0.4;
const MAX_QUESTION_CHARS = 200;
// The answer saying the course lacks something, as the answer prompt asks it
// to. "couldn't find the module" in a troubleshooting tip is not that.
const DECLINED = new RegExp(
  [
    String.raw`(?:couldn['’]t|could not) find (?:that|this|it|anything|information)[^.]{0,80}\b(?:course|excerpts|sources)`,
    String.raw`\b(?:course|excerpts|sources)[^.]{0,40}(?:doesn['’]t|does not|don['’]t|do not) (?:\w+ )?(?:cover|mention|discuss|go into)`,
    String.raw`(?:not|isn['’]t) (?:\w+ )?covered (?:in|by) (?:the|this) course`,
  ].join("|"),
  "i"
);

// Takes out what is recognisably personal or secret. It cannot recognise a
// name or a password written in words, which is why storing is off by default.
function scrub(text) {
  return text
    .slice(0, 4 * MAX_QUESTION_CHARS)
    .replace(/[^\s,;()<>@]+@[^\s,;()<>@]+\.[a-z]{2,}/gi, "[email]")
    .replace(/\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|org|net|io|dev|in|co|me)\/\S*/gi, "[link]")
    .replace(/(^|\s)@[\w.-]+(?![\w./-])/g, "$1[handle]") // not @scope/package
    .replace(/\+?\d[\d\s()./-]{6,}\d/g, "[number]")
    .replace(/\b(?=[\w-]*\d)[\w-]{20,}/g, "[token]") // long, with a digit: a key, not an identifier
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

module.exports = { answerEvent, scrub };
