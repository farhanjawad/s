"use client";

import { useEffect, useState } from "react";
import { PortalStatus } from "./portal-primitives";

type Question = {
  questionId: string;
  position: number;
  body: string;
  options: Array<{ label: string; body: string }>;
};

export function ExamRunner({ attemptId }: { attemptId: string }) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [sessionToken, setSessionToken] = useState("");
  const [deadline, setDeadline] = useState<string | null>(null);
  const [state, setState] = useState("Loading");
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const updateOnline = () => setOffline(!navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    fetch(`/api/portal/exams/${encodeURIComponent(attemptId)}`, { cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error(await response.text());
        return response.json();
      })
      .then(data => {
        setQuestions(data.questions ?? []);
        setSessionToken(data.sessionToken ?? "");
        setDeadline(data.deadlineAt ?? null);
        setState("Ready");
      })
      .catch(() => setState("Could not load this exam"));
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, [attemptId]);

  async function save(question: Question) {
    if (!sessionToken || offline) {
      setState("Offline - answers are pending server confirmation");
      return;
    }
    setState("Saving");
    const response = await fetch("/api/portal/exams/autosave", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        attemptId,
        sessionToken,
        questionId: question.questionId,
        selectedLabels: answers[question.questionId] ?? [],
        isFlagged: flags[question.questionId] ?? false,
      }),
    });
    setState(response.ok ? "Confirmed by server" : "Pending - server confirmation required");
  }

  async function submit() {
    if (!sessionToken) return;
    setState("Submitting");
    const response = await fetch("/api/portal/exams/submit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        attemptId,
        sessionToken,
        submitKey: crypto.randomUUID(),
      }),
    });
    setState(response.ok ? "Submitted" : "Submission pending reconciliation");
  }

  const question = questions[current];
  return (
    <section aria-live="polite">
      <PortalStatus tone={offline ? "warning" : "neutral"}>{offline ? "Offline - pending server confirmation" : state}</PortalStatus>
      {deadline ? <p role="timer">Server deadline: {new Date(deadline).toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })} (Asia/Dhaka)</p> : null}
      {question ? (
        <>
          <nav aria-label="Question palette" className="portal-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(44px, 44px))" }}>
            {questions.map((item, index) => (
              <button
                key={item.questionId}
                type="button"
                aria-current={index === current ? "step" : undefined}
                aria-label={`Question ${index + 1}${answers[item.questionId]?.length ? ", answered" : ", unanswered"}${flags[item.questionId] ? ", flagged" : ""}`}
                onClick={() => setCurrent(index)}
                style={{ minWidth: "44px", minHeight: "44px" }}
              >
                {index + 1}
              </button>
            ))}
          </nav>
          <article className="portal-card" style={{ marginTop: "16px" }}>
            <h2>Question {question.position + 1}</h2>
            <p>{question.body}</p>
            {question.options.map(option => (
              <label key={option.label} style={{ display: "block", minHeight: "44px" }}>
                <input
                  type="checkbox"
                  checked={(answers[question.questionId] ?? []).includes(option.label)}
                  onChange={event => {
                    const selected = answers[question.questionId] ?? [];
                    setAnswers({
                      ...answers,
                      [question.questionId]: event.target.checked
                        ? [...selected, option.label]
                        : selected.filter(label => label !== option.label),
                    });
                  }}
                />
                {" "}{option.label}. {option.body}
              </label>
            ))}
            <button type="button" onClick={() => setFlags({ ...flags, [question.questionId]: !flags[question.questionId] })} style={{ minHeight: "44px" }}>
              {flags[question.questionId] ? "Remove review flag" : "Flag for review"}
            </button>
            <button type="button" onClick={() => save(question)} style={{ minHeight: "44px", marginLeft: "8px" }}>Save answer</button>
          </article>
        </>
      ) : <PortalStatus tone="neutral">No live questions are available.</PortalStatus>}
      {questions.length ? <button type="button" onClick={submit} style={{ minHeight: "44px", marginTop: "16px" }}>Submit exam</button> : null}
    </section>
  );
}
