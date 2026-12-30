// The courses uploaded from this browser. Their ids are the only way back to
// them, so they are kept here.
import { API_BASE } from "./api.js";

const KEY = "lecturelens_courses";

export function savedCourses() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveCourses(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // the course still works until the tab closes
  }
}

// A JSON request. Throws with the server's own message and the status.
export async function request(path, options) {
  const res = await fetch(`${API_BASE}${path}`, options);
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    throw Object.assign(new Error(body?.error || "The server couldn't do that."), { status: res.status });
  }
  return body;
}

// Which of the chosen files can be uploaded, and why not otherwise. The server
// checks all of this again.
export function checkFiles(files, limits) {
  const subtitles = files.filter((f) => /\.(srt|vtt)$/i.test(f.name));
  const skipped = files.length - subtitles.length;
  const tooBig = subtitles.find((f) => f.size > limits.fileBytes);
  let problem = "";
  if (!subtitles.length) problem = "None of those are .srt or .vtt files.";
  else if (subtitles.length > limits.files) problem = `Choose at most ${limits.files} subtitle files.`;
  else if (tooBig) problem = `${tooBig.name} is over ${limits.fileBytes / 1024} KB.`;
  else if (subtitles.reduce((n, f) => n + f.size, 0) > limits.totalBytes) {
    problem = `Together the files are over ${limits.totalBytes / 1024 / 1024} MB.`;
  }
  return { subtitles, skipped, problem };
}
