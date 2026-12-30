import { useEffect } from "react";
import Brand from "./Brand.jsx";
import Study from "./Study.jsx";
import { useChat } from "./useChat.js";
import { useUploadedCourse } from "./useUploadedCourse.js";

// The study view for one uploaded course, with its own conversation. It stays
// mounted while other pages are shown, so an answer in progress is not lost.
export default function UploadedCourse({ id, visible, serverStatus }) {
  const chat = useChat({ storageKey: `lecturelens_course_${id}`, path: `/courses/${id}/chat/stream` });
  const { course, problem } = useUploadedCourse(id);
  // The loading view is swapped for the study view, which would otherwise
  // drop keyboard focus.
  const ready = course?.status === "ready";
  useEffect(() => {
    if (visible && ready && document.activeElement === document.body) document.querySelector(".brand")?.focus();
  }, [visible, ready]);
  if (!visible) return null;

  if (!ready) {
    return (
      <div className="courses">
        <header className="topbar">
          <Brand />
        </header>
        <main>
          <p role="status">
            {course?.status === "indexing" && `Still indexing: ${course.done} of ${course.total} passages.`}
            {course?.status === "failed" && "Indexing this course failed."}
            {!course && (problem || "Opening the course…")}
          </p>
          <p>
            <a href="#/courses">Back to your courses</a>
          </p>
        </main>
      </div>
    );
  }

  return <Study serverStatus={serverStatus} chat={chat} course={course} uploaded />;
}
