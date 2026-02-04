import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";

import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import InterviewCoachPage from "./pages/InterviewCoachPage";
import PlacementDashboardPage from "./pages/PlacementDashboardPage";

// Recruiter Pages
import RecruiterLayout from "./pages/recruiter/RecruiterLayout";
import RecruiterDashboardPage from "./pages/recruiter/RecruiterDashboardPage";
import JobManagementPage from "./pages/recruiter/JobManagementPage";
import CandidatePipelinePage from "./pages/recruiter/CandidatePipelinePage";
import InterviewManagementPage from "./pages/recruiter/InterviewManagementPage";
import OfferManagementPage from "./pages/recruiter/OfferManagementPage";
import QuestionBankPage from "./pages/recruiter/QuestionBankPage";

/* ================= AUTH HELPERS ================= */
import PublicJobApplyPage from "./pages/public/PublicJobApplyPage";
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
        to={
          role === "placement_cell"
            ? "/placement-dashboard"
            : role === "recruiter"
              ? "/recruiter/dashboard"
              : "/dashboard"
        }
        replace
      />
    );
  }

  return children;
}



/* ================= HEADER ================= */

function Header() {
  const { role } = getAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isStudent = role === "student";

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
            cursor: "pointer",
          }}
          onClick={() => navigate(isStudent ? "/dashboard" : "/")}
        >
          TechHire Intelligence
        </h1>

        {/* Student Navigation */}
        {isStudent && (
          <div style={{ display: "flex", gap: "12px" }}>
            <button
              onClick={() => navigate("/dashboard")}
              style={{
                padding: "8px 20px",
                borderRadius: "20px",
                border: "none",
                fontSize: "14px",
                fontWeight: "600",
                cursor: "pointer",
                backgroundColor: location.pathname === "/dashboard" ? "#0a66c2" : "#e5e7eb",
                color: location.pathname === "/dashboard" ? "white" : "#4b5563",
                transition: "all 0.2s",
              }}
            >
              Dashboard
            </button>
            <button
              onClick={() => navigate("/interview")}
              style={{
                padding: "8px 20px",
                borderRadius: "20px",
                border: "none",
                fontSize: "14px",
                fontWeight: "600",
                cursor: "pointer",
                backgroundColor: location.pathname === "/interview" ? "#0a66c2" : "#e5e7eb",
                color: location.pathname === "/interview" ? "white" : "#4b5563",
                transition: "all 0.2s",
              }}
            >
              Interview Coach
            </button>
          </div>
        )}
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

        {/* PUBLIC APPLY */}
        <Route path="/apply/:jobId" element={<PublicJobApplyPage />} />
        <Route path="/apply/:jobId/:slug" element={<PublicJobApplyPage />} />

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

        {/* RECRUITER */}
        <Route
          path="/recruiter"
          element={
            <RoleProtectedRoute allowedRole="recruiter">
              <RecruiterLayout />
            </RoleProtectedRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<RecruiterDashboardPage />} />
          <Route path="jobs" element={<JobManagementPage />} />
          <Route path="candidates" element={<CandidatePipelinePage />} />
          <Route path="interviews" element={<InterviewManagementPage />} />
          <Route path="offers" element={<OfferManagementPage />} />
          <Route path="question-bank" element={<QuestionBankPage />} />
          {/* Add other recruiter routes here later */}
        </Route>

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
