import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../api/client.js";
import { AlertBanner, EmptyState, SkeletonDashboard } from "../../components/Feedback.jsx";

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function TestHistoryPage() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    apiRequest("/tests/history")
      .then((data) => {
        if (!cancelled) setHistory(data.history || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Failed to load test history.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <SkeletonDashboard cards={3} />;
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Test History & Results</h1>
          <p className="muted-text">
            View your submitted online tests, scores, and question reviews.
          </p>
        </div>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError("")} />

      {history.length === 0 ? (
        <EmptyState
          title="No completed tests yet"
          description="Submit a test from your enrolled courses to see your score here."
          action={
            <Link to="/student" className="btn-primary">
              Go to dashboard
            </Link>
          }
        />
      ) : (
        <section className="surface-card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Course</th>
                  <th>Score</th>
                  <th>Submitted</th>
                  <th>Review</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item.attemptId}>
                    <td className="cell-primary">{item.testTitle}</td>
                    <td>{item.courseTitle}</td>
                    <td className="cell-nowrap">
                      <span className="score-pill">
                        {item.score}/{item.totalQuestions} ({item.percentage}%)
                      </span>
                    </td>
                    <td className="cell-nowrap">{formatDate(item.submittedAt)}</td>
                    <td className="cell-nowrap">
                      <Link
                        to={`/student/attempts/${item.attemptId}`}
                        className="btn-secondary btn-sm"
                      >
                        Review answers
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
