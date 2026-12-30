// Turns subtitle files into the chunk shape the Qdrant payloads use, without
// needing the folder walk in ingest.js. A file's module comes from a
// "module N" folder in its path, or a leading "mN-" in its name, else 1.

const { parseSubtitle } = require("./parser");
const { chunkCues, formatTimestamp } = require("./chunker");

// Keeps the author's capitals ("HTTP", "JavaScript"). Brackets are dropped
// because the citation format cannot carry them in a lesson name.
function lessonTitle(fileName) {
  const base = fileName
    .replace(/\.(srt|vtt)$/i, "")
    .replace(/^m\d+[-_. ]+/i, "")
    .replace(/^\d+[-_. ]*/, "")
    .replace(/[()[\]_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return base ? base[0].toUpperCase() + base.slice(1) : "Untitled lesson";
}

function moduleNumber(filePath) {
  const match = filePath.match(/module[ _-]*(\d+)/i) || filePath.split("/").pop().match(/^m(\d+)[-_. ]/i);
  return match ? Number(match[1]) : 1;
}

// In the "module N/lesson folder/file" layout the folder names the lesson.
// Otherwise the file does.
function lessonName(parts) {
  const inLessonFolder = /^module[ _-]*\d+/i.test(parts.at(-3) || "");
  return lessonTitle(inLessonFolder ? parts.at(-2) : parts.at(-1));
}

// Browser uploads may use forms the course's own files don't: bare carriage
// returns, and WebVTT times without an hour.
function normalise(content) {
  return content
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => (line.includes("-->") ? line.replace(/(^|\s)(\d{2}:\d{2}[.,]\d{3})/g, "$100:$2") : line))
    .join("\n");
}

// How citation checking compares names (see citations.js). Two lessons must
// differ under it, including ones named in scripts it drops entirely.
const comparable = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// files: [{ path, content }]. Returns lessons in course order, each with its
// chunks. A file with no readable cues comes back with an empty chunk list.
function parseCourseFiles(files) {
  const taken = new Set();
  return [...files]
    .sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }))
    .map(({ path, content }) => {
      const module = `Module ${moduleNumber(path)}`;
      // Citations name a lesson, so two in one module cannot share a name.
      const name = lessonName(path.split("/"));
      let lesson = name;
      for (let n = 2; taken.has(`${module}|${comparable(lesson)}`); n++) lesson = `${name} ${n}`;
      taken.add(`${module}|${comparable(lesson)}`);
      const chunks = chunkCues(parseSubtitle(normalise(content))).map((c) => ({
        module,
        lesson,
        start: c.start,
        end: c.end,
        timestamp: formatTimestamp(c.start),
        text: c.text,
      }));
      return { module, lesson, path, chunks };
    })
    .sort((a, b) => a.module.localeCompare(b.module, undefined, { numeric: true }));
}

module.exports = { parseCourseFiles, lessonTitle };
