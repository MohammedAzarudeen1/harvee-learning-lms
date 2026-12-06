import { Suspense } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { SkeletonDashboard } from "./Feedback.jsx";
import {
  BookIcon,
  BrandLogoIcon,
  ClipboardCheckIcon,
  DashboardIcon,
  LogOutIcon,
} from "./Icons.jsx";

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "U";
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navItems =
    user?.role === "admin"
      ? [
          { to: "/admin", label: "Dashboard", icon: <DashboardIcon />, end: true },
          { to: "/admin/courses", label: "Courses", icon: <BookIcon /> },
          { to: "/admin/tests", label: "Tests", icon: <ClipboardCheckIcon /> },
        ]
      : [
          { to: "/student", label: "Dashboard", icon: <DashboardIcon />, end: true },
          { to: "/student/courses", label: "Browse Courses", icon: <BookIcon /> },
          { to: "/student/history", label: "Test History", icon: <ClipboardCheckIcon /> },
        ];

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-mark">
            <span className="brand-badge">
              <BrandLogoIcon size={20} />
            </span>
            <span>
              <strong>Harvee</strong> Learning
            </span>
          </div>

          <nav className="topbar-nav" aria-label="Primary navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `nav-link ${isActive ? "nav-link-active" : ""}`
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="topbar-user">
            <div className="user-chip">
              <span className="user-avatar" aria-hidden="true">
                {getInitials(user?.name)}
              </span>
              <span className="user-name">{user?.name}</span>
              <span className="role-pill">{user?.role}</span>
            </div>
            <button type="button" className="btn-secondary btn-sm" onClick={handleLogout}>
              <LogOutIcon />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <Suspense fallback={<SkeletonDashboard cards={3} />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
