import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";

import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import InterviewCoachPage from "./pages/InterviewCoachPage";
import PlacementDashboardPage from "./pages/PlacementDashboardPage";

/* ================= AUTH HELPERS ================= */

function getAuth() {
  return {
    token: localStorage.getItem("token"),
    role: localStorage.getItem("role"),
  };
}

/* ================= PROTECTED ROUTES ================= */

function ProtectedRoute({ children }) {
  const { token } = getAuth();
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

function RoleProtectedRoute({ allowedRole, children }) {
  const { token, role } = getAuth();

  if (!token) return <Navigate to="/login" replace />;

  if (role !== allowedRole) {
    return (
      <Navigate
        to={role === "placement_cell" ? "/placement-dashboard" : "/dashboard"}
        replace
      />
    );
  }

  return children;
}



/* ================= HEADER ================= */

function Header() {
  return (
    <header
      style={{
        width: "100%",
        background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
        borderBottom: "1px solid #e5e7eb",
      }}
    >
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          padding: "24px 16px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "16px",
        }}
      >
        <h1
          style={{
            fontSize: "34px",
            fontWeight: "800",
            background: "linear-gradient(90deg, #0a66c2, #2563eb)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            margin: 0,
          }}
        >
          TechHire Intelligence
        </h1>
      </div>
    </header>
  );
}

/* ================= APP CONTENT ================= */

function AppContent() {
  const location = useLocation();

  const hideHeader =
    location.pathname === "/login" ||
    location.pathname === "/register";

  return (
    <div style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      {!hideHeader && <Header />}

      <Routes>
        {/* ROOT → LOGIN */}
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* AUTH */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* STUDENT */}
        <Route
          path="/dashboard"
          element={
            <RoleProtectedRoute allowedRole="student">
              <DashboardPage />
            </RoleProtectedRoute>
          }
        />

        <Route
          path="/interview"
          element={
            <ProtectedRoute>
              <InterviewCoachPage />
            </ProtectedRoute>
          }
        />

        {/* PLACEMENT */}
        <Route
          path="/placement-dashboard"
          element={
            <RoleProtectedRoute allowedRole="placement_cell">
              <PlacementDashboardPage />
            </RoleProtectedRoute>
          }
        />

        {/* FALLBACK */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

/* ================= MAIN ================= */

export default function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}
