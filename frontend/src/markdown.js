// A citation still being written is hidden until its closing bracket arrives,
// rather than shown as raw text that then turns into a button.
const PARTIAL_CITATION = /\s*\(Module\s[^()\n]*$/i;

// While an answer streams in, its last line can hold an opened but not yet
// closed **bold** or `code`, which would flash as raw symbols. Close it for
// display. An open ``` block needs nothing: markdown already treats the rest
// of the text as code.
export function closeOpenMarkdown(partial) {
  if ((partial.match(/^```/gm)?.length || 0) % 2) return partial;
  const text = partial.replace(PARTIAL_CITATION, "");
  const lineStart = text.lastIndexOf("\n") + 1;
  let line = text.slice(lineStart);
  const head = text.slice(0, lineStart);
  // A marker with nothing after it yet is dropped rather than closed.
  line = line.replace(/(\*\*|`)$/, (marker) => (line.split(marker).length % 2 === 0 ? "" : marker));
  if ((line.split("`").length - 1) % 2) line += "`";
  const outsideCode = line.replace(/`[^`]*`/g, "");
  if ((outsideCode.split("**").length - 1) % 2) line += "**";
  return head + line;
}
