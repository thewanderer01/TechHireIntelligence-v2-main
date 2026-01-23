import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { registerUser } from "../api";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  async function handleRegister(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await registerUser({ name, email, password, role });
      navigate("/login");
    } catch (err) {
      setError(err.response?.data?.detail || "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.page}>
      {/* LEFT – REGISTER FORM */}
      <div style={styles.left}>
        <div style={styles.card}>
          {/* HIGH-IMPACT BRAND */}
          <div style={styles.brandBlock}>
            <h1 style={styles.brand}>TechHire Intelligence</h1>
            <span style={styles.brandTag}>Enterprise Career Platform</span>
          </div>

          <p style={styles.subtitle}>
            Create your account to access AI-powered hiring intelligence
          </p>

          <form onSubmit={handleRegister}>
            <input
              type="text"
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              style={styles.input}
            />

            <input
              type="email"
              placeholder="Work / academic email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={styles.input}
            />

            <input
              type="password"
              placeholder="Password (minimum 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={styles.input}
            />

            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              style={styles.select}
            >
              <option value="student">🎓 Job Seeker / Student</option>
              <option value="placement_cell">🏫 Placement Cell</option>
              <option value="recruiter">💼 Recruiter</option>
            </select>

            <button type="submit" disabled={loading} style={styles.button}>
              {loading ? "Creating account..." : "Create Account"}
            </button>

            {error && <p style={styles.error}>{error}</p>}
          </form>

          <p style={styles.footer}>
            Already registered?{" "}
            <span style={styles.link} onClick={() => navigate("/login")}>
              Sign in
            </span>
          </p>
        </div>
      </div>

      {/* RIGHT – PROFESSIONAL CONTEXT */}
      <div style={styles.right}>
        <div style={styles.hero}>
          <h2 style={styles.heroTitle}>
            Built for Serious Career & Hiring Outcomes
          </h2>

          <div style={styles.point}>
            <strong>Students & Job Seekers</strong>
            <p>
              Track readiness, improve interview performance, and understand
              exactly where you stand before applying.
            </p>
          </div>

          <div style={styles.point}>
            <strong>Placement Cells</strong>
            <p>
              Monitor cohorts, identify skill gaps early, and drive higher
              placement success with structured insights.
            </p>
          </div>

          <div style={styles.point}>
            <strong>Recruiters</strong>
            <p>
              Evaluate candidates beyond resumes using consistent,
              data-backed signals.
            </p>
          </div>

          <p style={styles.trust}>
            Trusted workflows. Clear metrics. Better decisions.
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

  /* LEFT */
  left: {
    width: "45%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f8fafc",
  },

  card: {
    width: "100%",
    maxWidth: "440px",
    padding: "44px",
    background: "#ffffff",
    borderRadius: "18px",
    boxShadow: "0 30px 60px rgba(0,0,0,0.08)",
  },

  /* BRAND */
  brandBlock: {
    marginBottom: "12px",
  },

  brand: {
    fontSize: "34px",
    fontWeight: "800",
    letterSpacing: "-0.4px",
    color: "#0f172a",
    margin: 0,
  },

  brandTag: {
    fontSize: "12px",
    fontWeight: "600",
    color: "#475569",
    letterSpacing: "0.08em",
    textTransform: "uppercase",
  },

  subtitle: {
    fontSize: "14px",
    color: "#64748b",
    marginBottom: "30px",
  },

  input: {
    width: "100%",
    padding: "14px",
    marginBottom: "16px",
    borderRadius: "8px",
    border: "1px solid #cbd5e1",
    fontSize: "14px",
  },

  select: {
    width: "100%",
    padding: "14px",
    marginBottom: "22px",
    borderRadius: "8px",
    border: "1px solid #cbd5e1",
    fontSize: "14px",
    backgroundColor: "#fff",
  },

  button: {
    width: "100%",
    padding: "14px",
    borderRadius: "8px",
    border: "none",
    background: "#0f172a",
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
    marginTop: "26px",
    textAlign: "center",
    fontSize: "14px",
    color: "#64748b",
  },

  link: {
    color: "#0f172a",
    fontWeight: "600",
    cursor: "pointer",
  },

  /* RIGHT */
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
    marginBottom: "26px",
    fontSize: "15px",
    lineHeight: "1.6",
  },

  trust: {
    marginTop: "42px",
    fontSize: "14px",
    color: "#cbd5e1",
  },
};
