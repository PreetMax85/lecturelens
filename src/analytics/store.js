// Where usage events go. The interface is add(event) and all(), so a hosted
// database can replace this without touching the routes. This one keeps the
// latest events in memory and, given a file, appends them there as JSON lines.

const fs = require("fs");
const path = require("path");

const MAX_EVENTS = 5000;

function createStore({ file = null, max = MAX_EVENTS } = {}) {
  let events = [];
  if (file && fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      try {
        if (line) events.push(JSON.parse(line));
      } catch {
        // a line cut short by a crash is skipped
      }
    }
    events = events.slice(-max);
  }
  if (file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    // Rewritten on start, so the file cannot grow without end across restarts.
    fs.writeFileSync(file, events.map((e) => `${JSON.stringify(e)}\n`).join(""));
  }

  return {
    add(event) {
      events.push(event);
      if (events.length > max) events.shift();
      if (file) {
        fs.appendFile(file, `${JSON.stringify(event)}\n`, (err) => {
          if (err) console.error("[analytics] write failed:", err.message);
        });
      }
    },
    all: () => [...events],
  };
}

module.exports = { createStore };
