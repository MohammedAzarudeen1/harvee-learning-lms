import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../api/client.js";
import {
  AlertBanner,
  EmptyState,
  SkeletonDashboard,
} from "../../components/Feedback.jsx";
import {
  AwardIcon,
  BookIcon,
  ClipboardCheckIcon,
  UsersIcon,
} from "../../components/Icons.jsx";

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    apiRequest("/admin/dashboard")
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Failed to load admin dashboard.");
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
    return <SkeletonDashboard cards={4} />;
  }

  const stats = data?.stats || {
    totalStudents: 0,
    totalCourses: 0,
    totalTests: 0,
    totalAttempts: 0,
  };
  const recentEnrollments = data?.recentEnrollments || [];
  const recentSubmissions = data?.recentSubmissions || [];

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Admin Dashboard</h1>
          <p className="muted-text">
            Monitor students, courses, online tests, and recent activity.
          </p>
        </div>
        <div className="header-actions">
          <Link to="/admin/courses" className="btn-secondary">
            Manage courses
          </Link>
          <Link to="/admin/tests" className="btn-primary">
            Manage tests
          </Link>
        </div>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError("")} />

      <section className="metrics-grid metrics-4" aria-label="Platform totals">
        <article className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Total Students</span>
            <span className="metric-icon-chip">
              <UsersIcon />
            </span>
          </div>
          <strong className="metric-value">{stats.totalStudents}</strong>
          <span className="metric-hint">Registered learners</span>
        </article>

        <article className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Total Courses</span>
            <span className="metric-icon-chip">
              <BookIcon />
            </span>
          </div>
          <strong className="metric-value">{stats.totalCourses}</strong>
          <span className="metric-hint">Active &amp; draft catalog</span>
        </article>

        <article className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Total Tests</span>
            <span className="metric-icon-chip">
              <ClipboardCheckIcon />
            </span>
          </div>
          <strong className="metric-value">{stats.totalTests}</strong>
          <span className="metric-hint">Online MCQ modules</span>
        </article>

        <article className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Test Attempts</span>
            <span className="metric-icon-chip">
              <AwardIcon />
            </span>
          </div>
          <strong className="metric-value">{stats.totalAttempts}</strong>
          <span className="metric-hint">Graded submissions</span>
        </article>
      </section>

      <div className="two-col-grid">
        <section className="surface-card">
          <h2 className="card-heading">Recent Student Enrollments</h2>
          {recentEnrollments.length === 0 ? (
            <EmptyState
              title="No enrollments yet"
              description="Student course enrollments will appear here."
            />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Course</th>
                    <th>Enrolled</th>
                  </tr>
                </thead>
                <tbody>
                  {recentEnrollments.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="cell-primary">{item.studentName}</div>
                        <div className="cell-secondary">{item.studentEmail}</div>
                      </td>
                      <td>{item.courseTitle}</td>
                      <td className="cell-nowrap">{formatDate(item.enrolledAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="surface-card">
          <h2 className="card-heading">Recent Test Submissions</h2>
          {recentSubmissions.length === 0 ? (
            <EmptyState
              title="No test submissions yet"
              description="Completed student test attempts will appear here."
            />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Test</th>
                    <th>Score</th>
                    <th>Submitted</th>
                    <th>Review</th>
                  </tr>
                </thead>
                <tbody>
                  {recentSubmissions.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="cell-primary">{item.studentName}</div>
                        <div className="cell-secondary">{item.courseTitle}</div>
                      </td>
                      <td>{item.testTitle}</td>
                      <td className="cell-nowrap">
                        <span className="score-pill">
                          {item.score}/{item.totalQuestions} ({item.percentage}%)
                        </span>
                      </td>
                      <td className="cell-nowrap">{formatDate(item.submittedAt)}</td>
                      <td className="cell-nowrap">
                        <Link
                          to={`/admin/attempts/${item.id}`}
                          className="btn-secondary btn-sm"
                        >
                          Review
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
