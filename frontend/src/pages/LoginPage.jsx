import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AuthSplitLayout from "../components/AuthSplitLayout.jsx";
import { AlertBanner } from "../components/Feedback.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function validateForm() {
    const errors = {};
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      errors.email = "Enter a valid email address";
    }
    if (!password) {
      errors.password = "Password is required";
    }
    return errors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setApiError("");
    const errors = validateForm();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const user = await login({ email: email.trim(), password });
      navigate(user.role === "admin" ? "/admin" : "/student", { replace: true });
    } catch (err) {
      setApiError(err.message || "Sign in failed. Please check your credentials.");
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(demoEmail, demoPassword) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setFieldErrors({});
    setApiError("");
  }

  return (
    <AuthSplitLayout
      topActionTo="/register"
      topActionLabel="Create account"
      title="Structured learning, timed tests, and clear progress."
      subtitle="One calm workspace for managing courses, running secure online assessments, and tracking real-time results."
      mode="login"
    >
      <section className="auth-card" aria-labelledby="login-heading">
        <h1 id="login-heading">Sign in to your account</h1>
        <p className="auth-subtitle">
          Access your courses, online tests, and progress
        </p>

        <AlertBanner
          variant="error"
          message={apiError}
          onDismiss={() => setApiError("")}
        />

        <form onSubmit={handleSubmit} noValidate className="auth-form">
          <div className="form-field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              aria-invalid={Boolean(fieldErrors.email)}
            />
            {fieldErrors.email ? (
              <span className="field-error">{fieldErrors.email}</span>
            ) : null}
          </div>

          <div className="form-field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              aria-invalid={Boolean(fieldErrors.password)}
            />
            {fieldErrors.password ? (
              <span className="field-error">{fieldErrors.password}</span>
            ) : null}
          </div>

          <button
            type="submit"
            className="btn-primary btn-full"
            disabled={submitting}
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="auth-divider" />

        <div className="demo-box">
          <p className="demo-title">Quick demo sign-in</p>
          <div className="demo-row">
            <div>
              <span className="demo-role">Student</span>
              <span className="demo-email">student@harveedesigns.demo</span>
            </div>
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={() =>
                fillDemo("student@harveedesigns.demo", "Student@12345")
              }
            >
              Use
            </button>
          </div>
          <div className="demo-row">
            <div>
              <span className="demo-role">Admin</span>
              <span className="demo-email">admin@harveedesigns.demo</span>
            </div>
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={() =>
                fillDemo("admin@harveedesigns.demo", "Admin@12345")
              }
            >
              Use
            </button>
          </div>
        </div>
      </section>
    </AuthSplitLayout>
  );
}
