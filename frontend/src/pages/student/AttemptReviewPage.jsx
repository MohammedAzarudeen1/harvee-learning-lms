import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../../api/client.js";
import { AlertBanner, Spinner } from "../../components/Feedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

export default function AttemptReviewPage() {
  const { attemptId } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const backPath = isAdmin ? "/admin" : "/student/history";
  const backLabel = isAdmin ? "Back to dashboard" : "Back to test history";

  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    apiRequest(`/tests/attempts/${attemptId}`)
      .then((data) => {
        if (!cancelled) setReview(data.review);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not load attempt review.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attemptId]);

  if (loading) {
    return (
      <div className="page-loading">
        <Spinner label="Loading test review..." />
      </div>
    );
  }

  if (!review) {
    return (
      <div className="page-stack">
        <AlertBanner variant="error" message={error || "Review not found."} />
        <Link to={backPath} className="btn-secondary">
          {backLabel}
        </Link>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <div>
        <Link to={backPath} className="text-link">
          {backLabel}
        </Link>
      </div>

      <section className="surface-card">
        <div className="section-header">
          <div>
            <h1>{review.testTitle}</h1>
            <p className="muted-text">{review.courseTitle}</p>
          </div>
          <span className="score-pill score-pill-lg">
            Score: {review.score}/{review.totalQuestions} ({review.percentage}%)
          </span>
        </div>
      </section>

      <div className="page-stack">
        {(review.questions || []).map((q, idx) => (
          <article key={q.id} className="surface-card">
            <div className="card-title-row">
              <h2 className="question-title" style={{ margin: 0 }}>
                {idx + 1}. {q.prompt}
              </h2>
              <span
                className={`status-pill ${
                  q.isCorrect ? "pill-success" : "pill-danger"
                }`}
              >
                {q.isCorrect ? "Correct" : "Incorrect"}
              </span>
            </div>

            <ul className="option-preview-list" style={{ marginTop: 12 }}>
              {q.options.map((opt, oIdx) => {
                const isCorrectOpt = oIdx === q.correctOptionIndex;
                const isSelectedOpt = oIdx === q.selectedOptionIndex;
                const rowClass = isCorrectOpt
                  ? "option-is-correct"
                  : isSelectedOpt
                    ? "option-is-wrong"
                    : "";
                return (
                  <li key={oIdx} className={rowClass}>
                    <span>{opt}</span>
                    <span className="cell-secondary">
                      {isCorrectOpt && isSelectedOpt
                        ? "Your answer (Correct)"
                        : isCorrectOpt
                          ? "Correct answer"
                          : isSelectedOpt
                            ? "Your answer"
                            : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
}
