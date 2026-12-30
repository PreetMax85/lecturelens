import { useEffect, useState } from "react";
import Brand from "./Brand.jsx";
import { ThemeToggle } from "./theme.jsx";
import { API_BASE } from "./api.js";
import sample from "./creatorSample.json";

const KEY = "lecturelens_creator_key";

const REASONS = {
  declined: "Course had no answer",
  weak: "Weak match",
  unverified: "Citation didn't check out",
  "thumbs down": "Thumbs down",
};

function readKey() {
  try {
    return sessionStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}

// One measure, ranked, with each value written beside its bar.
function Ranked({ rows, unit, empty }) {
  if (!rows.length) return <p className="note">{empty}</p>;
  const most = Math.max(...rows.map((r) => r.count));
  return (
    <ol className="ranked">
      {rows.map((r) => (
        <li key={`${r.module}|${r.lesson}`}>
          <span className="ranked-name">
            {r.lesson} <small>{r.module}</small>
          </span>
          <span className="ranked-value">
            {r.count}
            <span className="sr-only"> {unit}</span>
          </span>
          <span className="ranked-bar" aria-hidden="true">
            <i style={{ width: `${(r.count / most) * 100}%` }} />
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function Creator() {
  const [key, setKey] = useState(readKey);
  const [draft, setDraft] = useState("");
  const [live, setLive] = useState(null);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    setProblem("");
    fetch(`${API_BASE}/creator/stats`, { headers: { Authorization: `Bearer ${key}` } })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        if (cancelled) return;
        setLive(body);
        try {
          sessionStorage.setItem(KEY, key);
        } catch {
          // asked again next visit
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setLive(null);
        // fetch itself rejects with a TypeError when nothing answered
        setProblem(err instanceof TypeError ? "Couldn't reach the server. It may still be waking up." : err.message);
        setKey("");
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  function forget() {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // nothing was kept
    }
    setLive(null);
    setKey("");
  }

  const data = live || sample;
  const { totals } = data;

  return (
    <div className="creator">
      <header className="topbar">
        <Brand />
        <div className="topbar-actions">
          <a className="topbar-link" href="#/study">
            Study view
          </a>
          <ThemeToggle />
        </div>
      </header>

      <main>
        <div className="creator-head">
          <div>
            <h1>Where your students get stuck</h1>
            {live ? (
              <p>
                <strong className="badge">Live data</strong> Since the server last started keeping events. No names,
                addresses or accounts are recorded.
              </p>
            ) : (
              <p>
                <strong className="badge badge-sample">Sample data</strong> Invented numbers about the sample course,
                to show what you would see.
              </p>
            )}
          </div>
          {live ? (
            <button type="button" className="quiet" onClick={forget}>
              Back to sample data
            </button>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setKey(draft.trim());
              }}
            >
              <label htmlFor="creator-key">Creator access key</label>
              <div>
                <input
                  id="creator-key"
                  type="password"
                  autoComplete="off"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button type="submit" className="quiet">
                  {key ? "Loading…" : "Show my data"}
                </button>
              </div>
            </form>
          )}
        </div>
        {problem && (
          <p className="warning" role="alert">
            {problem}
          </p>
        )}

        <dl className="totals">
          <div>
            <dt>Questions asked</dt>
            <dd>{totals.questions}</dd>
          </div>
          <div>
            <dt>Answered badly</dt>
            <dd>{totals.poor}</dd>
          </div>
          <div>
            <dt>Thumbs up</dt>
            <dd>{totals.up}</dd>
          </div>
          <div>
            <dt>Thumbs down</dt>
            <dd>{totals.down}</dd>
          </div>
        </dl>

        <section>
          <h2>Questions to fix</h2>
          <p className="note">Newest first. These are the gaps in the course, or in the answers.</p>
          {data.trouble.length ? (
            <ul className="trouble">
              {data.trouble.map((t, i) => (
                <li key={i}>
                  <p>{t.question || <span className="note">Question text isn't stored</span>}</p>
                  <small>{t.lesson ? `${t.lesson.lesson}, ${t.lesson.module}` : "No lesson matched"}</small>
                  <span className="reasons">
                    {t.reasons.map((r) => (
                      <span key={r}>{REASONS[r] || r}</span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="note">Nothing yet.</p>
          )}
        </section>

        <div className="creator-columns">
          <section>
            <h2>Most-asked lessons</h2>
            <p className="note">Questions whose best match was in the lesson.</p>
            <Ranked rows={data.topics} unit="questions" empty="No questions yet." />
          </section>
          <section>
            <h2>Lessons students go back to</h2>
            <p className="note">Times a source from the lesson was opened.</p>
            <Ranked rows={data.revisited} unit="opens" empty="No sources opened yet." />
          </section>
        </div>
      </main>
    </div>
  );
}
