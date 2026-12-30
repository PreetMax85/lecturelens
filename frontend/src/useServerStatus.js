import { useEffect, useState } from "react";
import { API_BASE } from "./api.js";

// The backend runs on a free tier that sleeps when idle and takes up to a
// minute to wake. Ping it on page load so it starts waking while the visitor
// reads, and only call it "waking" if it is actually slow.
const WAKE_BANNER_DELAY_MS = 2500;
const WAKE_RETRY_MS = 3000;
const WAKE_TIMEOUT_MS = 120000;

// "checking" | "waking" | "ready" | "down"
export function useServerStatus() {
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    let cancelled = false;
    const bannerTimer = setTimeout(() => {
      if (!cancelled) setStatus((s) => (s === "checking" ? "waking" : s));
    }, WAKE_BANNER_DELAY_MS);

    (async () => {
      const deadline = Date.now() + WAKE_TIMEOUT_MS;
      while (!cancelled && Date.now() < deadline) {
        try {
          const res = await fetch(`${API_BASE}/health`);
          if (res.ok) {
            if (!cancelled) setStatus("ready");
            return;
          }
        } catch {
          // still booting (or offline) - retry until the deadline
        }
        await new Promise((r) => setTimeout(r, WAKE_RETRY_MS));
      }
      if (!cancelled) setStatus("down");
    })();

    return () => {
      cancelled = true;
      clearTimeout(bannerTimer);
    };
  }, []);

  return status;
}
