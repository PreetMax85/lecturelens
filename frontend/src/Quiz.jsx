import { useEffect, useRef, useState } from "react";
import { request } from "./courses.js";

function Question({ number, data, onOpenSource }) {
  const [picked, setPicked] = useState(null);
  const answered = picked !== null;

  return (
    <fieldset className="quiz-question">
      <legend>
        {number}. {data.question}
      </legend>
      {data.options.map((option, i) => {
        const verdict = answered && i === data.answer ? "right" : answered && i === picked ? "wrong" : "";
        return (
          <label key={i} className={verdict}>
            <input
              type="radio"
              name={`q${number}`}
              checked={picked === i}
              disabled={answered && picked !== i}
              onChange={() => !answered && setPicked(i)}
            />
            <span>{option}</span>
            {verdict && <small>{verdict === "right" ? "Correct answer" : "Your answer"}</small>}
          </label>
        );
      })}
      <p role="status">
        {answered && (picked === data.answer ? "That's right. " : "Not quite. ")}
        {answered && (
          <button type="button" className="quiet" onClick={() => onOpenSource({ ...data.source, verified: true })}>
            Where it's taught: <span className="source-range-inline">{data.source.timestamp}</span>
          </button>
        )}
      </p>
    </fieldset>
  );
}

export default function Quiz({ lesson, onOpenSource, onClose }) {
  const [questions, setQuestions] = useState(null);
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(0);
  const headingRef = useRef(null);

  useEffect(() => headingRef.current.focus(), []);

  useEffect(() => {
    let cancelled = false;
    setProblem("");
    request("/quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ module: lesson.module, lesson: lesson.lesson }),
    })
      .then((data) => !cancelled && setQuestions(data.questions))
      .catch((err) => !cancelled && setProblem(err instanceof TypeError ? "Couldn't reach the server." : err.message));
    return () => {
      cancelled = true;
    };
  }, [lesson, attempt]);

  return (
    <section className="quiz" aria-labelledby="quiz-title">
      <div className="quiz-inner">
        <button type="button" className="quiet" onClick={onClose}>
          Back to the chat
        </button>
        <h2 id="quiz-title" ref={headingRef} tabIndex={-1}>
          {lesson.lesson}
        </h2>
        <p className="note">Written by a model from this lesson, so check anything that looks off.</p>
        {!questions && !problem && <p role="status">Writing the questions…</p>}
        {problem && (
          <div className="notice" role="alert">
            <p>{problem}</p>
            <button type="button" className="quiet" onClick={() => setAttempt(attempt + 1)}>
              Try again
            </button>
          </div>
        )}
        {questions?.map((q, i) => (
          <Question key={i} number={i + 1} data={q} onOpenSource={onOpenSource} />
        ))}
      </div>
    </section>
  );
}
