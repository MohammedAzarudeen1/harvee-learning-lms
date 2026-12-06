import { useCallback, useEffect, useState } from "react";
import { apiRequest, formatApiError } from "../../api/client.js";
import {
  AlertBanner,
  EmptyState,
  ProgressBar,
  Spinner,
} from "../../components/Feedback.jsx";
import { UsersIcon, XIcon } from "../../components/Icons.jsx";

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const EMPTY_FORM = {
  title: "",
  description: "",
  thumbnail: "",
  status: "active",
};

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [rosterModal, setRosterModal] = useState(null);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const loadCourses = useCallback(async () => {
    try {
      const query = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
      const data = await apiRequest(`/courses${query}`);
      setCourses(data.courses || []);
    } catch (err) {
      setError(formatApiError(err, "Failed to load courses."));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  function validateForm() {
    const errs = {};
    if (form.title.trim().length < 3) {
      errs.title = "Title must be at least 3 characters";
    }
    if (form.description.trim().length < 10) {
      errs.description = "Description must be at least 10 characters";
    }
    if (form.thumbnail.trim()) {
      const thumb = form.thumbnail.trim();
      if (!/^\/images\/[a-zA-Z0-9._-]+$/.test(thumb)) {
        try {
          const u = new URL(thumb);
          if (u.protocol !== "http:" && u.protocol !== "https:") {
            errs.thumbnail = "Thumbnail must start with http://, https://, or /images/";
          }
        } catch {
          errs.thumbnail = "Enter a valid image URL or leave blank";
        }
      }
    }
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    const errs = validateForm();
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        status: form.status,
        ...(form.thumbnail.trim() ? { thumbnail: form.thumbnail.trim() } : {}),
      };

      if (editingId) {
        await apiRequest(`/courses/${editingId}`, {
          method: "PUT",
          body: payload,
        });
        setSuccess("Course updated.");
      } else {
        await apiRequest("/courses", {
          method: "POST",
          body: payload,
        });
        setSuccess("Course created.");
      }

      setForm(EMPTY_FORM);
      setEditingId(null);
      setFormErrors({});
      await loadCourses();
    } catch (err) {
      setError(err.message || "Failed to save course.");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(course) {
    setEditingId(course.id);
    setForm({
      title: course.title,
      description: course.description,
      thumbnail: course.thumbnail || "",
      status: course.status,
    });
    setFormErrors({});
    setError("");
    setSuccess("");
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
  }

  async function handleToggleStatus(course) {
    setError("");
    setSuccess("");
    const nextStatus = course.status === "active" ? "disabled" : "active";
    try {
      await apiRequest(`/courses/${course.id}/status`, {
        method: "PATCH",
        body: { status: nextStatus },
      });
      setSuccess(
        `Course "${course.title}" is now ${nextStatus === "active" ? "enabled" : "disabled"}.`,
      );
      await loadCourses();
    } catch (err) {
      setError(err.message || "Could not change course status.");
    }
  }

  async function handleDelete(course) {
    if (
      !window.confirm(
        `Delete "${course.title}"? Courses with enrolled students or test attempts will be archived to preserve student records; unused drafts are permanently deleted.`,
      )
    ) {
      return;
    }
    setError("");
    setSuccess("");
    try {
      const res = await apiRequest(`/courses/${course.id}`, { method: "DELETE" });
      if (editingId === course.id) cancelEdit();
      setSuccess(res.message || `Deleted "${course.title}".`);
      await loadCourses();
    } catch (err) {
      setError(err.message || "Could not delete course.");
    }
  }

  async function openEnrolledStudents(course) {
    setError("");
    setRosterLoading(true);
    setRosterModal({ course, students: [] });
    try {
      const data = await apiRequest(`/courses/${course.id}/students`);
      setRosterModal({ course: data.course, students: data.students || [] });
    } catch (err) {
      setRosterModal(null);
      setError(err.message || "Failed to load enrolled students.");
    } finally {
      setRosterLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="page-loading">
        <Spinner label="Loading courses..." />
      </div>
    );
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Course Management</h1>
          <p className="muted-text">
            Create, edit, enable/disable courses, and inspect enrolled students.
          </p>
        </div>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError("")} />
      <AlertBanner
        variant="success"
        message={success}
        onDismiss={() => setSuccess("")}
      />

      <div className="admin-split">
        <section className="surface-card">
          <h2 className="card-heading">
            {editingId ? "Edit Course" : "Create New Course"}
          </h2>
          <form onSubmit={handleSubmit} noValidate className="stack-form">
            <div className="form-field">
              <label htmlFor="course-title">Course title</label>
              <input
                id="course-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. React & Node.js Fundamentals"
                aria-invalid={Boolean(formErrors.title)}
              />
              {formErrors.title ? (
                <span className="field-error">{formErrors.title}</span>
              ) : null}
            </div>

            <div className="form-field">
              <label htmlFor="course-desc">Description</label>
              <textarea
                id="course-desc"
                rows={4}
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
                placeholder="Describe what students will learn..."
                aria-invalid={Boolean(formErrors.description)}
              />
              {formErrors.description ? (
                <span className="field-error">{formErrors.description}</span>
              ) : null}
            </div>

            <div className="form-field">
              <label htmlFor="course-thumb">Thumbnail URL (optional)</label>
              <input
                id="course-thumb"
                type="url"
                value={form.thumbnail}
                onChange={(e) =>
                  setForm((f) => ({ ...f, thumbnail: e.target.value }))
                }
                placeholder="https://example.com/course-cover.png"
                aria-invalid={Boolean(formErrors.thumbnail)}
              />
              {formErrors.thumbnail ? (
                <span className="field-error">{formErrors.thumbnail}</span>
              ) : null}
            </div>

            <div className="form-field">
              <label htmlFor="course-status">Status</label>
              <select
                id="course-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="active">Active (visible to students)</option>
                <option value="disabled">Disabled (hidden from students)</option>
              </select>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save changes"
                    : "Create course"}
              </button>
              {editingId ? (
                <button type="button" className="btn-secondary" onClick={cancelEdit}>
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
        </section>

        <section className="page-stack">
          <div className="filter-bar">
            <div className="filter-pills" role="group" aria-label="Filter courses by status">
              {[
                { value: "", label: "All" },
                { value: "active", label: "Active" },
                { value: "disabled", label: "Disabled" },
              ].map((tab) => (
                <button
                  key={tab.value || "all"}
                  type="button"
                  className={`btn-sm ${
                    statusFilter === tab.value ? "btn-primary" : "btn-secondary"
                  }`}
                  onClick={() => setStatusFilter(tab.value)}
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
                aria-label="Search courses"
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

          {(() => {
            const needle = searchQuery.trim().toLowerCase();
            const filteredCourses = needle
              ? courses.filter(
                  (c) =>
                    c.title.toLowerCase().includes(needle) ||
                    (c.description || "").toLowerCase().includes(needle),
                )
              : courses;

            if (filteredCourses.length === 0) {
              return (
                <EmptyState
                  title={courses.length === 0 ? "No courses found" : "No matching courses"}
                  description={
                    courses.length === 0
                      ? "Use the form on the left to add a course or switch status filter."
                      : "Try clearing your search text."
                  }
                />
              );
            }

            return filteredCourses.map((course) => (
              <article key={course.id} className="course-manage-card">
                <img
                  src={course.thumbnail}
                  alt={course.title}
                  className="course-thumb-sm"
                  onError={(e) => {
                    e.currentTarget.src =
                      "https://placehold.co/640x360/e2e8f0/0f172a?text=Course";
                  }}
                />
                <div className="course-manage-body">
                  <div className="card-title-row">
                    <h3>{course.title}</h3>
                    <span
                      className={`status-pill ${
                        course.status === "active" ? "pill-active" : "pill-muted"
                      }`}
                    >
                      {course.status === "active" ? "Active" : "Disabled"}
                    </span>
                  </div>
                  <p className="muted-text">{course.description}</p>
                  <div className="meta-row">
                    <span>{course.enrolledCount ?? 0} enrolled</span>
                    <span>{course.activeTestCount ?? 0} active tests</span>
                  </div>
                  <div className="card-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => startEdit(course)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => handleToggleStatus(course)}
                    >
                      {course.status === "active" ? "Disable" : "Enable"}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => openEnrolledStudents(course)}
                    >
                      <UsersIcon />
                      <span>Students</span>
                    </button>
                    <button
                      type="button"
                      className="btn-danger btn-sm"
                      onClick={() => handleDelete(course)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            ));
          })()}
        </section>
      </div>

      {rosterModal ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="roster-modal-title"
        >
          <div className="modal-panel">
            <div className="section-header">
              <h2 id="roster-modal-title">
                Enrolled Students — {rosterModal.course.title}
              </h2>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => setRosterModal(null)}
              >
                Close
              </button>
            </div>
            {rosterLoading ? (
              <div className="page-loading">
                <Spinner label="Loading enrolled students..." />
              </div>
            ) : rosterModal.students.length === 0 ? (
              <EmptyState
                title="No students enrolled"
                description="Students who enroll in this course will appear here."
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Enrolled</th>
                      <th>Progress</th>
                      <th>Completed Tests</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rosterModal.students.map((st) => (
                      <tr key={st.enrollmentId}>
                        <td>
                          <div className="cell-primary">{st.name}</div>
                          <div className="cell-secondary">{st.email}</div>
                        </td>
                        <td className="cell-nowrap">{formatDate(st.enrolledAt)}</td>
                        <td style={{ minWidth: 160 }}>
                          <div className="progress-inline">
                            <ProgressBar percent={st.progressPercent} />
                            <span>{st.progressPercent}%</span>
                          </div>
                        </td>
                        <td className="cell-nowrap">
                          {st.completedTestsCount}/{st.totalActiveTests}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
