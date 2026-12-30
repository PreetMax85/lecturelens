import { useState } from "react";
import Answer from "./Answer.jsx";
import Brand from "./Brand.jsx";
import CourseStrip from "./CourseStrip.jsx";
import SourcePanel from "./SourcePanel.jsx";
import { ThemeToggle } from "./theme.jsx";
import example from "./example.json";

// The front door. Everything here runs in the browser from example.json, so it
// reads the same whether or not the server is awake.
export default function Landing({ uploadsOpen }) {
  const [source, setSource] = useState({ ...example.sources[0], verified: true });

  return (
    <div className="landing">
      <header className="topbar">
        <Brand />
        <div className="topbar-actions">
          {uploadsOpen && <a href="#/courses">Add your course</a>}
          <a href="#/creator">For creators</a>
          <a href="https://github.com/PreetMax85/lecturelens">Source code</a>
          <ThemeToggle />
        </div>
      </header>

      <main>
        <section className="hero">
          <h1>
            Ask a question. Land on the <em>minute</em> it was taught.
          </h1>
          <div>
            <p>
              LectureLens answers students from a video course's own subtitles, and cites the module, lesson and
              timestamp behind each answer. Built for long courses, where finding the right two minutes is the hard
              part.
            </p>
            <p className="hero-actions">
              <a className="button primary" href="#/study">
                Ask the React Native course
              </a>
              <span>22 hours, 89 lectures</span>
            </p>
          </div>
        </section>

        <section className="example" aria-labelledby="example-title">
          <h2 id="example-title">One question, start to finish</h2>
          <p className="note">
            From a short sample course on how the web works, written for this project. Press a timestamp.
          </p>
          <div className="example-frame">
            <CourseStrip lessons={example.lessons} moments={example.sources} active={source} onOpen={setSource} />
            <div className="example-body">
              <div>
                <h3 className="question">{example.question}</h3>
                <div className="reply">
                  <Answer text={example.answer} sources={example.sources} onOpenSource={setSource} />
                </div>
              </div>
              <SourcePanel source={source} lessons={example.lessons} inline />
            </div>
          </div>
        </section>

        <section className="how">
          <h2>What it does, and where it stops</h2>
          <dl>
            <dt>It points, it doesn't replace</dt>
            <dd>
              An answer is a few paragraphs and the places to watch. A source shows only the opening words of what
              was said.
            </dd>
            <dt>It checks its own citations</dt>
            <dd>
              Each cited time is compared with the excerpts the answer was written from. One that doesn't match is
              marked, not hidden.
            </dd>
            <dt>It says when the course doesn't cover something</dt>
            <dd>And it turns away questions that have nothing to do with the course.</dd>
            <dt>It shows creators where students struggle</dt>
            <dd>
              Which lessons get asked about, which questions were answered badly and which lessons students go back
              to. <a href="#/creator">See the dashboard with sample data</a>.
            </dd>
            <dt>It is measured, including the misses</dt>
            <dd>
              On 38 labelled questions about the React Native course, the exact passage was among the excerpts
              used 27 times, and the right lesson 33 times.{" "}
              <a href="https://github.com/PreetMax85/lecturelens#evaluation">How that was measured</a>.
            </dd>
          </dl>
        </section>
      </main>
    </div>
  );
}
