import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest, formatApiError } from "../../api/client.js";
import { AlertBanner, EmptyState, SkeletonDashboard, Spinner } from "../../components/Feedback.jsx";
import { ClockIcon, PlusIcon } from "../../components/Icons.jsx";

const EMPTY_TEST_FORM = {
  courseId: "",
  title: "",
  description: "",
  durationMinutes: 15,
  isActive: true,
};

const EMPTY_QUESTION_FORM = {
  prompt: "",
  options: ["", "", "", ""],
  correctOptionIndex: 0,
};

export default function AdminTestsPage() {
  const [tests, setTests] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showTestForm, setShowTestForm] = useState(false);
  const [testForm, setTestForm] = useState(EMPTY_TEST_FORM);
  const [testFormErrors, setTestFormErrors] = useState({});
  const [editingTestId, setEditingTestId] = useState(null);
  const [savingTest, setSavingTest] = useState(false);
  const [filterCourseId, setFilterCourseId] = useState("");

  const [selectedTest, setSelectedTest] = useState(null);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [qForm, setQForm] = useState(EMPTY_QUESTION_FORM);
  const [qFormErrors, setQFormErrors] = useState({});
  const [savingQuestion, setSavingQuestion] = useState(false);
  const selectedIdRef = useRef(null);
  selectedIdRef.current = selectedTest?.id || null;

  const loadTestQuestions = useCallback(async (testId) => {
    setLoadingQuestions(true);
    try {
      const data = await apiRequest(`/tests/${testId}`);
      setSelectedTest(data.test);
    } catch (err) {
      setError(formatApiError(err, "Failed to load test questions."));
    } finally {
      setLoadingQuestions(false);
    }
  }, []);

  const loadInitial = useCallback(async () => {
    try {
      const testsQuery = filterCourseId
        ? `?courseId=${encodeURIComponent(filterCourseId)}`
        : "";
      const [testsRes, coursesRes] = await Promise.all([
        apiRequest(`/tests${testsQuery}`),
        apiRequest("/courses"),
      ]);
      const testList = testsRes.tests || [];
      const courseList = coursesRes.courses || [];
      setTests(testList);
      setCourses(courseList);
      setTestForm((prev) =>
        !prev.courseId && courseList.length > 0
          ? { ...prev, courseId: courseList[0].id }
          : prev,
      );
      if (testList.length === 0) {
        setShowTestForm(true);
        setSelectedTest(null);
      } else if (!selectedIdRef.current) {
        void loadTestQuestions(testList[0].id);
      }
    } catch (err) {
      setError(formatApiError(err, "Failed to load tests and courses."));
    } finally {
      setLoading(false);
    }
  }, [filterCourseId, loadTestQuestions]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  function validateTestForm() {
    const errs = {};
    if (!editingTestId && !testForm.courseId) {
      errs.courseId = "Please select a course first";
    }
    const titleLen = testForm.title.trim().length;
    if (titleLen < 3 || titleLen > 120) {
      errs.title = "Test title must be between 3 and 120 characters";
    }
    if (testForm.description.trim().length > 1000) {
      errs.description = "Description cannot exceed 1000 characters";
    }
    const duration = Number(testForm.durationMinutes);
    if (!Number.isInteger(duration) || duration < 1 || duration > 300) {
      errs.durationMinutes = "Duration must be a whole number from 1 to 300 minutes";
    }
    return errs;
  }

  async function handleSaveTest(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    const errs = validateTestForm();
    setTestFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingTest(true);
    try {
      if (editingTestId) {
        const res = await apiRequest(`/tests/${editingTestId}`, {
          method: "PUT",
          body: {
            title: testForm.title.trim(),
            description: testForm.description.trim(),
            durationMinutes: Number(testForm.durationMinutes),
            isActive: Boolean(testForm.isActive),
          },
        });
        setSuccess(`Updated test "${res.test.title}".`);
        setEditingTestId(null);
        setShowTestForm(false);
        setTestForm((prev) => ({ ...EMPTY_TEST_FORM, courseId: prev.courseId }));
        setTestFormErrors({});
        await loadInitial();
        if (selectedTest?.id === res.test.id) {
          await loadTestQuestions(res.test.id);
        }
      } else {
        const res = await apiRequest("/tests", {
          method: "POST",
          body: {
            courseId: testForm.courseId,
            title: testForm.title.trim(),
            description: testForm.description.trim(),
            durationMinutes: Number(testForm.durationMinutes),
            isActive: Boolean(testForm.isActive),
          },
        });
        setSuccess(`Created test "${res.test.title}". Add questions in the studio below.`);
        setShowTestForm(false);
        setTestForm((prev) => ({ ...EMPTY_TEST_FORM, courseId: prev.courseId }));
        setTestFormErrors({});
        await loadInitial();
        await loadTestQuestions(res.test.id);
      }
    } catch (err) {
      setError(formatApiError(err, "Could not save test."));
    } finally {
      setSavingTest(false);
    }
  }

  function startCreateTest() {
    setEditingTestId(null);
    setTestForm({
      ...EMPTY_TEST_FORM,
      courseId: courses[0]?.id || "",
    });
    setTestFormErrors({});
    setShowTestForm((open) => !open);
    setError("");
    setSuccess("");
  }

  function startEditTest(test) {
    setEditingTestId(test.id);
    setTestForm({
      courseId: test.courseId || "",
      title: test.title,
      description: test.description || "",
      durationMinutes: test.durationMinutes,
      isActive: Boolean(test.isActive),
    });
    setTestFormErrors({});
    setShowTestForm(true);
    setError("");
    setSuccess("");
  }

  function cancelEditTest() {
    setEditingTestId(null);
    setShowTestForm(false);
    setTestFormErrors({});
    setTestForm((prev) => ({ ...EMPTY_TEST_FORM, courseId: prev.courseId }));
  }

  async function handleToggleTest(test) {
    setError("");
    setSuccess("");
    try {
      await apiRequest(`/tests/${test.id}/status`, {
        method: "PATCH",
        body: { isActive: !test.isActive },
      });
      setSuccess(
        `Test "${test.title}" is now ${!test.isActive ? "active" : "inactive"}.`,
      );
      await loadInitial();
      if (selectedTest?.id === test.id) {
        await loadTestQuestions(test.id);
      }
    } catch (err) {
      setError(formatApiError(err, "Failed to update test status."));
    }
  }

  async function handleDeleteTest(test) {
    if (
      !window.confirm(
        `Delete test "${test.title}"? Tests with student attempts will be archived to preserve attempt history; unused tests are permanently deleted.`,
      )
    ) {
      return;
    }
    setError("");
    setSuccess("");
    try {
      const res = await apiRequest(`/tests/${test.id}`, { method: "DELETE" });
      if (selectedTest?.id === test.id) {
        setSelectedTest(null);
      }
      setSuccess(res.message || `Deleted test "${test.title}".`);
      await loadInitial();
    } catch (err) {
      setError(formatApiError(err, "Failed to delete test."));
    }
  }

  function updateOption(idx, value) {
    setQForm((prev) => {
      const nextOpts = [...prev.options];
      nextOpts[idx] = value;
      return { ...prev, options: nextOpts };
    });
  }

  function addOptionField() {
    setQForm((prev) =>
      prev.options.length >= 6
        ? prev
        : { ...prev, options: [...prev.options, ""] },
    );
  }

  function removeOptionField(idx) {
    setQForm((prev) => {
      if (prev.options.length <= 2) return prev;
      const nextOpts = prev.options.filter((_, i) => i !== idx);
      const nextCorrect =
        prev.correctOptionIndex >= nextOpts.length
          ? 0
          : prev.correctOptionIndex;
      return {
        ...prev,
        options: nextOpts,
        correctOptionIndex: nextCorrect,
      };
    });
  }

  async function handleAddQuestion(e) {
    e.preventDefault();
    if (!selectedTest) return;
    setError("");
    setSuccess("");

    const errs = {};
    const trimmedPrompt = qForm.prompt.trim();
    const trimmedOptions = qForm.options.map((o) => o.trim());
    if (trimmedPrompt.length < 3 || trimmedPrompt.length > 1000) {
      errs.prompt = "Question prompt must be between 3 and 1000 characters";
    }
    if (trimmedOptions.some((o) => o.length === 0 || o.length > 300)) {
      errs.options = "Every option must be 1 to 300 characters";
    }
    setQFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingQuestion(true);
    try {
      await apiRequest(`/tests/${selectedTest.id}/questions`, {
        method: "POST",
        body: {
          prompt: trimmedPrompt,
          options: trimmedOptions,
          correctOptionIndex: Number(qForm.correctOptionIndex),
        },
      });
      setQForm(EMPTY_QUESTION_FORM);
      setQFormErrors({});
      setSuccess("Question added.");
      await Promise.all([loadTestQuestions(selectedTest.id), loadInitial()]);
    } catch (err) {
      setError(formatApiError(err, "Failed to add question."));
    } finally {
      setSavingQuestion(false);
    }
  }

  async function handleDeleteQuestion(questionId) {
    if (!selectedTest) return;
    setError("");
    try {
      await apiRequest(`/tests/${selectedTest.id}/questions/${questionId}`, {
        method: "DELETE",
      });
      await Promise.all([loadTestQuestions(selectedTest.id), loadInitial()]);
    } catch (err) {
      setError(formatApiError(err, "Failed to delete question."));
    }
  }

  if (loading) {
    return <SkeletonDashboard cards={3} />;
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Online Test Management</h1>
          <p className="muted-text">
            Create tests, set durations, activate/deactivate tests, and build MCQ question sets.
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn-primary"
            disabled={courses.length === 0}
            onClick={startCreateTest}
          >
            <PlusIcon size={16} />
            <span>{showTestForm && !editingTestId ? "Hide form" : "New online test"}</span>
          </button>
        </div>
      </div>

      <AlertBanner variant="error" message={error} onDismiss={() => setError("")} />
      <AlertBanner
        variant="success"
        message={success}
        onDismiss={() => setSuccess("")}
      />

      {showTestForm ? (
        <section className="surface-card test-form-drawer">
          <div className="section-header">
            <h2 className="card-heading" style={{ marginBottom: 0 }}>
              {editingTestId ? "Edit Online Test" : "Create Online Test"}
            </h2>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={cancelEditTest}
            >
              Close
            </button>
          </div>
          {courses.length === 0 ? (
            <p className="muted-text">
              Create at least one course before adding tests.
            </p>
          ) : (
            <form onSubmit={handleSaveTest} className="stack-form">
              <div className="test-form-grid">
                <div className="form-field">
                  <label htmlFor="test-course">Course</label>
                  <select
                    id="test-course"
                    value={testForm.courseId}
                    disabled={Boolean(editingTestId)}
                    onChange={(e) =>
                      setTestForm((f) => ({ ...f, courseId: e.target.value }))
                    }
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor="test-title">Test title</label>
                  <input
                    id="test-title"
                    type="text"
                    value={testForm.title}
                    onChange={(e) =>
                      setTestForm((f) => ({ ...f, title: e.target.value }))
                    }
                    placeholder="e.g. Module 1 Quiz"
                    aria-invalid={Boolean(testFormErrors.title)}
                  />
                  {testFormErrors.title ? (
                    <span className="field-error">{testFormErrors.title}</span>
                  ) : null}
                </div>

                <div className="form-field">
                  <label htmlFor="test-duration">Duration (minutes)</label>
                  <input
                    id="test-duration"
                    type="number"
                    min={1}
                    max={300}
                    value={testForm.durationMinutes}
                    onChange={(e) =>
                      setTestForm((f) => ({
                        ...f,
                        durationMinutes: e.target.value,
                      }))
                    }
                    aria-invalid={Boolean(testFormErrors.durationMinutes)}
                  />
                  {testFormErrors.durationMinutes ? (
                    <span className="field-error">
                      {testFormErrors.durationMinutes}
                    </span>
                  ) : null}
                </div>

                <div className="form-field">
                  <label htmlFor="test-active">Status</label>
                  <select
                    id="test-active"
                    value={testForm.isActive ? "true" : "false"}
                    onChange={(e) =>
                      setTestForm((f) => ({
                        ...f,
                        isActive: e.target.value === "true",
                      }))
                    }
                  >
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="test-desc">Description (optional)</label>
                <textarea
                  id="test-desc"
                  rows={2}
                  value={testForm.description}
                  onChange={(e) =>
                    setTestForm((f) => ({ ...f, description: e.target.value }))
                  }
                  placeholder="Brief instructions for students"
                  aria-invalid={Boolean(testFormErrors.description)}
                />
                {testFormErrors.description ? (
                  <span className="field-error">{testFormErrors.description}</span>
                ) : null}
              </div>

              <div className="form-actions">
                <button type="submit" className="btn-primary" disabled={savingTest}>
                  {savingTest
                    ? "Saving..."
                    : editingTestId
                      ? "Save changes"
                      : "Create test"}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={cancelEditTest}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
      ) : null}

      <div className="tests-workspace">
        <aside className="tests-directory" aria-label="Tests list">
          <div className="surface-card tests-directory-card">
            <div className="section-header" style={{ marginBottom: "0.9rem" }}>
              <h2 className="card-heading" style={{ marginBottom: 0 }}>
                All Tests ({tests.length})
              </h2>
            </div>

            <div className="form-field" style={{ marginBottom: "1rem" }}>
              <select
                className="filter-select"
                aria-label="Filter tests by course"
                value={filterCourseId}
                onChange={(e) => setFilterCourseId(e.target.value)}
              >
                <option value="">All courses</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            {tests.length === 0 ? (
              <EmptyState
                title="No tests created yet"
                description="Click 'New online test' above to create your first test."
              />
            ) : (
              <div className="tests-list-stack">
                {tests.map((test) => (
                  <article
                    key={test.id}
                    className={`test-list-card ${
                      selectedTest?.id === test.id ? "card-selected" : ""
                    }`}
                  >
                    <div className="card-title-row">
                      <div>
                        <h3>{test.title}</h3>
                        <p className="cell-secondary">{test.courseTitle}</p>
                      </div>
                      <span
                        className={`status-pill ${
                          test.isActive ? "pill-active" : "pill-muted"
                        }`}
                      >
                        {test.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <div className="meta-row">
                      <span className="inline-meta">
                        <ClockIcon /> {test.durationMinutes} min
                      </span>
                      <span>{test.questionCount ?? 0} questions</span>
                    </div>
                    <div className="card-actions">
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        onClick={() => loadTestQuestions(test.id)}
                      >
                        Manage questions
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => startEditTest(test)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => handleToggleTest(test)}
                      >
                        {test.isActive ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-sm"
                        onClick={() => handleDeleteTest(test)}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </aside>

        <section className="surface-card tests-studio-canvas">
          {!selectedTest ? (
            <EmptyState
              title="Select a test to manage questions"
              description="Click 'Manage questions' on any test on the left to add or review multiple-choice questions."
            />
          ) : loadingQuestions ? (
            <div className="page-loading">
              <Spinner label="Loading questions..." />
            </div>
          ) : (
            <div className="page-stack">
              <div className="section-header" style={{ marginBottom: 0 }}>
                <div>
                  <h2 className="card-heading" style={{ marginBottom: "0.25rem" }}>
                    {selectedTest.title}
                  </h2>
                  <p className="muted-text">
                    {selectedTest.courseTitle} · {selectedTest.questions?.length || 0}{" "}
                    question(s) · {selectedTest.durationMinutes} min
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => startEditTest(selectedTest)}
                >
                  Edit test details
                </button>
              </div>

              <form onSubmit={handleAddQuestion} className="stack-form question-box">
                <h3>Add Multiple-Choice Question</h3>
                <div className="form-field">
                  <label htmlFor="q-prompt">Question prompt</label>
                  <textarea
                    id="q-prompt"
                    rows={2}
                    value={qForm.prompt}
                    onChange={(e) =>
                      setQForm((prev) => ({ ...prev, prompt: e.target.value }))
                    }
                    placeholder="Enter the question..."
                    aria-invalid={Boolean(qFormErrors.prompt)}
                  />
                  {qFormErrors.prompt ? (
                    <span className="field-error">{qFormErrors.prompt}</span>
                  ) : null}
                </div>

                <div className="options-builder">
                  <div className="options-header">
                    <span className="field-label-sm">
                      Answer options (select the correct answer)
                    </span>
                    {qForm.options.length < 6 ? (
                      <button
                        type="button"
                        className="text-link btn-inline"
                        onClick={addOptionField}
                      >
                        + Add option
                      </button>
                    ) : null}
                  </div>
                  {qForm.options.map((opt, idx) => (
                    <div key={idx} className="option-input-row">
                      <input
                        type="radio"
                        name="correct-option"
                        checked={Number(qForm.correctOptionIndex) === idx}
                        onChange={() =>
                          setQForm((prev) => ({
                            ...prev,
                            correctOptionIndex: idx,
                          }))
                        }
                        aria-label={`Mark option ${idx + 1} as correct`}
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => updateOption(idx, e.target.value)}
                        placeholder={`Option ${idx + 1}`}
                      />
                      {qForm.options.length > 2 ? (
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() => removeOptionField(idx)}
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  ))}
                  {qFormErrors.options ? (
                    <span className="field-error">{qFormErrors.options}</span>
                  ) : null}
                </div>

                <div>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={savingQuestion}
                  >
                    {savingQuestion ? "Adding..." : "Add question"}
                  </button>
                </div>
              </form>

              <div className="page-stack">
                {(selectedTest.questions || []).length === 0 ? (
                  <p className="muted-text">No questions added to this test yet.</p>
                ) : (
                  selectedTest.questions.map((q, idx) => (
                    <article key={q.id} className="question-item-card">
                      <div className="card-title-row">
                        <strong>
                          Q{idx + 1}. {q.prompt}
                        </strong>
                        <button
                          type="button"
                          className="btn-danger btn-sm"
                          onClick={() => handleDeleteQuestion(q.id)}
                        >
                          Delete
                        </button>
                      </div>
                      <ul className="option-preview-list">
                        {q.options.map((opt, oIdx) => (
                          <li
                            key={oIdx}
                            className={
                              oIdx === q.correctOptionIndex ? "option-is-correct" : ""
                            }
                          >
                            <span>{opt}</span>
                            {oIdx === q.correctOptionIndex ? (
                              <span className="status-pill pill-active">Correct</span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </article>
                  ))
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
