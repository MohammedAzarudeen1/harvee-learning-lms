import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../api/client.js";
import {
  AlertBanner,
  EmptyState,
  ProgressBar,
  SkeletonDashboard,
} from "../../components/Feedback.jsx";
import {
  ArrowRightIcon,
  AwardIcon,
  BookIcon,
  ClipboardCheckIcon,
  ClockIcon,
} from "../../components/Icons.jsx";

export default function StudentDashboardPage() {
  const [enrollments, setEnrollments] = useState([]);
  const [tests, setTests] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiRequest("/courses/enrolled"),
      apiRequest("/tests"),
      apiRequest("/tests/history"),
    ])
      .then(([enrollRes, testsRes, historyRes]) => {
        if (cancelled) return;
        setEnrollments(enrollRes.enrollments || []);
        setTests(testsRes.tests || []);
        setHistory(historyRes.history || []);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Failed to load your dashboard.");
        }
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

  const averageScore =
    history.length > 0
      ? Math.round(
          history.reduce((sum, item) => sum + (item.percentage || 0), 0) /
            history.length,
        )
      : 0;

  const nextTestByCourse = new Map();
  let nextPendingTest = null;
  for (const t of tests) {
    if (t.attemptStatus !== "submitted" && t.questionCount > 0) {
      if (!nextTestByCourse.has(t.courseId)) {
        nextTestByCourse.set(t.courseId, t);
      }
      if (!nextPendingTest) {
        nextPendingTest = t;
      }
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>My Learning Dashboard</h1>
          <p className="muted-text">
            Track your active courses, progress, and online tests.
          </p>
        </div>
        <Link to="/student/courses" className="btn-primary">
          <span>Browse courses</span>
          <ArrowRightIcon />
        </Link>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError("")} />

      <section className="bento-hero-grid" aria-label="Learning summary">
        <article className="bento-spotlight">
          <div className="bento-spotlight-top">
            <span className="eyebrow-pill">
              <ClockIcon size={14} />
              <span>{nextPendingTest ? "Up next" : "All caught up"}</span>
            </span>
            {nextPendingTest ? (
              <>
                <h2>{nextPendingTest.title}</h2>
                <p className="muted-text">
                  {nextPendingTest.courseTitle} · {nextPendingTest.questionCount}{" "}
                  questions · {nextPendingTest.durationMinutes} min
                </p>
              </>
            ) : (
              <>
                <h2>Ready for your next course</h2>
                <p className="muted-text">
                  Explore the course catalog to enroll in new modules and unlock
                  upcoming online assessments.
                </p>
              </>
            )}
          </div>
          <div className="card-actions">
            {nextPendingTest ? (
              <Link
                to={`/student/tests/${nextPendingTest.id}`}
                className="btn-primary"
              >
                <span>
                  {nextPendingTest.attemptStatus === "in_progress"
                    ? "Continue test"
                    : "Start test"}
                </span>
                <ArrowRightIcon />
              </Link>
            ) : (
              <Link to="/student/courses" className="btn-secondary">
                Explore catalog
              </Link>
            )}
          </div>
        </article>

        <div className="bento-kpi-stack">
          <article className="metric-card">
            <div className="metric-top">
              <span className="metric-label">Enrolled Courses</span>
              <span className="metric-icon-chip">
                <BookIcon />
              </span>
            </div>
            <strong className="metric-value">{enrollments.length}</strong>
          </article>

          <article className="metric-card">
            <div className="metric-top">
              <span className="metric-label">Completed Tests</span>
              <span className="metric-icon-chip">
                <ClipboardCheckIcon />
              </span>
            </div>
            <strong className="metric-value">{history.length}</strong>
          </article>

          <article className="metric-card">
            <div className="metric-top">
              <span className="metric-label">Average Score</span>
              <span className="metric-icon-chip">
                <AwardIcon />
              </span>
            </div>
            <strong className="metric-value">
              {history.length > 0 ? `${averageScore}%` : "—"}
            </strong>
          </article>
        </div>
      </section>

      <section className="page-stack">
        <h2 className="card-heading">My Enrolled Courses</h2>
        {enrollments.length === 0 ? (
          <EmptyState
            title="You have not enrolled in any courses yet"
            description="Browse available courses to enroll and start taking tests."
            action={
              <Link to="/student/courses" className="btn-primary">
                Browse courses
              </Link>
            }
          />
        ) : (
          <div className="course-grid">
            {enrollments.map((item) => {
              const isArchived = Boolean(item.course.archived);
              const isDisabled = item.course.status === "disabled" && !isArchived;
              const isCompleted = item.progressPercent >= 100;
              const pendingTest =
                isArchived || isDisabled ? null : nextTestByCourse.get(item.course.id);
              return (
                <article key={item.enrollmentId} className="student-course-card">
                  <img
                    src={item.course.thumbnail}
                    alt={item.course.title}
                    className="course-thumb-md"
                    onError={(e) => {
                      e.currentTarget.src =
                        "https://placehold.co/640x360/e2e8f0/0f172a?text=Course";
                    }}
                  />
                  <div className="student-course-body">
                    <div className="card-title-row">
                      <h3>{item.course.title}</h3>
                      <span
                        className={`status-pill ${
                          isArchived || isDisabled
                            ? "pill-muted"
                            : isCompleted
                              ? "pill-success"
                              : "pill-info"
                        }`}
                      >
                        {isArchived
                          ? "Archived"
                          : isDisabled
                            ? "Disabled"
                            : isCompleted
                              ? "Completed"
                              : "In Progress"}
                      </span>
                    </div>

                    <div className="progress-block">
                      <ProgressBar percent={item.progressPercent} />
                      <div className="progress-meta">
                        <span>{item.progressPercent}% complete</span>
                        <span>
                          {item.completedTestsCount}/{item.totalActiveTests} tests
                        </span>
                      </div>
                    </div>

                    <div className="card-actions">
                      <Link
                        to={`/student/courses/${item.course.id}`}
                        className="btn-secondary btn-sm"
                      >
                        View course
                      </Link>
                      {pendingTest ? (
                        <Link
                          to={`/student/tests/${pendingTest.id}`}
                          className="btn-primary btn-sm"
                        >
                          Take test
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="surface-card">
        <div className="section-header" style={{ marginBottom: 14 }}>
          <h2 className="card-heading" style={{ margin: 0 }}>
            Available Course Tests
          </h2>
          <Link to="/student/history" className="text-link">
            View test history
          </Link>
        </div>

        {tests.length === 0 ? (
          <EmptyState
            title="No tests available yet"
            description="Enroll in an active course that has published online tests."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Course</th>
                  <th>Duration</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {tests.map((test) => (
                  <tr key={test.id}>
                    <td>
                      <div className="cell-primary">{test.title}</div>
                      <div className="cell-secondary">
                        {test.questionCount} question(s)
                      </div>
                    </td>
                    <td>{test.courseTitle}</td>
                    <td className="cell-nowrap">
                      <span className="inline-meta">
                        <ClockIcon /> {test.durationMinutes} min
                      </span>
                    </td>
                    <td>
                      {test.attemptStatus === "submitted" ? (
                        <span className="score-pill">
                          {test.score}/{test.totalQuestions} ({test.percentage}%)
                        </span>
                      ) : (
                        <span className="status-pill pill-info">Ready</span>
                      )}
                    </td>
                    <td className="cell-nowrap">
                      {test.attemptStatus === "submitted" && test.attemptId ? (
                        <Link
                          to={`/student/attempts/${test.attemptId}`}
                          className="btn-secondary btn-sm"
                        >
                          Review
                        </Link>
                      ) : test.questionCount > 0 ? (
                        <Link
                          to={`/student/tests/${test.id}`}
                          className="btn-primary btn-sm"
                        >
                          {test.attemptStatus === "in_progress"
                            ? "Continue"
                            : "Start test"}
                        </Link>
                      ) : (
                        <span className="cell-secondary">No questions</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
