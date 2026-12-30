import { memo } from "react";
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
            const link = {
              type: "link",
              url: `#cite-${found.push({ ...citation, first: i === 0 }) - 1}`,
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

function Answer({ text, sources, streaming, onOpenSource }) {
  const found = [];
  const components = {
    a({ href, children }) {
      if (!href?.startsWith("#cite-")) {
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
    },
  };

  return (
    <div className="answer">
      <Markdown
        remarkPlugins={[[remarkCitations, { found }]]}
        components={components}
        // No raw HTML is ever rendered (react-markdown escapes it). Images are
        // dropped too: loading one would call whatever address the text names.
        disallowedElements={["img"]}
      >
        {streaming ? closeOpenMarkdown(text) : text}
      </Markdown>
    </div>
  );
}

export default memo(Answer);
