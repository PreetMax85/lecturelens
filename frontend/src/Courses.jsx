import { useRef, useState } from "react";
import Brand from "./Brand.jsx";
import { ThemeToggle } from "./theme.jsx";
import { checkFiles, request, savedCourses, saveCourses } from "./courses.js";
import { useUploadedCourse } from "./useUploadedCourse.js";
import { duration } from "./timeline.js";

function Progress({ id }) {
  const { course, problem } = useUploadedCourse(id);
  if (!course) return <p className="note" role="status">{problem || "Reading your files…"}</p>;
  const modules = [...new Set(course.lessons.map((l) => l.module))];
  const ready = course.status === "ready";

  return (
    <section aria-labelledby="progress-title">
      <h2 id="progress-title">{course.title}</h2>
      <p role="status">
        {ready && "Ready to ask."}
        {course.status === "indexing" && "Indexing…"}
        {course.status === "failed" && "Indexing failed. Try uploading again."}
      </p>
      <progress max={course.total} value={course.done} aria-label="Indexing progress" />
      <p className="note">
        {course.done} of {course.total} passages indexed
      </p>
      {ready && (
        <p>
          <a className="button primary" href={`#/course/${id}`}>
            Ask this course
          </a>
        </p>
      )}
      <h3>What was found</h3>
      {modules.map((module) => (
        <div key={module}>
          <h4>{module}</h4>
          <ol>
            {course.lessons
              .filter((l) => l.module === module)
              .map((l) => (
                <li key={l.lesson}>
                  {l.lesson} <small>{duration(l.seconds)}</small>
                </li>
              ))}
          </ol>
        </div>
      ))}
    </section>
  );
}

function UploadForm({ limits, onCreated }) {
  const [title, setTitle] = useState("");
  const [files, setFiles] = useState([]);
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);
  const chosen = files.length ? checkFiles(files, limits) : null;

  async function create(body) {
    setSending(true);
    setProblem("");
    try {
      onCreated(
        await request("/courses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(await body()),
        })
      );
    } catch (err) {
      setProblem(err instanceof TypeError ? "Couldn't reach the server." : err.message);
    }
    setSending(false);
  }

  const read = async () => ({
    title,
    files: await Promise.all(
      chosen.subtitles.map(async (f) => ({ path: f.webkitRelativePath || f.name, content: await f.text() }))
    ),
  });

  const pick = (e) => setFiles([...e.target.files]);

  return (
    <form
      className="upload"
      onSubmit={(e) => {
        e.preventDefault();
        create(read);
      }}
    >
      <label>
        Course name
        <input type="text" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label>
        Subtitle files (.srt or .vtt)
        <input type="file" multiple accept=".srt,.vtt" onChange={pick} />
      </label>
      <label>
        Or a whole folder, laid out as “module 1 / lesson name / file”
        <input type="file" webkitdirectory="" onChange={pick} />
      </label>
      <p className="note">
        Up to {limits.files} files, {limits.fileBytes / 1024} KB each and {limits.totalBytes / 1024 / 1024} MB in all.
        Courses are kept in the server's memory and disappear when it restarts. Only upload material you have the right
        to use.
      </p>
      {chosen && (
        <p className={chosen.problem ? "warning" : "note"} role="status">
          {chosen.problem ||
            `${chosen.subtitles.length} subtitle ${chosen.subtitles.length === 1 ? "file" : "files"} ready` +
              (chosen.skipped ? `, ${chosen.skipped} other ${chosen.skipped === 1 ? "file" : "files"} left out` : "")}
        </p>
      )}
      {problem && (
        <p className="warning" role="alert">
          {problem}
        </p>
      )}
      <div className="upload-actions">
        <button type="submit" className="primary" disabled={sending || !chosen || Boolean(chosen.problem)}>
          {sending ? "Uploading…" : "Upload and index"}
        </button>
        <button type="button" className="quiet" disabled={sending} onClick={() => create(async () => ({ sample: true }))}>
          Try it with the sample course
        </button>
      </div>
    </form>
  );
}

// `uploads` is the server's answer to whether they are open, or null while it
// hasn't answered.
export default function Courses({ uploads, onDeleted }) {
  const [courses, setCourses] = useState(savedCourses);
  const [current, setCurrent] = useState(null);
  const [problem, setProblem] = useState("");

  const headingRef = useRef(null);
  const [deleted, setDeleted] = useState("");

  // Takes a function of the latest list, as two requests can finish together.
  function keep(change) {
    setCourses((list) => {
      const next = change(list);
      saveCourses(next);
      return next;
    });
  }

  async function remove(course) {
    setProblem("");
    try {
      await request(`/courses/${course.id}`, { method: "DELETE" });
    } catch (err) {
      // Already gone from the server is as good as deleted.
      if (err.status !== 404) return setProblem(`Couldn't delete ${course.title}. Try again.`);
    }
    try {
      localStorage.removeItem(`lecturelens_course_${course.id}`);
    } catch {
      // nothing was kept
    }
    keep((list) => list.filter((c) => c.id !== course.id));
    setCurrent((id) => (id === course.id ? null : id));
    onDeleted(course.id);
    // The button that had focus is gone.
    headingRef.current.focus();
    setDeleted(`${course.title} deleted.`);
  }

  return (
    <div className="courses">
      <header className="topbar">
        <Brand />
        <div className="topbar-actions">
          <ThemeToggle />
        </div>
      </header>
      <main>
        <h1 ref={headingRef} tabIndex={-1}>
          Bring your own course
        </h1>
        <p className="sr-only" role="status">
          {deleted}
        </p>
        {!uploads && <p className="note">Waiting for the server…</p>}
        {uploads && !uploads.enabled && <p>Uploads aren't open on this server.</p>}
        {uploads?.enabled && (
          <>
            <UploadForm
              limits={uploads.limits}
              onCreated={(course) => {
                keep((list) => [{ id: course.id, title: course.title }, ...list]);
                setCurrent(course.id);
              }}
            />
            {current && <Progress key={current} id={current} />}
            {courses.length > 0 && (
              <section aria-labelledby="yours">
                <h2 id="yours">Your courses</h2>
                {problem && (
                  <p className="warning" role="alert">
                    {problem}
                  </p>
                )}
                <ul className="course-list">
                  {courses.map((c) => (
                    <li key={c.id}>
                      <a href={`#/course/${c.id}`}>{c.title}</a>
                      <button type="button" className="quiet" aria-label={`Delete ${c.title}`} onClick={() => remove(c)}>
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
