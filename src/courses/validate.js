// What an upload may contain. The limits bound memory and embedding time on a
// small server; a 20 hour course is well inside them.

const { parseCourseFiles } = require("../course-files");

const LIMITS = {
  files: 100,
  fileBytes: 500 * 1024,
  totalBytes: 3 * 1024 * 1024,
  chunks: 3000,
  // A chunk is normally under 800 characters. Only a single enormous cue can
  // exceed this, and every chunk can end up in a prompt.
  chunkChars: 2000,
};
const MAX_TITLE = 80;
const MAX_PATH = 200;

class UploadError extends Error {}

const size = (bytes) => (bytes >= 1024 * 1024 ? `${bytes / 1024 / 1024} MB` : `${bytes / 1024} KB`);

// Returns { title, lessons } or throws UploadError with a message for the
// uploader.
function readUpload(body) {
  const { title, files } = body ?? {};
  if (!Array.isArray(files) || !files.length) throw new UploadError("Choose at least one .srt or .vtt file.");
  if (files.length > LIMITS.files) throw new UploadError(`Upload at most ${LIMITS.files} files at once.`);

  let total = 0;
  for (const file of files) {
    if (typeof file?.path !== "string" || typeof file.content !== "string" || file.path.length > MAX_PATH) {
      throw new UploadError("A file in the upload couldn't be read.");
    }
    const name = file.path.split("/").pop();
    if (!/\.(srt|vtt)$/i.test(name)) throw new UploadError(`${name} isn't a .srt or .vtt file.`);
    const bytes = Buffer.byteLength(file.content);
    if (bytes > LIMITS.fileBytes) throw new UploadError(`${name} is over ${size(LIMITS.fileBytes)}.`);
    total += bytes;
  }
  if (total > LIMITS.totalBytes) throw new UploadError(`Together the files are over ${size(LIMITS.totalBytes)}.`);

  const lessons = parseCourseFiles(files);
  const empty = lessons.find((l) => !l.chunks.length);
  if (empty) throw new UploadError(`No timed subtitles were found in ${empty.path.split("/").pop()}.`);
  const long = lessons.find((l) => l.chunks.some((c) => c.text.length > LIMITS.chunkChars));
  if (long) throw new UploadError(`${long.path.split("/").pop()} has a single subtitle far too long to index.`);
  if (lessons.reduce((n, l) => n + l.chunks.length, 0) > LIMITS.chunks) {
    throw new UploadError("That is more material than this server can index at once.");
  }

  const cleanTitle = typeof title === "string" ? title.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE) : "";
  return { title: cleanTitle || "Untitled course", lessons };
}

module.exports = { readUpload, UploadError, LIMITS };
