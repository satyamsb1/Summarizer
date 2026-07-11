import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import "./App.css";
import { isSupabaseConfigured, supabase } from "./lib/supabaseClient";
import { Login } from "./components/Login";

type ActionItem = {
  item: string;
  owner: string | null;
  deadline: string | null;
};

type SummaryResponse = {
  id: string;
  title: string;
  summary: string;
  action_items: ActionItem[];
  decisions: { text: string }[];
  open_questions: { text: string }[];
  word_count: number;
  created_at: string;
};

const starterNotes = `Project sync for the Atlas launch.\n\nWe agreed to keep the rollout date on Friday, but QA needs one more pass on the notification flow. Sam will send the customer update, Priya will confirm the final copy, and the design team will review the onboarding cards.\n\nOpen question: do we want to gate the feature behind the beta flag for the first 48 hours?`;

function summaryToText(summary: SummaryResponse): string {
  const lines: string[] = [summary.title, "=".repeat(summary.title.length), ""];
  lines.push("SUMMARY", summary.summary, "");

  lines.push("ACTION ITEMS");
  if (summary.action_items.length === 0) lines.push("- None");
  summary.action_items.forEach((item) => {
    const owner = item.owner ? ` (owner: ${item.owner})` : "";
    const deadline = item.deadline ? ` [due: ${item.deadline}]` : "";
    lines.push(`- ${item.item}${owner}${deadline}`);
  });
  lines.push("");

  lines.push("DECISIONS");
  if (summary.decisions.length === 0) lines.push("- None");
  summary.decisions.forEach((d) => lines.push(`- ${d.text}`));
  lines.push("");

  lines.push("OPEN QUESTIONS");
  if (summary.open_questions.length === 0) lines.push("- None");
  summary.open_questions.forEach((q) => lines.push(`- ${q.text}`));

  return lines.join("\n");
}

function downloadSummary(summary: SummaryResponse) {
  const blob = new Blob([summaryToText(summary)], {
    type: "text/plain;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  const safeTitle =
    summary.title
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase()
      .slice(0, 40) || "summary";
  anchor.download = `${safeTitle}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function App() {
  const [notes, setNotes] = useState(starterNotes);
  const [fileName, setFileName] = useState<string | null>(null);
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [history, setHistory] = useState<SummaryResponse[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

  const wordCount = useMemo(() => {
    const trimmed = notes.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [notes]);

  const refreshHistory = async () => {
    if (!isSupabaseConfigured || !session?.access_token) return;
    try {
      const res = await fetch(`${apiBaseUrl}/api/summaries`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) return;
      const payload = (await res.json()) as { data?: SummaryResponse[] };
      setHistory(payload.data ?? []);
    } catch {
      /* history is non-critical; ignore fetch errors */
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !session) {
      setHistory([]);
      return;
    }
    refreshHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  const handleCopy = async () => {
    if (!summary) return;
    try {
      await navigator.clipboard.writeText(summaryToText(summary));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard may be blocked; ignore */
    }
  };

  const loadTxtFile = async (file: File) => {
    const text = await file.text();
    setFileName(file.name);
    setNotes(text);
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (session?.access_token) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }

      const response = await fetch(`${apiBaseUrl}/api/summarize`, {
        method: "POST",
        headers,
        body: JSON.stringify({ text: notes }),
      });

      const payload = (await response.json()) as
        | SummaryResponse
        | { error?: string };

      if (!response.ok) {
        throw new Error(
          "error" in payload && payload.error
            ? payload.error
            : "Unable to summarize notes.",
        );
      }

      setSummary(payload as SummaryResponse);
      void refreshHistory();
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Something went wrong.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  if (isSupabaseConfigured && !authReady) {
    return (
      <main className="auth-shell">
        <p className="auth-subtitle">Loading…</p>
      </main>
    );
  }

  if (isSupabaseConfigured && !session) {
    return <Login />;
  }

  return (
    <main className="app-shell">
      {session ? (
        <div className="account-bar">
          <span className="account-email">{session.user.email}</span>
          <button
            className="logout-button"
            type="button"
            onClick={handleLogout}>
            Log out
          </button>
        </div>
      ) : null}
      {!isSupabaseConfigured ? (
        <div className="config-banner">
          Add your Supabase keys to <code>client/.env</code> and restart to
          enable login.
        </div>
      ) : null}
      <section className="hero-card">
        <div className="hero-copy">
          <p className="eyebrow">MeetNotes AI</p>
          <h1>Turn meeting notes into a structured summary in one pass.</h1>
          <p className="hero-text">
            Paste raw notes, upload a transcript, and get back the summary,
            action items, decisions, and open questions in a clean format.
          </p>

          <div className="hero-metrics">
            <div>
              <strong>{wordCount}</strong>
              <span>words detected</span>
            </div>
            <div>
              <strong>4</strong>
              <span>structured sections</span>
            </div>
            <div>
              <strong>Ready</strong>
              <span>for API wiring</span>
            </div>
          </div>
        </div>

        <div className="hero-panel">
          <div className="panel-header">
            <span className="status-dot" />
            <span>Summarization workspace</span>
          </div>

          <form className="input-form" onSubmit={handleSubmit}>
            <label className="upload-box" htmlFor="file-upload">
              <span>Upload a .txt transcript</span>
              <small>
                {fileName ??
                  "Drop in a file or keep working from the starter notes below."}
              </small>
              <input
                id="file-upload"
                type="file"
                accept=".txt"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    await loadTxtFile(file);
                  }
                }}
              />
            </label>

            <label className="textarea-label" htmlFor="notes-input">
              Meeting notes
            </label>
            <textarea
              id="notes-input"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Paste meeting notes, transcript excerpts, or rough bullets here..."
              rows={12}
            />

            {error ? <div className="error-banner">{error}</div> : null}

            <button
              className="primary-button"
              type="submit"
              disabled={isLoading || notes.trim().length === 0}>
              {isLoading ? "Summarizing..." : "Generate summary"}
            </button>
          </form>
        </div>
      </section>

      <section className="content-grid">
        <article className="summary-card">
          <div className="card-heading">
            <p>Output preview</p>
            <div className="card-heading-actions">
              <span>
                {summary
                  ? `Updated ${new Date(summary.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
                  : "Waiting for first summary"}
              </span>
              {summary ? (
                <>
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={handleCopy}>
                    {copied ? "Copied!" : "Copy"}
                  </button>
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={() => downloadSummary(summary)}>
                    Download .txt
                  </button>
                </>
              ) : null}
            </div>
          </div>

          {summary ? (
            <div className="summary-body">
              <h2>{summary.title}</h2>
              <p>{summary.summary}</p>

              <div className="summary-section">
                <h3>Action items</h3>
                <ul>
                  {summary.action_items.map((item) => (
                    <li key={item.item}>
                      <strong>{item.item}</strong>
                      <span>
                        {item.owner ?? "Unassigned"}{" "}
                        {item.deadline ? `· ${item.deadline}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="summary-section split-layout">
                <div>
                  <h3>Decisions</h3>
                  <ul>
                    {summary.decisions.map((decision) => (
                      <li key={decision.text}>{decision.text}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3>Open questions</h3>
                  <ul>
                    {summary.open_questions.map((question) => (
                      <li key={question.text}>{question.text}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <h2>Structured output will appear here.</h2>
              <p>
                The base interface is wired so the first backend implementation
                can drop in without changing the layout.
              </p>
            </div>
          )}
        </article>

        <aside className="sidebar-stack">
          <article className="mini-card">
            <p className="card-label">Workflow</p>
            <ol>
              <li>Capture raw notes or upload a transcript.</li>
              <li>Send them to the summarization API.</li>
              <li>Store the structured result for history and export.</li>
            </ol>
          </article>

          <article className="mini-card history-card">
            <p className="card-label">Your summaries</p>
            <div className="history-list">
              {history.length === 0 ? (
                <p className="history-empty">
                  {isSupabaseConfigured
                    ? "No saved summaries yet. Generate one to see it here."
                    : "Configure Supabase and sign in to save history."}
                </p>
              ) : (
                history.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className="history-item"
                    onClick={() => setSummary(entry)}>
                    <div>
                      <h4>{entry.title}</h4>
                      <p>{entry.summary}</p>
                    </div>
                    <span>
                      {new Date(entry.created_at).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                  </button>
                ))
              )}
            </div>
          </article>
        </aside>
      </section>
    </main>
  );
}

export default App;
