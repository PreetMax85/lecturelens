// The course as a list of lessons with their lengths, for the outline and the
// timeline. Built from chunk payloads; no transcript text leaves here.

const order = (a, b) => a.localeCompare(b, undefined, { numeric: true });

// payloads: [{ module, lesson, lessonFolder?, end }]
function buildOutline(payloads) {
  const lessons = new Map();
  for (const { module, lesson, lessonFolder, end } of payloads) {
    const key = `${module}|${lesson}`;
    const entry = lessons.get(key) || { module, lesson, folder: lessonFolder || "", seconds: 0 };
    entry.seconds = Math.max(entry.seconds, Math.ceil(end || 0));
    lessons.set(key, entry);
  }
  return [...lessons.values()]
    .sort((a, b) => order(a.module, b.module) || order(a.folder, b.folder))
    .map(({ module, lesson, seconds }) => ({ module, lesson, seconds }));
}

// Loads once and keeps the result. A failure is not kept, so the next request
// tries again.
function cachedOutline(load) {
  let pending = null;
  return () => {
    pending ??= load().catch((err) => {
      pending = null;
      throw err;
    });
    return pending;
  };
}

module.exports = { buildOutline, cachedOutline };
