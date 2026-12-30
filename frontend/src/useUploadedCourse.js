import { useEffect, useState } from "react";
import { request } from "./courses.js";

const POLL_MS = 1000;

// An uploaded course, asked for again until it has finished indexing.
export function useUploadedCourse(id) {
  const [course, setCourse] = useState(null);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    let timer;
    setCourse(null);
    setProblem("");
    async function load() {
      try {
        const data = await request(`/courses/${id}`);
        if (cancelled) return;
        setCourse(data);
        setProblem("");
        if (data.status === "indexing") timer = setTimeout(load, POLL_MS);
      } catch (err) {
        if (cancelled) return;
        // A 404 is final. Anything else may be a server still waking.
        setProblem(err.status === 404 ? err.message : "Couldn't reach the server. Trying again…");
        if (err.status !== 404) timer = setTimeout(load, 5 * POLL_MS);
      }
    }
    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [id]);

  return { course, problem };
}
