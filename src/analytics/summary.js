// The dashboard's numbers, worked out from the raw events.

const TOP = 8;

function ranked(lessons) {
  const counts = new Map();
  for (const { module, lesson } of lessons) {
    const key = `${module}|${lesson}`;
    const entry = counts.get(key) || { module, lesson, count: 0 };
    entry.count += 1;
    counts.set(key, entry);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, TOP);
}

function summarize(events) {
  const answers = events.filter((e) => e.type === "answer");
  // A later vote on the same answer replaces the earlier one.
  const votes = new Map(events.filter((e) => e.type === "vote").map((e) => [e.answerId, e.vote]));
  const vote = (a) => votes.get(a.id) || null;
  const reasonsFor = (a) => [...a.reasons, ...(vote(a) === "down" ? ["thumbs down"] : [])];
  const count = (test) => answers.filter(test).length;

  return {
    totals: {
      questions: answers.length,
      up: count((a) => vote(a) === "up"),
      down: count((a) => vote(a) === "down"),
      poor: count((a) => reasonsFor(a).length > 0),
    },
    topics: ranked(answers.flatMap((a) => a.lessons.slice(0, 1))),
    revisited: ranked(events.filter((e) => e.type === "open")),
    trouble: answers
      .filter((a) => reasonsFor(a).length)
      .reverse()
      .slice(0, 20)
      .map((a) => ({
        at: a.at,
        question: a.question || null,
        lesson: a.lessons[0] || null,
        reasons: reasonsFor(a),
      })),
  };
}

module.exports = { summarize };
