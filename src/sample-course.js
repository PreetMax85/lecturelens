// The original sample course in sample-course/, parsed into lessons.

const fs = require("fs");
const path = require("path");
const { parseCourseFiles } = require("./course-files");

const ROOT = path.join(__dirname, "..", "sample-course");

function sampleLessons() {
  const files = fs
    .readdirSync(ROOT, { recursive: true })
    .filter((name) => name.endsWith(".vtt"))
    .map((name) => ({
      path: name.split(path.sep).join("/"),
      content: fs.readFileSync(path.join(ROOT, name), "utf8"),
    }));
  return parseCourseFiles(files);
}

module.exports = { sampleLessons };
