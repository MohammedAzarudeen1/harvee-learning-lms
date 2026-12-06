import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../../api/client.js";
import {
  AlertBanner,
  EmptyState,
  ProgressBar,
  Spinner,
} from "../../components/Feedback.jsx";
import { ClockIcon } from "../../components/Icons.jsx";

export default function CourseDetailPage() {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadDetail = useCallback(async () => {
    try {
      const courseRes = await apiRequest(`/courses/${id}`);
      const loadedCourse = courseRes.course;
      setCourse(loadedCourse);

      if (loadedCourse?.isEnrolled) {
        const testsRes = await apiRequest(`/tests?courseId=${id}`);
        setTests(testsRes.tests || []);
      } else {
        setTests([]);
      }
    } catch (err) {
      setError(err.message || "Failed to load course details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  async function handleEnroll() {
    setError("");
    setSuccess("");
    setEnrolling(true);
    try {
      await apiRequest(`/courses/${id}/enroll`, { method: "POST" });
      setSuccess("Successfully enrolled in this course.");
      await loadDetail();
    } catch (err) {
      setError(err.message || "Failed to enroll in course.");
    } finally {
      setEnrolling(false);
    }
  }

  if (loading) {
    return (
      <div className="page-loading">
        <Spinner label="Loading course details..." />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="page-stack">
        <AlertBanner variant="error" message={error || "Course not found."} />
        <Link to="/student/courses" className="btn-secondary">
          Back to courses
        </Link>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <div>
        <Link to="/student/courses" className="text-link">
          Back to all courses
        </Link>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError("")} />
      <AlertBanner
        variant="success"
        message={success}
        onDismiss={() => setSuccess("")}
      />

      <section className="surface-card course-hero">
        <img
          src={course.thumbnail}
          alt={course.title}
          className="course-thumb-lg"
          onError={(e) => {
            e.currentTarget.src =
              "https://placehold.co/640x360/e2e8f0/0f172a?text=Course";
          }}
        />
        <div className="course-hero-body">
          <div className="card-title-row">
            <h1>{course.title}</h1>
            <span
              className={`status-pill ${
                course.archived
                  ? "pill-muted"
                  : course.isEnrolled
                    ? "pill-success"
                    : "pill-info"
              }`}
            >
              {course.archived
                ? "Archived"
                : course.isEnrolled
                  ? "Enrolled"
                  : "Available"}
            </span>
          </div>
          <p className="muted-text">{course.description}</p>
          <div className="meta-row">
            <span>{course.activeTestCount ?? 0} active online test(s)</span>
          </div>

          {course.isEnrolled ? (
            <div className="progress-block">
              <ProgressBar percent={course.progressPercent || 0} />
              <div className="progress-meta">
                <span>{course.progressPercent || 0}% course progress</span>
              </div>
            </div>
          ) : (
            <div>
              <button
                type="button"
                className="btn-primary"
                disabled={enrolling}
                onClick={handleEnroll}
              >
                {enrolling ? "Enrolling..." : "Enroll in this course"}
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="surface-card">
        <h2 className="card-heading">Course Online Tests</h2>
        {!course.isEnrolled ? (
          <EmptyState
            title="Enroll to access tests"
            description="Only enrolled students can view and attend tests for this course."
          />
        ) : tests.length === 0 ? (
          <EmptyState
            title="No active tests yet"
            description="Your instructor has not published an active test for this course."
          />
        ) : (
          <div className="page-stack">
            {tests.map((test) => (
              <article key={test.id} className="question-item-card">
                <div className="card-title-row">
                  <div>
                    <h3>{test.title}</h3>
                    {test.description ? (
                      <p className="muted-text">{test.description}</p>
                    ) : null}
                  </div>
                  {test.attemptStatus === "submitted" && test.attemptId ? (
                    <Link
                      to={`/student/attempts/${test.attemptId}`}
                      className="btn-secondary btn-sm"
                    >
                      View result ({test.score}/{test.totalQuestions})
                    </Link>
                  ) : test.questionCount > 0 ? (
                    <Link
                      to={`/student/tests/${test.id}`}
                      className="btn-primary btn-sm"
                    >
                      {test.attemptStatus === "in_progress"
                        ? "Continue test"
                        : "Start test"}
                    </Link>
                  ) : (
                    <span className="status-pill pill-muted">No questions</span>
                  )}
                </div>
                <div className="meta-row">
                  <span className="inline-meta">
                    <ClockIcon /> {test.durationMinutes} min
                  </span>
                  <span>{test.questionCount} question(s)</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
