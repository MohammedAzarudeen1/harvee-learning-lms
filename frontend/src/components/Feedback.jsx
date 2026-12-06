import { AlertIcon, CheckCircleIcon, InboxIcon } from "./Icons.jsx";

export function Spinner({ label = "Loading..." }) {
  return (
    <div className="spinner-wrap" role="status" aria-live="polite">
      <span className="spinner-ring" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function SkeletonDashboard({ cards = 3 }) {
  return (
    <div className="page-stack" role="status" aria-label="Loading content">
      <div className="skeleton-header">
        <div className="skeleton-line skeleton-title" />
        <div className="skeleton-line skeleton-subtitle" />
      </div>
      <div className={`metrics-grid ${cards === 4 ? "metrics-4" : "metrics-3"}`}>
        {Array.from({ length: cards }).map((_, idx) => (
          <div key={idx} className="metric-card skeleton-card">
            <div className="skeleton-line skeleton-sm" />
            <div className="skeleton-line skeleton-lg" />
          </div>
        ))}
      </div>
      <div className="two-col-grid">
        <div className="surface-card skeleton-panel">
          <div className="skeleton-line skeleton-md" />
          <div className="skeleton-line skeleton-row" />
          <div className="skeleton-line skeleton-row" />
          <div className="skeleton-line skeleton-row" />
        </div>
        <div className="surface-card skeleton-panel">
          <div className="skeleton-line skeleton-md" />
          <div className="skeleton-line skeleton-row" />
          <div className="skeleton-line skeleton-row" />
          <div className="skeleton-line skeleton-row" />
        </div>
      </div>
    </div>
  );
}

export function SkeletonCards({ count = 3 }) {
  return (
    <div className="page-stack" role="status" aria-label="Loading items">
      <div className="skeleton-header">
        <div className="skeleton-line skeleton-title" />
        <div className="skeleton-line skeleton-subtitle" />
      </div>
      <div className="catalog-grid">
        {Array.from({ length: count }).map((_, idx) => (
          <div key={idx} className="surface-card skeleton-panel">
            <div className="skeleton-thumb" />
            <div className="skeleton-line skeleton-md" />
            <div className="skeleton-line skeleton-row" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AlertBanner({ variant = "error", message, onDismiss }) {
  if (!message) return null;
  const isSuccess = variant === "success";
  return (
    <div
      className={`alert-banner ${isSuccess ? "alert-success" : "alert-error"}`}
      role={isSuccess ? "status" : "alert"}
    >
      <span className="alert-icon">
        {isSuccess ? <CheckCircleIcon /> : <AlertIcon />}
      </span>
      <span className="alert-text">{message}</span>
      {onDismiss ? (
        <button
          type="button"
          className="alert-dismiss"
          onClick={onDismiss}
          aria-label="Dismiss message"
        >
          Dismiss
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title, description, action, icon }) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">{icon || <InboxIcon />}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action ? <div className="empty-state-action">{action}</div> : null}
    </div>
  );
}

export function ProgressBar({ percent = 0 }) {
  const safePercent = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div className="progress-track" aria-label={`Progress ${safePercent}%`}>
      <div className="progress-fill" style={{ width: `${safePercent}%` }} />
    </div>
  );
}
