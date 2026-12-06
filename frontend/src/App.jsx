import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./components/AppLayout.jsx";
import { Spinner } from "./components/Feedback.jsx";
import { ProtectedRoute, PublicOnlyRoute } from "./components/ProtectedRoute.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";

const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const RegisterPage = lazy(() => import("./pages/RegisterPage.jsx"));

const AdminDashboardPage = lazy(() =>
  import("./pages/admin/AdminDashboardPage.jsx"),
);
const AdminCoursesPage = lazy(() =>
  import("./pages/admin/AdminCoursesPage.jsx"),
);
const AdminTestsPage = lazy(() => import("./pages/admin/AdminTestsPage.jsx"));

const StudentDashboardPage = lazy(() =>
  import("./pages/student/StudentDashboardPage.jsx"),
);
const StudentCoursesPage = lazy(() =>
  import("./pages/student/StudentCoursesPage.jsx"),
);
const CourseDetailPage = lazy(() =>
  import("./pages/student/CourseDetailPage.jsx"),
);
const TestPlayerPage = lazy(() =>
  import("./pages/student/TestPlayerPage.jsx"),
);
const TestHistoryPage = lazy(() =>
  import("./pages/student/TestHistoryPage.jsx"),
);
const AttemptReviewPage = lazy(() =>
  import("./pages/student/AttemptReviewPage.jsx"),
);

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense
          fallback={
            <div className="fullpage-center">
              <Spinner label="Loading page..." />
            </div>
          }
        >
          <Routes>
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
              <Route element={<AppLayout />}>
                <Route path="/admin" element={<AdminDashboardPage />} />
                <Route path="/admin/courses" element={<AdminCoursesPage />} />
                <Route path="/admin/tests" element={<AdminTestsPage />} />
                <Route
                  path="/admin/attempts/:attemptId"
                  element={<AttemptReviewPage />}
                />
              </Route>
            </Route>

            <Route element={<ProtectedRoute allowedRoles={["student"]} />}>
              <Route element={<AppLayout />}>
                <Route path="/student" element={<StudentDashboardPage />} />
                <Route path="/student/courses" element={<StudentCoursesPage />} />
                <Route
                  path="/student/courses/:id"
                  element={<CourseDetailPage />}
                />
                <Route path="/student/tests/:id" element={<TestPlayerPage />} />
                <Route path="/student/history" element={<TestHistoryPage />} />
                <Route
                  path="/student/attempts/:attemptId"
                  element={<AttemptReviewPage />}
                />
              </Route>
            </Route>

            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
