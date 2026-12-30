import { createContext, memo, useContext } from "react";
import Markdown from "react-markdown";
import { splitCitations, findSource, sameLesson } from "./citations.js";
import { closeOpenMarkdown } from "./markdown.js";

// A remark plugin that swaps each citation in the text for links, which are
// rendered as buttons below. It works on the parsed tree, so code blocks and
// existing links are left alone.
function remarkCitations({ found }) {
  return (tree) => {
    found.length = 0;
    const walk = (node) => {
      if (!node.children || node.type === "link") return;
      node.children = node.children.flatMap((child) => {
        if (child.type !== "text") {
          walk(child);
          return child;
        }
        return splitCitations(child.value).flatMap((part) => {
          if (typeof part === "string") return { type: "text", value: part };
          return part.flatMap((citation, i) => {
            // The lesson is named where it first appears, then only the time.
            const first = !found.some((earlier) => sameLesson(earlier, citation));
            const link = {
              type: "link",
              url: `#cite-${found.push({ ...citation, first }) - 1}`,
              children: [],
            };
            return i ? [{ type: "text", value: " " }, link] : link;
          });
        });
      });
    };
    walk(tree);
  };
}

// The excerpt a citation opens. One that matches nothing still opens, saying
// so, with the location the answer claimed.
export function citedSource(citation, sources) {
  const source = findSource(citation, sources);
  if (source) return { ...source, timestamp: citation.timestamp, excerpt: source.excerpt, verified: true };
  const lesson = sources.find((s) => sameLesson(s, citation));
  return {
    module: lesson?.module ?? citation.module,
    lesson: lesson?.lesson ?? citation.lesson,
    timestamp: citation.timestamp,
    verified: false,
  };
}

// What a link needs to render, passed through context so that `components`
// stays the same object on every streamed piece. A new one each time would
// remount the buttons, losing focus and clicks mid-answer.
const AnswerContext = createContext(null);

function Link({ href, children }) {
  const { found, sources, onOpenSource } = useContext(AnswerContext);
  if (!href?.startsWith("#cite-")) {
    // An unsafe address arrives emptied, so only its text is kept.
    if (!href) return children;
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  const citation = found[Number(href.slice(6))];
  if (!citation) return null;
  const source = citedSource(citation, sources);
  // While streaming, the sources are already here, so this holds mid-answer.
  const unverified = !source.verified && sources.length > 0;
  return (
    <button
      type="button"
      className={unverified ? "cite cite-unverified" : "cite"}
      onClick={() => onOpenSource(source)}
      aria-label={`${unverified ? "Unverified citation" : "Source"}: ${citation.module}, ${citation.lesson}, ${citation.timestamp}`}
    >
      {citation.first && <span className="cite-lesson">{citation.lesson}</span>}
      <span className="cite-time">{citation.timestamp}</span>
      {unverified && <span aria-hidden="true">?</span>}
    </button>
  );
}

const COMPONENTS = { a: Link };

function Answer({ text, sources, streaming, onOpenSource }) {
  const found = [];
  return (
    <div className="answer">
      <AnswerContext.Provider value={{ found, sources, onOpenSource }}>
        <Markdown
          remarkPlugins={[[remarkCitations, { found }]]}
          components={COMPONENTS}
          // No raw HTML is ever rendered (react-markdown escapes it). Images are
          // dropped too: loading one would call whatever address the text names.
          disallowedElements={["img"]}
        >
          {streaming ? closeOpenMarkdown(text) : text}
        </Markdown>
      </AnswerContext.Provider>
    </div>
  );
}

export default memo(Answer);
