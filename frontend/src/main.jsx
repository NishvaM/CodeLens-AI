import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import Editor, { DiffEditor } from '@monaco-editor/react';
import './style.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const LANGS = {
  python: 'py',
  javascript: 'js',
  typescript: 'ts',
  java: 'java',
  cpp: 'cpp',
  c: 'c',
  go: 'go'
};

const SAMPLE = 'def average(numbers):\n    return sum(numbers) / len(numbers)\n\nprint(average([]))';

const KEY = 'codelens-history';

function loadHistory() {
  try {
    const h = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(h) ? h : [];
  } catch {
    return [];
  }
}

function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([text], { type: 'text/markdown' })
  );
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

const toReport = ({ review: r, language, code }) => [
  '# CodeLens AI review',
  `Score: ${r.score}/100 (estimate)`,
  r.summary,

  '## Issues',
  ...r.issues.map(
    i =>
      `- **${i.severity}, ${i.category}**${
        i.line ? ` (line ${i.line})` : ''
      }: ${i.explanation} Fix: ${i.suggestion}`
  ),

  '## Complexity',
  r.complexity,

  '## Suggested tests (not executed)',
  ...r.test_cases.map(t => `- ${t}`),

  '## Original code',
  '```' + language,
  code,
  '```',

  '## Suggested code',
  '```' + language,
  r.corrected_code,
  '```'
].join('\n\n');

function App() {
  const [language, setLanguage] = useState('python');
  const [code, setCode] = useState(SAMPLE);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [history, setHistory] = useState(loadHistory);
  const [copied, setCopied] = useState(false);

  const tooLong = code.length > 20000;
  const canReview = !busy && code.trim() && !tooLong;
  const r = result?.review;

  function saveHistory(list) {
    setHistory(list);

    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch {
      // Storage full or blocked
    }
  }

  function show(item) {
    setResult(item);
    setFilter('all');
    setCopied(false);
    setError('');
  }

  async function review() {
    if (!canReview) return;

    setBusy(true);
    show(null);

    try {
      const res = await fetch(`${API}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          code,
          language
        })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          typeof data.detail === 'string'
            ? data.detail
            : 'Invalid request. Check your code.'
        );
      }

      const item = {
        ...data,
        code,
        language,
        time: Date.now()
      };

      show(item);
      saveHistory([item, ...history].slice(0, 10));

    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function upload(e) {
    const file = e.target.files?.[0];

    e.target.value = '';

    if (!file) return;

    if (file.size > 80000) {
      return setError(
        'That file is too large. Use one under 20,000 characters.'
      );
    }

    const ext = file.name.split('.').pop().toLowerCase();

    const found = Object.keys(LANGS).find(
      l => LANGS[l] === ext
    );

    if (found) setLanguage(found);

    setCode(await file.text());
    setError('');
  }

  const levels = r
    ? [...new Set(r.issues.map(i => i.severity.toLowerCase()))]
    : [];

  const issues = r
    ? r.issues.filter(
        i =>
          filter === 'all' ||
          i.severity.toLowerCase() === filter
      )
    : [];

  return (
    <main>
      <header>
        <h1>CodeLens AI</h1>

        <p>
          Paste code and get a second pair of eyes on
          bugs, security and speed.
        </p>
      </header>

      <div className="grid">
        <section
          className="panel"
          onKeyDownCapture={e => {
            if (
              (e.ctrlKey || e.metaKey) &&
              e.key === 'Enter'
            ) {
              e.preventDefault();
              e.stopPropagation();
              review();
            }
          }}
        >
          <div className="bar">
            <select
              aria-label="Programming language"
              value={language}
              onChange={e => setLanguage(e.target.value)}
            >
              {Object.keys(LANGS).map(l => (
                <option key={l}>{l}</option>
              ))}
            </select>

            <label className="button">
              Upload file

              <input
                type="file"
                accept=".py,.js,.ts,.java,.cpp,.c,.go,.txt"
                onChange={upload}
              />
            </label>

            <button
              onClick={() => {
                setCode('');
                show(null);
              }}
            >
              Clear
            </button>

            <button
              onClick={() => {
                setCode(SAMPLE);
                setLanguage('python');
              }}
            >
              Load sample
            </button>
          </div>

          <Editor
            height="420px"
            language={language}
            theme="vs-dark"
            value={code}
            onChange={v => setCode(v || '')}
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              automaticLayout: true
            }}
          />

          <div className="bar">
            <span className={tooLong ? 'error' : 'muted'}>
              {code.length.toLocaleString()} / 20,000 characters
            </span>

            <button
              className="primary"
              disabled={!canReview}
              onClick={review}
              title="Ctrl+Enter"
            >
              {busy ? 'Reviewing…' : 'Review code'}
            </button>
          </div>

          <p className="muted note">
            Code is sent to Gemini and never executed.
            Do not submit secrets.
          </p>
        </section>

        <section className="panel results" aria-live="polite">

          {error && (
            <p className="error">{error}</p>
          )}

          {!r && !error && (
            <p className="muted">
              {busy
                ? 'Reading your code…'
                : 'Press Review code, or Ctrl+Enter, to see findings here.'}
            </p>
          )}

          {r && (
            <>
              <div className="score">
                <strong>{r.score}</strong>
                <span className="muted">
                  out of 100, estimated
                </span>
              </div>

              <meter
                min="0"
                max="100"
                low="50"
                high="80"
                optimum="100"
                value={r.score}
              />

              <p>{r.summary}</p>

              <div className="bar flush">
                <button
                  onClick={() =>
                    download(
                      'codelens-review.md',
                      toReport(result)
                    )
                  }
                >
                  Download report
                </button>
              </div>

              <h2>Issues ({r.issues.length})</h2>

              {levels.length > 1 && (
                <div className="chips">
                  {['all', ...levels].map(l => (
                    <button
                      key={l}
                      aria-pressed={filter === l}
                      onClick={() => setFilter(l)}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              )}

              {issues.map((i, n) => (
                <article
                  key={n}
                  data-level={i.severity.toLowerCase()}
                >
                  <b>
                    {i.severity}: {i.category}
                    {i.line ? `, line ${i.line}` : ''}
                  </b>

                  <p>{i.explanation}</p>
                  <p>{i.suggestion}</p>
                </article>
              ))}

              <h2>Complexity</h2>
              <p>{r.complexity}</p>

              <h2>Suggested tests (not executed)</h2>

              <ul>
                {r.test_cases.map((t, n) => (
                  <li key={n}>{t}</li>
                ))}
              </ul>

              {/* Updated Ruff static analysis section */}

              {result.language === 'python' && (
                <>
                  <h2>Ruff static analysis</h2>

                  {result.static_analysis_error ? (
                    <p className="muted">
                      {result.static_analysis_error}
                      {' '}Gemini AI review is still available.
                    </p>

                  ) : Array.isArray(result.static_findings) ? (

                    result.static_findings.length > 0 ? (

                      result.static_findings.map((f, n) => (
                        <p key={n}>
                          {f.code}, line {f.location.row}: {f.message}
                        </p>
                      ))

                    ) : (
                      <p>No Ruff findings.</p>
                    )

                  ) : (
                    <p className="muted">
                      Static analysis results are unavailable.
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>

      {r && (
        <section className="panel">
          <div className="bar">
            <h2>Suggested changes</h2>

            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    r.corrected_code
                  );

                  setCopied(true);

                } catch {
                  setError(
                    'Could not copy. Select the code and copy it manually.'
                  );
                }
              }}
            >
              {copied ? 'Copied' : 'Copy code'}
            </button>

            <button
              onClick={() => {
                setCode(r.corrected_code);
                setLanguage(result.language);
              }}
            >
              Apply to editor
            </button>
          </div>

          <DiffEditor
            height="400px"
            language={result.language}
            theme="vs-dark"
            original={result.code}
            modified={r.corrected_code}
            keepCurrentOriginalModel
            keepCurrentModifiedModel
            options={{
              readOnly: true,
              minimap: { enabled: false }
            }}
          />

          <p className="muted note">
            AI suggestions may be wrong.
            Test before using them.
          </p>
        </section>
      )}

      {history.length > 0 && (
        <section className="panel history">
          <div className="bar">
            <h2>Recent reviews</h2>

            <button onClick={() => saveHistory([])}>
              Delete history
            </button>
          </div>

          <p className="muted note">
            Saved in this browser only.
          </p>

          {history.map(h => (
            <button
              key={h.time}
              disabled={busy}
              onClick={() => {
                setCode(h.code);
                setLanguage(h.language);
                show(h);
              }}
            >
              <b>{h.review.score}</b>

              <span>
                {h.language}:{' '}
                {h.code.trim().split('\n')[0].slice(0, 60)}
              </span>

              <small>
                {new Date(h.time).toLocaleString()}
              </small>
            </button>
          ))}
        </section>
      )}
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);