import { useState } from "react";

const KEY = "lecturelens_theme";

// index.html sets the starting theme before the page paints; this flips it.
export function ThemeToggle() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || "light");
  const next = theme === "dark" ? "light" : "dark";
  function flip() {
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // the choice just won't be remembered
    }
  }
  return (
    <button type="button" className="quiet" onClick={flip} aria-label={`Switch to ${next} theme`}>
      {next === "dark" ? "Dark" : "Light"}
    </button>
  );
}
