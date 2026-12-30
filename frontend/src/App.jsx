import { useEffect, useRef, useState } from "react";
import Courses from "./Courses.jsx";
import Creator from "./Creator.jsx";
import Landing from "./Landing.jsx";
import Study from "./Study.jsx";
import UploadedCourse from "./UploadedCourse.jsx";
import { useChat } from "./useChat.js";
import { useCourse } from "./useCourse.js";
import { request } from "./courses.js";
import { useServerStatus } from "./useServerStatus.js";

const TITLES = {
  "": "LectureLens: ask a course, land on the minute",
  "#/study": "Study · LectureLens",
  "#/creator": "For creators · LectureLens",
  "#/courses": "Your courses · LectureLens",
};

// Pages live in the address after "#", which needs no server-side routing.
function useRoute() {
  const [route, setRoute] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => {
      setRoute(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

// Whether this server takes uploads, once it is awake enough to say.
function useUploads(serverStatus) {
  const [uploads, setUploads] = useState(null);
  useEffect(() => {
    if (serverStatus === "ready") request("/uploads").then(setUploads, () => setUploads({ enabled: false }));
  }, [serverStatus]);
  return uploads;
}

export default function App() {
  const route = useRoute();
  // Asked here so the server starts waking while the landing page is read.
  const serverStatus = useServerStatus();
  // Held here so leaving the workspace mid-answer doesn't lose it.
  const chat = useChat({ storageKey: "lecturelens_chat_history" });
  const course = useCourse(serverStatus);
  const uploads = useUploads(serverStatus);

  // Uploaded courses opened this visit stay mounted, so their chats carry on.
  const [openIds, setOpenIds] = useState([]);
  const inRoute = route.match(/^#\/course\/([\w-]+)$/)?.[1];
  if (inRoute && !openIds.includes(inRoute)) setOpenIds([...openIds, inRoute]);
  const forget = (id) => setOpenIds((ids) => ids.filter((open) => open !== id));

  const title = inRoute ? TITLES["#/study"] : TITLES[route] || TITLES[""];

  // A new page gets its own tab title, and the keyboard starts at its top.
  const shown = useRef(route);
  useEffect(() => {
    document.title = title;
    if (shown.current === route) return;
    shown.current = route;
    document.querySelector(".brand")?.focus();
  }, [route, title]);

  function page() {
    if (inRoute) return null;
    if (route === "#/study") return <Study serverStatus={serverStatus} chat={chat} course={course} />;
    if (route === "#/creator") return <Creator />;
    if (route === "#/courses") return <Courses uploads={uploads} onDeleted={forget} />;
    return <Landing uploadsOpen={uploads?.enabled} />;
  }

  return (
    <>
      {page()}
      {openIds.map((id) => (
        <UploadedCourse key={id} id={id} visible={id === inRoute} serverStatus={serverStatus} />
      ))}
    </>
  );
}
