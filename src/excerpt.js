// The words shown under a citation. The course transcripts are third-party
// text, so a student sees only the opening of an excerpt: never more than
// MAX_CHARS, and never the whole of a short one.

const MAX_CHARS = 300;
const MAX_SHARE = 0.6;

function excerptOf(text = "") {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  // one character of the cap is left for the ellipsis
  const limit = Math.min(MAX_CHARS - 1, Math.floor(clean.length * MAX_SHARE));
  const cut = clean.slice(0, limit + 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : limit)}…`;
}

module.exports = { excerptOf, MAX_CHARS };
