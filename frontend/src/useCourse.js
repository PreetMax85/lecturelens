import { useEffect, useState } from "react";
import { API_BASE } from "./api.js";

// Shown until the server has sent the real thing, and if it can't.
const FALLBACK = {
  title: "Complete Mobile Developer: React Native and Expo",
  starters: [
    "Do I have to pick between Expo and React Native?",
    "My list gets laggy with hundreds of items. What should I use?",
    "Where is Google sign-in set up?",
    "How do I keep data on the phone?",
  ],
  lessons: [],
};

const RETRY_MS = 5000;

export function useCourse(serverStatus) {
  const [course, setCourse] = useState(FALLBACK);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (serverStatus !== "ready") return;
    let cancelled = false;
    let timer;
    const load = (triesLeft) =>
      fetch(`${API_BASE}/course`)
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
        .then((data) => {
          if (cancelled) return;
          setCourse(data);
          setFailed(false);
        })
        .catch(() => {
          if (cancelled) return;
          setFailed(true);
          if (triesLeft) timer = setTimeout(load, RETRY_MS, triesLeft - 1);
        });
    load(3);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [serverStatus]);

  return { ...course, unavailable: failed || serverStatus === "down" };
}
