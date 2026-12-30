import { useEffect, useState } from "react";
import Landing from "./Landing.jsx";
import Study from "./Study.jsx";
import { useServerStatus } from "./useServerStatus.js";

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
  return route === "#/study" ? <Study serverStatus={serverStatus} /> : <Landing />;
}
