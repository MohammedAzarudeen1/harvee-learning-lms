import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../api/client.js";
import { AlertBanner, EmptyState, SkeletonCards } from "../../components/Feedback.jsx";
import { XIcon } from "../../components/Icons.jsx";

export default function StudentCoursesPage() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [enrollingId, setEnrollingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [enrollmentFilter, setEnrollmentFilter] = useState("all");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadCourses = useCallback(async () => {
    try {
      const data = await apiRequest("/courses");
      setCourses(data.courses || []);
    } catch (err) {
      setError(err.message || "Failed to load courses.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  async function handleEnroll(course) {
    setError("");
    setSuccess("");
    setEnrollingId(course.id);
    try {
      await apiRequest(`/courses/${course.id}/enroll`, { method: "POST" });
      setSuccess(`Enrolled in "${course.title}".`);
      await loadCourses();
    } catch (err) {
      setError(err.message || "Could not enroll in course.");
    } finally {
      setEnrollingId(null);
    }
  }

  if (loading) {
    return <SkeletonCards count={3} />;
  }

  const needle = searchQuery.trim().toLowerCase();
  const visibleCourses = courses.filter((course) => {
    if (enrollmentFilter === "enrolled" && !course.isEnrolled) return false;
    if (enrollmentFilter === "available" && course.isEnrolled) return false;
    if (
      needle &&
      !course.title.toLowerCase().includes(needle) &&
      !(course.description || "").toLowerCase().includes(needle)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Browse Courses</h1>
          <p className="muted-text">
            Explore active courses and enroll to unlock online tests.
          </p>
        </div>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError("")} />
      <AlertBanner
        variant="success"
        message={success}
        onDismiss={() => setSuccess("")}
      />

      {courses.length > 0 ? (
        <div className="filter-bar">
          <div className="filter-pills" role="group" aria-label="Filter catalog">
            {[
              { value: "all", label: "All" },
              { value: "available", label: "Available" },
              { value: "enrolled", label: "Enrolled" },
            ].map((tab) => (
              <button
                key={tab.value}
                type="button"
                className={`btn-sm ${
                  enrollmentFilter === tab.value ? "btn-primary" : "btn-secondary"
                }`}
                onClick={() => setEnrollmentFilter(tab.value)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="search-input-wrap">
            <input
              type="text"
              className="filter-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search courses..."
              aria-label="Search course catalog"
            />
            {searchQuery ? (
              <button
                type="button"
                className="search-clear-btn"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
              >
                <XIcon size={14} />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {visibleCourses.length === 0 ? (
        <EmptyState
          title={
            courses.length === 0
              ? "No active courses available"
              : "No matching courses"
          }
          description={
            courses.length === 0
              ? "Check back soon when an administrator publishes new courses."
              : "Try adjusting your search or filter selection."
          }
        />
      ) : (
        <div className="catalog-grid">
          {visibleCourses.map((course) => (
            <article key={course.id} className="catalog-card">
              <img
                src={course.thumbnail}
                alt={course.title}
                className="catalog-thumb"
                onError={(e) => {
                  e.currentTarget.src =
                    "https://placehold.co/640x360/e2e8f0/0f172a?text=Course";
                }}
              />
              <div className="catalog-body">
                <div className="card-title-row">
                  <h3>{course.title}</h3>
                  {course.isEnrolled ? (
                    <span className="status-pill pill-success">Enrolled</span>
                  ) : null}
                </div>
                <p className="muted-text">{course.description}</p>
                <div className="meta-row">
                  <span>{course.activeTestCount ?? 0} active test(s)</span>
                </div>
                <div className="card-actions">
                  <Link
                    to={`/student/courses/${course.id}`}
                    className="btn-secondary btn-sm"
                  >
                    View details
                  </Link>
                  {!course.isEnrolled ? (
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      disabled={enrollingId === course.id}
                      onClick={() => handleEnroll(course)}
                    >
                      {enrollingId === course.id ? "Enrolling..." : "Enroll"}
                    </button>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
