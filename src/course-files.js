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

// files: [{ path, content }]. Returns lessons in course order, each with its
// chunks. A file with no readable cues comes back with an empty chunk list.
function parseCourseFiles(files) {
  const seen = new Map();
  return [...files]
    .sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }))
    .map(({ path, content }) => {
      const module = `Module ${moduleNumber(path)}`;
      // Citations name a lesson, so two in one module cannot share a name.
      const name = lessonName(path.split("/"));
      const count = (seen.get(`${module}|${name}`) || 0) + 1;
      seen.set(`${module}|${name}`, count);
      const lesson = count > 1 ? `${name} ${count}` : name;
      const chunks = chunkCues(parseSubtitle(content)).map((c) => ({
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
