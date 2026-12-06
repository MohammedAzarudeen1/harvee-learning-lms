import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../../api/client.js";
import { AlertBanner, Spinner } from "../../components/Feedback.jsx";
import { ClockIcon } from "../../components/Icons.jsx";

function formatRemaining(seconds) {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function getDraftStorageKey(testId, attemptId) {
  return `elearning_test_draft_${testId}_${attemptId}`;
}

function loadDraftAnswers(testId, attemptId) {
  if (!attemptId) return {};
  try {
    const raw = window.localStorage.getItem(getDraftStorageKey(testId, attemptId));
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveDraftAnswers(testId, attemptId, answers) {
  if (!attemptId) return;
  try {
    window.localStorage.setItem(
      getDraftStorageKey(testId, attemptId),
      JSON.stringify(answers),
    );
  } catch {
    // Ignore storage errors in restricted browser contexts
  }
}

function clearDraftAnswers(testId, attemptId) {
  if (!attemptId) return;
  try {
    window.localStorage.removeItem(getDraftStorageKey(testId, attemptId));
  } catch {
    // Ignore storage errors in restricted browser contexts
  }
}

export default function TestPlayerPage() {
  const { id } = useParams();
  const [overview, setOverview] = useState(null);
  const [attemptId, setAttemptId] = useState(null);
  const [test, setTest] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const autoSubmittedRef = useRef(false);
  const answersRef = useRef({});
  answersRef.current = answers;

  const startOrResumeAttempt = useCallback(async () => {
    setStarting(true);
    setError("");
    try {
      const data = await apiRequest(`/tests/${id}/start`, { method: "POST" });
      if (data.expiredFinalized && data.result) {
        clearDraftAnswers(id, data.result.attemptId);
        setResult({ ...data.result, expired: true });
        return;
      }
      const activeAttemptId = data.attempt?.id || null;
      setAttemptId(activeAttemptId);
      setTest(data.test);
      setQuestions(data.questions || []);
      setAnswers(loadDraftAnswers(id, activeAttemptId));
      const remaining = Math.max(
        0,
        Math.floor(
          (new Date(data.attempt.expiresAt).getTime() - Date.now()) / 1000,
        ),
      );
      setSecondsLeft(remaining);
    } catch (err) {
      setError(err.message || "Unable to start this test.");
    } finally {
      setStarting(false);
    }
  }, [id]);

  const submitAnswers = useCallback(
    async (currentAnswers) => {
      if (submitting || result) return;
      setSubmitting(true);
      setError("");
      try {
        const formatted = Object.entries(currentAnswers).map(
          ([questionId, selectedOptionIndex]) => ({
            questionId,
            selectedOptionIndex,
          }),
        );
        const data = await apiRequest(`/tests/${id}/submit`, {
          method: "POST",
          body: { answers: formatted },
        });
        clearDraftAnswers(id, attemptId);
        setResult(data.result);
      } catch (err) {
        if (err.status === 400 && /expired/i.test(err.message || "")) {
          try {
            const finalized = await apiRequest(`/tests/${id}/start`, { method: "POST" });
            if (finalized.expiredFinalized && finalized.result) {
              clearDraftAnswers(id, attemptId);
              setResult({ ...finalized.result, expired: true });
              return;
            }
          } catch {
            // Fall through to show the original error
          }
        }
        setError(err.message || "Failed to submit test.");
      } finally {
        setSubmitting(false);
      }
    },
    [id, attemptId, submitting, result],
  );

  useEffect(() => {
    let cancelled = false;
    apiRequest(`/tests/${id}`)
      .then(async (data) => {
        if (cancelled) return;
        const details = data.test;
        setOverview(details);
        if (details?.attemptStatus === "in_progress") {
          await startOrResumeAttempt();
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Unable to load test details.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, startOrResumeAttempt]);

  useEffect(() => {
    if (secondsLeft === null || result) return undefined;
    if (secondsLeft <= 0) {
      if (!autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void submitAnswers(answersRef.current);
      }
      return undefined;
    }

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [secondsLeft, result, submitAnswers]);

  function handleSelectOption(questionId, optIdx) {
    setAnswers((prev) => {
      const next = { ...prev, [questionId]: optIdx };
      saveDraftAnswers(id, attemptId, next);
      return next;
    });
  }

  function handleManualSubmit() {
    const answered = Object.keys(answers).length;
    if (
      answered < questions.length &&
      !window.confirm(
        `You have ${questions.length - answered} unanswered question(s). Submit test anyway?`,
      )
    ) {
      return;
    }
    void submitAnswers(answers);
  }

  if (loading || starting) {
    return (
      <div className="page-loading">
        <Spinner
          label={starting ? "Starting your online test..." : "Loading test overview..."}
        />
      </div>
    );
  }

  if (result) {
    return (
      <section className="surface-card result-card">
        <p className="starter-eyebrow">
          {result.expired ? "Time Expired — Test Finalized" : "Test Submitted"}
        </p>
        <h1>{test?.title || overview?.title || "Assessment Complete"}</h1>
        <p className="result-score">
          {result.score} / {result.totalQuestions} ({result.percentage}%)
        </p>
        <p className="muted-text">
          {result.expired
            ? "Your test duration expired before submission, so the attempt was finalized and saved to your history."
            : "Your score has been calculated and saved to your test history."}
        </p>
        <div className="card-actions" style={{ marginTop: 20 }}>
          <Link
            to={`/student/attempts/${result.attemptId}`}
            className="btn-primary"
          >
            Review answers
          </Link>
          <Link to="/student" className="btn-secondary">
            Back to dashboard
          </Link>
        </div>
      </section>
    );
  }

  if (!test && overview) {
    if (overview.attemptStatus === "submitted" && overview.attemptId) {
      return (
        <section className="surface-card result-card">
          <p className="starter-eyebrow">Already Submitted</p>
          <h1>{overview.title}</h1>
          <p className="muted-text">
            {overview.courseTitle} · You have already completed this test.
          </p>
          <div className="card-actions" style={{ marginTop: 12 }}>
            <Link
              to={`/student/attempts/${overview.attemptId}`}
              className="btn-primary"
            >
              Review answers
            </Link>
            <Link to="/student" className="btn-secondary">
              Back to dashboard
            </Link>
          </div>
        </section>
      );
    }

    return (
      <div className="page-stack">
        <AlertBanner variant="error" message={error} onDismiss={() => setError("")} />
        <section className="surface-card result-card">
          <p className="starter-eyebrow">{overview.courseTitle || "Online Assessment"}</p>
          <h1>{overview.title}</h1>
          {overview.description ? (
            <p className="muted-text">{overview.description}</p>
          ) : null}

          <div className="overview-meta-grid">
            <span className="status-pill pill-info">
              <ClockIcon /> {overview.durationMinutes} min duration
            </span>
            <span className="status-pill pill-muted">
              {overview.questionCount ?? 0} multiple-choice question(s)
            </span>
          </div>

          <p className="muted-text">
            The countdown timer begins as soon as you click &ldquo;Begin test&rdquo;
            and auto-submits when time runs out.
          </p>

          <div className="card-actions" style={{ marginTop: 12 }}>
            <button
              type="button"
              className="btn-primary"
              disabled={(overview.questionCount ?? 0) === 0}
              onClick={() => void startOrResumeAttempt()}
            >
              {(overview.questionCount ?? 0) === 0 ? "No questions yet" : "Begin test"}
            </button>
            <Link to="/student" className="btn-secondary">
              Back to dashboard
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (!test) {
    return (
      <div className="page-stack">
        <AlertBanner variant="error" message={error || "Cannot load test."} />
        <Link to="/student" className="btn-secondary">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const answeredCount = Object.keys(answers).length;
  const isUrgent = secondsLeft !== null && secondsLeft <= 60;

  return (
    <div className="page-stack">
      <section className="surface-card test-sticky-bar">
        <div>
          <h1 style={{ margin: "0 0 4px", fontSize: "1.25rem" }}>{test.title}</h1>
          <p className="muted-text">
            {answeredCount} of {questions.length} answered
          </p>
        </div>
        <div className="timer-actions">
          <span className={`timer-badge ${isUrgent ? "timer-urgent" : ""}`}>
            <ClockIcon />
            <span>{formatRemaining(secondsLeft ?? 0)}</span>
          </span>
          <button
            type="button"
            className="btn-primary"
            disabled={submitting}
            onClick={handleManualSubmit}
          >
            {submitting ? "Submitting..." : "Submit test"}
          </button>
        </div>
      </section>

      <AlertBanner variant="error" message={error} onDismiss={() => setError("")} />

      <div className="page-stack">
        {questions.map((q, idx) => (
          <article key={q.id} className="surface-card">
            <h2 className="question-title">
              {idx + 1}. {q.prompt}
            </h2>
            <div className="choice-list" role="radiogroup" aria-label={q.prompt}>
              {q.options.map((opt, optIdx) => {
                const isSelected = answers[q.id] === optIdx;
                return (
                  <label
                    key={optIdx}
                    className={`choice-item ${isSelected ? "choice-selected" : ""}`}
                  >
                    <input
                      type="radio"
                      name={`question-${q.id}`}
                      checked={isSelected}
                      onChange={() => handleSelectOption(q.id, optIdx)}
                    />
                    <span>{opt}</span>
                  </label>
                );
              })}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
