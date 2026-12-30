import { useState } from "react";
import { sameLesson } from "./citations.js";
import { inLesson, momentKey, percent, duration } from "./timeline.js";

// The course as a chapter list. Each lesson has its own small track showing
// which parts of it have been cited; choosing one starts a question about it.
export default function Outline({ lessons, moments, onPick, onQuiz }) {
  const modules = [...new Set(lessons.map((l) => l.module))];
  // Only what the reader has toggled. Otherwise a module is open if the course
  // is small or something in it has been cited.
  const [toggled, setToggled] = useState({});

  return (
    <ol className="outline">
      {modules.map((module) => {
        const inModule = lessons.filter((l) => l.module === module);
        const cited = moments.some((m) => inModule.some((l) => sameLesson(l, m)));
        const open = toggled[module] ?? (modules.length <= 3 || cited);
        return (
          <li key={module}>
            <button
              type="button"
              className="outline-module"
              aria-expanded={open}
              onClick={() => setToggled({ ...toggled, [module]: !open })}
            >
              <span>{module}</span>
              <small>
                {inModule.length} {inModule.length === 1 ? "lesson" : "lessons"}
                {cited && <span className="dot-cited" title="Has cited moments" />}
              </small>
            </button>
            {open && (
              <ol>
                {inModule.map((l) => (
                  <li key={l.lesson} className="outline-row">
                    <button type="button" className="outline-lesson" onClick={() => onPick(l)}>
                      <span>{l.lesson}</span>
                      <small>{duration(l.seconds)}</small>
                      <span className="track" aria-hidden="true">
                        {moments
                          .filter((m) => sameLesson(l, m))
                          .map((m) => {
                            const at = inLesson(l, m);
                            return <i key={momentKey(m)} style={{ left: percent(at.start), width: percent(at.span) }} />;
                          })}
                      </span>
                    </button>
                    {onQuiz && (
                      <button type="button" className="outline-quiz" aria-label={`Quiz on ${l.lesson}`} onClick={() => onQuiz(l)}>
                        Quiz
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </li>
        );
      })}
    </ol>
  );
}
