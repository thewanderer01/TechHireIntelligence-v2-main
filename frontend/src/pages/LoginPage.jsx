import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginUser, setAuth } from "../api";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await loginUser({ email, password });

      /**
       * Expected API response:
       * {
       *   access_token: "...",
       *   user_id: "...",
       *   role: "student" | "job_seeker" | "placement_cell" | "recruiter"
       * }
       */

      /* ================= PERSIST AUTH (CRITICAL) ================= */
      localStorage.setItem("token", res.access_token);
      localStorage.setItem("role", res.role);
      localStorage.setItem("userId", res.user_id);
      localStorage.setItem("email", email);

      /* ================= OPTIONAL IN-MEMORY AUTH ================= */
      setAuth({
        token: res.access_token,
        userId: res.user_id,
        role: res.role,
        email,
      });

      /* ================= ROLE-BASED REDIRECT ================= */
      if (res.role === "placement_cell") {
        navigate("/placement-dashboard", { replace: true });
      } else if (res.role === "recruiter") {
        navigate("/recruiter/dashboard", { replace: true });
      } else if (res.role === "student" || res.role === "job_seeker") {
        navigate("/dashboard", { replace: true });
      } else {
        // fallback safety
        navigate("/login", { replace: true });
      }
    } catch (err) {
      setError(err?.response?.data?.detail || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.page}>
      {/* LEFT – LOGIN */}
      <div style={styles.left}>
        <div style={styles.card}>
          <h1 style={styles.brand}>TechHire Intelligence</h1>
          <p style={styles.subtitle}>
            Secure access to your career dashboard
          </p>

          <form onSubmit={handleLogin}>
            <input
              type="email"
              placeholder="Work email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={styles.input}
            />

            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={styles.input}
            />

            <button type="submit" disabled={loading} style={styles.button}>
              {loading ? "Authenticating..." : "Sign in"}
            </button>

            {error && <p style={styles.error}>{error}</p>}
          </form>

          <p style={styles.footer}>
            New to TechHire?{" "}
            <span style={styles.link} onClick={() => navigate("/register")}>
              Create an account
            </span>
          </p>
        </div>
      </div>

      {/* RIGHT – VALUE PROPOSITION */}
      <div style={styles.right}>
        <div style={styles.hero}>
          <h2 style={styles.heroTitle}>
            Intelligence for Every Hiring Decision
          </h2>

          <div style={styles.point}>
            <strong>Job Seekers</strong>
            <p>
              Measure interview readiness, improve resume quality, and track
              progress toward real job outcomes.
            </p>
          </div>

          <div style={styles.point}>
            <strong>Placement Cells</strong>
            <p>
              Gain visibility into student preparedness, skill gaps, and
              placement performance through actionable data.
            </p>
          </div>

          <div style={styles.point}>
            <strong>Recruiters</strong>
            <p>
              Identify qualified candidates faster using structured insights,
              not manual resume screening.
            </p>
          </div>

          <p style={styles.trust}>
            Designed for institutions and professionals who value clarity,
            accuracy, and outcomes.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ================= STYLES ================= */

const styles = {
  page: {
    width: "100vw",
    height: "100vh",
    display: "flex",
    fontFamily: "Inter, system-ui, sans-serif",
    overflow: "hidden",
  },

  left: {
    width: "45%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f8fafc",
  },

  card: {
    width: "100%",
    maxWidth: "420px",
    padding: "40px",
    background: "#ffffff",
    borderRadius: "16px",
    boxShadow: "0 25px 50px rgba(0,0,0,0.08)",
  },

  brand: {
    fontSize: "28px",
    fontWeight: "700",
    color: "#1e293b",
    marginBottom: "6px",
  },

  subtitle: {
    fontSize: "14px",
    color: "#64748b",
    marginBottom: "28px",
  },

  input: {
    width: "100%",
    padding: "14px",
    marginBottom: "16px",
    borderRadius: "8px",
    border: "1px solid #cbd5e1",
    fontSize: "14px",
  },

  button: {
    width: "100%",
    padding: "14px",
    borderRadius: "8px",
    border: "none",
    background: "#1e293b",
    color: "#ffffff",
    fontSize: "15px",
    fontWeight: "600",
    cursor: "pointer",
  },

  error: {
    marginTop: "12px",
    color: "#b91c1c",
    fontSize: "14px",
  },

  footer: {
    marginTop: "24px",
    textAlign: "center",
    fontSize: "14px",
    color: "#64748b",
  },

  link: {
    color: "#1e293b",
    fontWeight: "600",
    cursor: "pointer",
  },

  right: {
    width: "55%",
    background: "linear-gradient(135deg,#0f172a,#1e293b)",
    color: "#e5e7eb",
    display: "flex",
    alignItems: "center",
    padding: "80px",
  },

  hero: {
    maxWidth: "560px",
  },

  heroTitle: {
    fontSize: "34px",
    fontWeight: "700",
    marginBottom: "36px",
    color: "#f8fafc",
  },

  point: {
    marginBottom: "24px",
    fontSize: "15px",
    lineHeight: "1.6",
  },

  trust: {
    marginTop: "40px",
    fontSize: "14px",
    color: "#cbd5e1",
  },
};
