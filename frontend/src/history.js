// The recent conversation sent with each question, so the backend can
// resolve follow-ups like "what about on iOS?". Only complete exchanges are
// sent: a reply that failed or was stopped, and a question whose reply never
// arrived (lost to a reload mid-answer, say), would otherwise read as real
// turns.
const HISTORY_LIMIT = 8;
const MAX_CHARS = 2000; // the server drops longer entries

const complete = (m) => m?.role === "assistant" && !m.failed && !m.pending && !m.stopped;

export function chatHistory(messages) {
  return messages
    .filter((m, i) => (m.role === "user" ? complete(messages[i + 1]) : complete(m) && messages[i - 1]?.role === "user"))
    .slice(-HISTORY_LIMIT)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
}
