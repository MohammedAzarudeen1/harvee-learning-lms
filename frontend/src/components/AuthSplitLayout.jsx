import { Link } from "react-router-dom";
import AuthShowcaseVisual from "./AuthShowcaseVisual.jsx";
import { BrandLogoIcon } from "./Icons.jsx";

export default function AuthSplitLayout({
  topActionTo,
  topActionLabel,

  title,
  subtitle,
  children,
}) {
  return (
    <div className="auth-page">
      <div className="auth-split">
        <aside className="auth-showcase" aria-label="Platform highlights">
          <div className="auth-showcase-frame">
            <AuthShowcaseVisual />

            <div className="auth-showcase-top">
              <div className="brand-mark auth-brand-dark">
                <span className="brand-badge auth-badge-glass">
                  <BrandLogoIcon size={20} />
                </span>
                <span>
                  <strong>Harvee</strong> Learning
                </span>
              </div>



              <Link
                to={topActionTo}
                className="btn-secondary btn-sm auth-mobile-action"
              >
                {topActionLabel}
              </Link>
            </div>

            <div className="auth-showcase-center">
              <h2 className="auth-showcase-title">{title}</h2>
              <p className="auth-showcase-copy">{subtitle}</p>
            </div>

            <p className="auth-showcase-footer-dark">
              Harvee Designs Assessment Suite · Courses, timed quizzes &amp; verified grading
            </p>
          </div>
        </aside>

        <main className="auth-form-pane">
          <div className="auth-pane-top">
            <Link to={topActionTo} className="btn-secondary btn-sm">
              {topActionLabel}
            </Link>
          </div>
          <div className="auth-pane-body">{children}</div>
        </main>
      </div>
    </div>
  );
}
