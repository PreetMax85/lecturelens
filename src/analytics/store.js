// Where usage events go. The interface is add(event) and all(), so a hosted
// database can replace this without touching the routes. This one keeps events
// in memory and, given a file, appends them there as JSON lines.
//
// Answers are capped apart from votes and opens, and a repeated vote or open
// replaces itself, so no amount of clicking pushes real questions out.

const fs = require("fs");
const path = require("path");

const MAX_EVENTS = 5000;

function keyOf(e) {
  if (e.type === "vote") return `vote|${e.answerId}`;
  if (e.type === "open") return `open|${e.answerId}|${e.module}|${e.lesson}`;
  return `${e.type}|${e.id}`;
}

function createStore({ file = null, max = MAX_EVENTS } = {}) {
  const answers = new Map();
  const reactions = new Map();

  // True if this changed anything.
  function keep(event) {
    const map = event.type === "answer" ? answers : reactions;
    const key = keyOf(event);
    if (JSON.stringify(map.get(key)) === JSON.stringify(event)) return false;
    map.set(key, event);
    if (map.size > max) map.delete(map.keys().next().value);
    return true;
  }

  const all = () => [...answers.values(), ...reactions.values()];
  const line = (event) => `${JSON.stringify(event)}\n`;

  // A file that can't be used costs the history, never the server.
  let target = file;
  if (file) {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const saved = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
      for (const text of saved.split("\n")) {
        try {
          const event = JSON.parse(text);
          if (typeof event?.type === "string") keep(event);
        } catch {
          // a blank line, or one cut short by a crash
        }
      }
      // Rewritten on start, so the file cannot grow without end across restarts.
      fs.writeFileSync(file, all().map(line).join(""));
    } catch (err) {
      console.error("[analytics] keeping events in memory only:", err.message);
      target = null;
    }
  }

  return {
    add(event) {
      if (!keep(event) || !target) return;
      fs.appendFile(target, line(event), (err) => {
        if (err) console.error("[analytics] write failed:", err.message);
      });
    },
    all,
  };
}

module.exports = { createStore };
