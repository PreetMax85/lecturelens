import { useEffect, useRef, useState } from "react";
import Creator from "./Creator.jsx";
import Landing from "./Landing.jsx";
import Study from "./Study.jsx";
import { useChat } from "./useChat.js";
import { useServerStatus } from "./useServerStatus.js";

const TITLES = {
  "": "LectureLens: ask a course, land on the minute",
  "#/study": "Study · LectureLens",
  "#/creator": "For creators · LectureLens",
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

export default function App() {
  const route = useRoute();
  // Asked here so the server starts waking while the landing page is read.
  const serverStatus = useServerStatus();
  // Held here so leaving the workspace mid-answer doesn't lose it.
  const chat = useChat({ storageKey: "lecturelens_chat_history" });
  const title = TITLES[route] || TITLES[""];

  // A new page gets its own tab title, and the keyboard starts at its top.
  const shown = useRef(route);
  useEffect(() => {
    document.title = title;
    if (shown.current === route) return;
    shown.current = route;
    document.querySelector(".brand")?.focus();
  }, [route, title]);

  if (route === "#/study") return <Study serverStatus={serverStatus} chat={chat} />;
  return route === "#/creator" ? <Creator /> : <Landing />;
}
