import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  getAuth,
  getRoadmap,
  updateStudentProfile,
  getStudentProfile,
  uploadResume,
  listResumes,
  getResumeDetail,
  getStudentRecommendations,
  getSkillBenchmark,
  getRoleFit,
  getStudentOffers,
  respondToOffer
} from "../api";

const ROLE_OPTIONS = [
  { key: "full_stack_developer", label: "Full Stack Developer" },
  { key: "backend_developer", label: "Backend Developer" },
  { key: "frontend_developer", label: "Frontend Developer" },
  { key: "data_scientist", label: "Data Scientist" },
  { key: "ml_engineer", label: "ML Engineer" },
];

export default function DashboardPage() {
  const auth = getAuth();
  const navigate = useNavigate();

  const [targetRole, setTargetRole] = useState("full_stack_developer");
  const [roadmap, setRoadmap] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [skillsInput, setSkillsInput] = useState("");
  const [savingSkills, setSavingSkills] = useState(false);

  const [resumeFile, setResumeFile] = useState(null);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [resumes, setResumes] = useState([]);
  const [selectedResumeDetail, setSelectedResumeDetail] = useState(null);

  const [recommendations, setRecommendations] = useState(null);
  const [loadingRecs, setLoadingRecs] = useState(false);

  const [benchmark, setBenchmark] = useState(null);
  const [loadingBenchmark, setLoadingBenchmark] = useState(false);

  const [roleFit, setRoleFit] = useState([]);
  const [loadingRoleFit, setLoadingRoleFit] = useState(false);

  // Offers State
  const [offers, setOffers] = useState([]);
  const [loadingOffers, setLoadingOffers] = useState(false);

  // New state for user profile
  const [userProfile, setUserProfile] = useState({
    name: "",
    email: "",
    role: "Student"
  });

  useEffect(() => {
    async function fetchProfileAndResumes() {
      if (!auth.userId) return;

      try {
        const profile = await getStudentProfile(auth.userId);
        if (profile.skills) {
          setSkillsInput(profile.skills);
        }

        // Set user profile data from API response
        if (profile.name || profile.email) {
          setUserProfile({
            name: profile.name || "User",
            email: profile.email || "",
            role: profile.role || "Student"
          });
        }
      } catch (err) {
        console.error("Error fetching profile:", err);
      }

      try {
        const resList = await listResumes(auth.userId);
        setResumes(resList);
      } catch (err) {
        console.error("Error fetching resumes:", err);
      }

      try {
        const myOffers = await getStudentOffers();
        setOffers(myOffers);
      } catch (err) {
        console.error("Error fetching offers:", err);
      }
    }

    fetchProfileAndResumes();
  }, [auth.userId]);

  // Helper function to format resume analysis text
  const formatResumeAnalysis = (analysisText) => {
    if (!analysisText) return "No analysis available";

    // Split into sentences and format
    const sentences = analysisText.split('. ').filter(s => s.trim());

    return sentences.map((sentence, index) => (
      <div key={index} style={styles.analysisPoint}>
        <svg style={styles.analysisBullet} viewBox="0 0 24 24">
          <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
        </svg>
        <span>{sentence.trim()}{sentence.endsWith('.') ? '' : '.'}</span>
      </div>
    ));
  };

  // Helper function to extract key points from parsed text
  const extractKeyPoints = (parsedText) => {
    if (!parsedText) return [];

    // Simple extraction logic - can be enhanced based on your data structure
    const points = [];
    const lines = parsedText.split('\n').filter(line => line.trim());

    lines.forEach(line => {
      if (line.includes('•') || line.includes('-') || line.includes(':')) {
        points.push(line.trim());
      } else if (line.length > 30 && line.length < 200) {
        // Consider longer lines as potential key points
        points.push(line.trim());
      }
    });

    return points.slice(0, 10); // Return top 10 points
  };

  async function handleGenerateRoadmap() {
    setError("");
    setRoadmap(null);
    if (!auth.userId) {
      setError("Please log in first.");
      return;
    }
    try {
      setLoading(true);
      const data = await getRoadmap(auth.userId, targetRole);
      setRoadmap(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to fetch roadmap");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveSkills() {
    setError("");
    if (!auth.userId) {
      setError("Please log in first.");
      return;
    }
    try {
      setSavingSkills(true);
      await updateStudentProfile(auth.userId, { skills: skillsInput });
      showSuccess("Skills saved successfully!");
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to save skills");
    } finally {
      setSavingSkills(false);
    }
  }

  async function handleUploadResume() {
    setError("");
    if (!auth.userId) {
      setError("Please log in first.");
      return;
    }
    if (!resumeFile) {
      setError("Please choose a resume file first.");
      return;
    }

    // Validate file type
    const validExtensions = [".pdf", ".doc", ".docx"];
    const fileExtension = resumeFile.name.substring(resumeFile.name.lastIndexOf('.')).toLowerCase();

    if (!validExtensions.includes(fileExtension)) {
      setError("Please upload a PDF, DOC, or DOCX file.");
      return;
    }

    // Validate file size (5MB)
    const maxSize = 5 * 1024 * 1024;
    if (resumeFile.size > maxSize) {
      setError("File size should be less than 5MB.");
      return;
    }

    try {
      setUploadingResume(true);

      console.log("Attempting to upload resume...");

      // Method 1: Try direct fetch with FormData (most reliable)
      const formData = new FormData();
      formData.append("file", resumeFile);

      const response = await fetch(`http://127.0.0.1:8000/api/v1/resume/upload/${auth.userId}`, {
        method: 'POST',
        body: formData,
        // Note: Don't set Content-Type header for FormData
        // Browser will set it automatically with boundary
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Upload failed: ${response.status} ${response.statusText}`, { cause: errorData });
      }

      const result = await response.json();
      console.log("Upload successful:", result);

      // Refresh resume list
      const resList = await listResumes(auth.userId);
      setResumes(resList);
      setSelectedResumeDetail(null);

      // Clear file input
      setResumeFile(null);
      const fileInput = document.getElementById("resume-upload");
      if (fileInput) fileInput.value = "";

      showSuccess("Resume uploaded successfully!");
    } catch (err) {
      console.error("Upload error:", err);

      // Try to parse the error for better message
      let errorMessage = "Failed to upload resume.";

      if (err.cause?.detail) {
        errorMessage = err.cause.detail;
      } else if (err.message.includes("422")) {
        errorMessage = "Invalid file format. The server couldn't process your resume file.";
      } else if (err.message.includes("413")) {
        errorMessage = "File too large. Please upload a file smaller than 5MB.";
      } else if (err.message.includes("Failed to fetch")) {
        errorMessage = "Network error. Please check your connection.";
      }

      setError(errorMessage);
    } finally {
      setUploadingResume(false);
    }
  }

  async function handleViewResumeDetail(resumeId) {
    setError("");
    try {
      const detail = await getResumeDetail(resumeId);
      setSelectedResumeDetail(detail);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to fetch resume detail");
    }
  }

  async function handleLoadRecommendations() {
    setError("");
    if (!auth.userId) {
      setError("Please log in first.");
      return;
    }
    try {
      setLoadingRecs(true);
      const data = await getStudentRecommendations(auth.userId);
      console.log("Recommendations data:", data); // Debug log
      setRecommendations(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load recommendations");
    } finally {
      setLoadingRecs(false);
    }
  }

  async function handleLoadBenchmark() {
    setError("");
    if (!auth.userId) {
      setError("Please log in first.");
      return;
    }
    try {
      setLoadingBenchmark(true);
      const data = await getSkillBenchmark(auth.userId);
      setBenchmark(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load benchmark");
    } finally {
      setLoadingBenchmark(false);
    }
  }

  async function handleLoadRoleFit() {
    setError("");
    if (!auth.userId) {
      setError("Please log in first.");
      return;
    }
    try {
      setLoadingRoleFit(true);
      const data = await getRoleFit(auth.userId);
      setRoleFit(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load role suitability");
    } finally {
      setLoadingRoleFit(false);
    }
  }

  async function handleOfferResponse(offerId, response) {
    if (!window.confirm(`Are you sure you want to ${response} this offer?`)) return;
    try {
      await respondToOffer(offerId, response);
      showSuccess(`Offer ${response} successfully!`);
      // Refresh
      const myOffers = await getStudentOffers();
      setOffers(myOffers);
    } catch (error) {
      setError("Failed to respond to offer");
    }
  }

  function showSuccess(message) {
    const existingMsg = document.querySelector('.success-toast');
    if (existingMsg) existingMsg.remove();

    const successMsg = document.createElement("div");
    successMsg.className = "success-toast";
    successMsg.textContent = message;
    successMsg.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #10b981;
      color: white;
      padding: 12px 24px;
      border-radius: 8px;
      font-weight: 500;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      z-index: 10000;
      animation: slideIn 0.3s ease;
    `;
    document.body.appendChild(successMsg);
    setTimeout(() => {
      successMsg.style.animation = 'slideOut 0.3s ease';
      setTimeout(() => successMsg.remove(), 300);
    }, 3000);
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (file) {
      setResumeFile(file);
      setError(""); // Clear any previous errors
    }
  }

  // Get user initials for avatar
  const getUserInitials = () => {
    if (userProfile.name) {
      return userProfile.name.charAt(0).toUpperCase();
    }
    return "U"; // Default if no name
  };

  return (
    <div style={styles.container}>
      {/* HEADER */}
      <div style={styles.header}>
        <div style={styles.headerContent}>
          <h1 style={styles.title}>Career Development Dashboard</h1>
          <p style={styles.subtitle}>
            Welcome back! Track your skills, resumes, and career progress.
          </p>
        </div>

        <div style={styles.headerRight}>
          <div style={styles.userBadge}>
            <div style={styles.avatar}>{getUserInitials()}</div>
            <div>
              <div style={styles.userName}>
                {userProfile.name || "User"}
              </div>
              <div style={styles.userStatus}>
                {userProfile.email ? `${userProfile.email} • ` : ""}{userProfile.role}
              </div>
            </div>
          </div>
          <button style={styles.notificationButton}>
            <svg style={styles.bellIcon} viewBox="0 0 24 24">
              <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z" />
            </svg>
          </button>
        </div>
      </div>

      {/* MAIN CONTENT GRID */}
      <div style={styles.mainGrid}>
        {/* LEFT SIDEBAR - REMOVED */}

        {/* MAIN CONTENT */}
        <div style={styles.mainContent}>

          {/* OFFERS SECTION - High Priority */}
          {offers.length > 0 && (
            <div style={{ ...styles.card, border: '1px solid #10b981', backgroundColor: '#f0fdf4' }}>
              <div style={styles.cardHeader}>
                <h2 style={{ ...styles.cardTitle, color: '#047857' }}>🎉 Job Offers</h2>
                <div style={{ ...styles.cardBadge, backgroundColor: '#10b981', color: 'white' }}>Action Required</div>
              </div>
              <div style={{ display: 'grid', gap: '16px' }}>
                {offers.map(offer => (
                  <div key={offer.id} style={{ backgroundColor: 'white', padding: '16px', borderRadius: '8px', border: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>{offer.job_title}</h3>
                      <p style={{ margin: '4px 0', color: '#4b5563' }}>{offer.company_name}</p>
                      <div style={{ display: 'flex', gap: '12px', fontSize: '14px', marginTop: '8px' }}>
                        <span style={{ fontWeight: '600' }}>💰 {offer.annual_salary}</span>
                        <span>📅 Join: {new Date(offer.joining_date).toLocaleDateString()}</span>
                      </div>
                      {offer.notes && <p style={{ fontSize: '13px', color: '#6b7280', marginTop: '8px', fontStyle: 'italic' }}>"{offer.notes}"</p>}
                    </div>

                    {offer.status === 'issued' ? (
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button onClick={() => handleOfferResponse(offer.id, 'accepted')} style={{ padding: '8px 16px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '600' }}>Accept</button>
                        <button onClick={() => handleOfferResponse(offer.id, 'rejected')} style={{ padding: '8px 16px', backgroundColor: '#white', color: '#ef4444', border: '1px solid #ef4444', borderRadius: '4px', cursor: 'pointer', fontWeight: '600' }}>Decline</button>
                      </div>
                    ) : (
                      <div style={{ padding: '6px 12px', borderRadius: '20px', backgroundColor: offer.status === 'accepted' ? '#10b981' : '#ef4444', color: 'white', fontWeight: 'bold', fontSize: '12px' }}>
                        {offer.status.toUpperCase()}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MY SKILLS SECTION WITH STATS */}
          <div style={styles.card}>
            <div style={styles.skillsHeader}>
              <div style={styles.skillsHeaderLeft}>
                <h2 style={styles.cardTitle}>My Skills Inventory</h2>
                <div style={styles.cardBadge}>Last updated: Today</div>
              </div>

              {/* QUICK STATS - MOVED HERE */}
              <div style={styles.statsCard}>
                <div style={styles.statItem}>
                  <div style={styles.statNumber}>{resumes.length}</div>
                  <div style={styles.statLabel}>Resumes</div>
                </div>
                <div style={styles.statDivider}></div>
                <div style={styles.statItem}>
                  <div style={styles.statNumber}>
                    {skillsInput.split(',').filter(s => s.trim()).length}
                  </div>
                  <div style={styles.statLabel}>Skills</div>
                </div>
                <div style={styles.statDivider}></div>
                <div style={styles.statItem}>
                  <div style={styles.statNumber}>
                    {benchmark ? `${benchmark.readiness_percentage}%` : '--'}
                  </div>
                  <div style={styles.statLabel}>Readiness</div>
                </div>
              </div>
            </div>

            <textarea
              rows={4}
              style={styles.textArea}
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder="Enter your skills separated by commas (e.g., React, Node.js, Python, AWS, Docker...)"
            />
            <div style={styles.cardFooter}>
              <button
                onClick={handleSaveSkills}
                disabled={savingSkills}
                style={savingSkills ? styles.buttonDisabled : styles.primaryButton}
              >
                {savingSkills ? (
                  <>
                    <svg style={styles.spinner} viewBox="0 0 24 24">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" strokeDasharray="31.4 31.4" />
                    </svg>
                    Saving...
                  </>
                ) : 'Save Skills'}
              </button>
              <div style={styles.skillCount}>
                {skillsInput.split(',').filter(s => s.trim()).length} skills added
              </div>
            </div>
          </div>

          {/* RESUME MANAGER - FIXED UPLOAD */}
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <h2 style={styles.cardTitle}>Resume Manager</h2>
              <div style={styles.cardBadge}>{resumes.length} uploaded</div>
            </div>

            <div style={styles.uploadSection}>
              <input
                type="file"
                id="resume-upload"
                accept=".pdf,.doc,.docx"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <div style={styles.uploadArea}>
                <label htmlFor="resume-upload" style={styles.uploadLabel}>
                  <svg style={styles.uploadIcon} viewBox="0 0 24 24">
                    <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z" />
                  </svg>
                  <div style={styles.uploadText}>
                    <div style={styles.uploadTitle}>
                      {resumeFile ? resumeFile.name : "Click to select resume"}
                    </div>
                    <div style={styles.uploadSubtitle}>
                      {resumeFile ? `${(resumeFile.size / 1024 / 1024).toFixed(2)} MB` : "Supports PDF, DOC, DOCX (Max 5MB)"}
                    </div>
                  </div>
                </label>
                <button
                  onClick={handleUploadResume}
                  disabled={uploadingResume || !resumeFile}
                  style={uploadingResume || !resumeFile ? styles.buttonDisabled : styles.successButton}
                >
                  {uploadingResume ? 'Uploading...' : 'Upload Resume'}
                </button>
              </div>
            </div>

            {resumes.length > 0 && (
              <div style={styles.resumeList}>
                <h3 style={styles.listTitle}>Your Resumes</h3>
                {resumes.map((r) => (
                  <div key={r.id} style={styles.resumeItem}>
                    <div style={styles.resumeIcon}>
                      <svg viewBox="0 0 24 24" style={styles.fileIcon}>
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                      </svg>
                    </div>
                    <div style={styles.resumeInfo}>
                      <div style={styles.resumeName}>{r.original_filename}</div>
                      <div style={styles.resumeMeta}>
                        {r.ats_score ? `ATS Score: ${r.ats_score}` : 'Processing...'}
                      </div>
                    </div>
                    <button
                      onClick={() => handleViewResumeDetail(r.id)}
                      style={styles.viewButton}
                    >
                      View Details
                    </button>
                  </div>
                ))}
              </div>
            )}

            {selectedResumeDetail && (
              <div style={styles.resumeDetail}>
                <div style={styles.detailHeader}>
                  <h3 style={styles.detailTitle}>Resume Analysis Report</h3>
                  <div style={styles.scoreBadge}>
                    ATS Score: <strong>{selectedResumeDetail.ats_score || 'N/A'}</strong>
                  </div>
                </div>

                {/* Summary Section */}
                <div style={styles.summarySection}>
                  <h4 style={styles.summaryTitle}>
                    <svg style={styles.summaryIcon} viewBox="0 0 24 24">
                      <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14zM7 10h2v7H7zm4-3h2v10h-2zm4-3h2v13h-2z" />
                    </svg>
                    Quick Summary
                  </h4>
                  <div style={styles.summaryContent}>
                    <div style={styles.summaryItem}>
                      <span style={styles.summaryLabel}>Total Skills Detected:</span>
                      <span style={styles.summaryValue}>{selectedResumeDetail.skills?.length || 0}</span>
                    </div>
                    <div style={styles.summaryItem}>
                      <span style={styles.summaryLabel}>ATS Compatibility:</span>
                      <span style={styles.summaryValue}>
                        {selectedResumeDetail.ats_score >= 80 ? 'Excellent' :
                          selectedResumeDetail.ats_score >= 60 ? 'Good' :
                            selectedResumeDetail.ats_score >= 40 ? 'Fair' : 'Needs Improvement'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Skills Section */}
                {selectedResumeDetail.skills && selectedResumeDetail.skills.length > 0 && (
                  <div style={styles.skillsSection}>
                    <h4 style={styles.sectionTitle}>
                      <svg style={styles.sectionIcon} viewBox="0 0 24 24">
                        <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                      </svg>
                      Detected Skills ({selectedResumeDetail.skills.length})
                    </h4>
                    <div style={styles.skillsChips}>
                      {selectedResumeDetail.skills.map((skill, idx) => (
                        <span key={idx} style={styles.skillChip}>{skill}</span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Key Points Section */}
                {selectedResumeDetail.parsed_text_preview && (
                  <div style={styles.keyPointsSection}>
                    <h4 style={styles.sectionTitle}>
                      <svg style={styles.sectionIcon} viewBox="0 0 24 24">
                        <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
                      </svg>
                      Key Highlights
                    </h4>
                    <div style={styles.keyPointsList}>
                      {extractKeyPoints(selectedResumeDetail.parsed_text_preview).map((point, idx) => (
                        <div key={idx} style={styles.keyPoint}>
                          <svg style={styles.bulletIcon} viewBox="0 0 24 24">
                            <circle cx="12" cy="12" r="4" />
                          </svg>
                          <span>{point}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Detailed Analysis */}
                {selectedResumeDetail.analysis_summary && (
                  <div style={styles.analysisSection}>
                    <h4 style={styles.sectionTitle}>
                      <svg style={styles.sectionIcon} viewBox="0 0 24 24">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
                      </svg>
                      Detailed Analysis
                    </h4>
                    <div style={styles.analysisContent}>
                      {formatResumeAnalysis(selectedResumeDetail.analysis_summary)}
                    </div>
                  </div>
                )}

                {/* Raw Preview (Collapsible) */}
                {selectedResumeDetail.parsed_text_preview && (
                  <div style={styles.previewSection}>
                    <details style={styles.details}>
                      <summary style={styles.summary}>
                        <svg style={styles.chevronIcon} viewBox="0 0 24 24">
                          <path d="M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z" />
                        </svg>
                        View Full Parsed Text
                      </summary>
                      <div style={styles.previewBox}>
                        {selectedResumeDetail.parsed_text_preview}
                      </div>
                    </details>
                  </div>
                )}
              </div>
            )}
          </div>



          {/* ROADMAP GENERATOR */}
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <h2 style={styles.cardTitle}>Personalized Career Roadmap</h2>
              <div style={styles.cardBadge}>AI Powered</div>
            </div>

            <div style={styles.roleSelector}>
              <select
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                style={styles.select}
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label}
                  </option>
                ))}
              </select>
              <button
                onClick={handleGenerateRoadmap}
                disabled={loading}
                style={loading ? styles.buttonDisabled : styles.primaryButton}
              >
                {loading ? 'Generating...' : 'Generate Roadmap'}
              </button>
            </div>

            {roadmap && (
              <div style={styles.roadmap}>
                <div style={styles.roadmapStats}>
                  <div style={styles.statCard}>
                    <div style={styles.statCardTitle}>Current Skills</div>
                    <div style={styles.statCardValue}>
                      {roadmap.current_skills?.length || 0}
                    </div>
                    <div style={styles.statCardSkills}>
                      {roadmap.current_skills?.join(", ") || "None listed"}
                    </div>
                  </div>
                  <div style={styles.statCard}>
                    <div style={styles.statCardTitle}>Missing Skills</div>
                    <div style={styles.statCardValue}>
                      {roadmap.missing_skills?.length || 0}
                    </div>
                    <div style={styles.statCardSkills}>
                      {roadmap.missing_skills?.join(", ") || "None 🎉"}
                    </div>
                  </div>
                  <div style={styles.statCard}>
                    <div style={styles.statCardTitle}>Timeline</div>
                    <div style={styles.statCardValue}>90 Days</div>
                  </div>
                </div>

                <div style={styles.timeline}>
                  {["30_days", "60_days", "90_days"].map((period) => (
                    <div key={period} style={styles.timelinePhase}>
                      <div style={styles.phaseHeader}>
                        <div style={styles.phaseDot}></div>
                        <h3 style={styles.phaseTitle}>
                          {period.replace("_", " ")} Plan
                        </h3>
                      </div>
                      <ul style={styles.phaseList}>
                        {roadmap.roadmap[period].map((task, i) => (
                          <li key={i} style={styles.phaseItem}>
                            <svg style={styles.checkIcon} viewBox="0 0 24 24">
                              <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                            </svg>
                            {task}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ANALYTICS DASHBOARD - Unified UI */}
          <div style={styles.analyticsGrid}>
            {/* ENHANCED RECOMMENDATIONS */}
            <div style={styles.recommendationsCard}>
              <div style={styles.recommendationsHeader}>
                <div>
                  <h3 style={styles.recommendationsTitle}>AI-Powered Recommendations</h3>
                  <p style={styles.recommendationsSubtitle}>Personalized guidance based on your profile</p>
                </div>
                <button
                  onClick={handleLoadRecommendations}
                  disabled={loadingRecs}
                  style={loadingRecs ? styles.buttonDisabled : styles.primaryButton}
                >
                  {loadingRecs ? (
                    <>
                      <svg style={styles.spinner} viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" strokeDasharray="31.4 31.4" />
                      </svg>
                      Analyzing...
                    </>
                  ) : 'Get Recommendations'}
                </button>
              </div>

              {recommendations ? (
                <div style={styles.recommendationsContent}>
                  {/* Priority Skills Section */}
                  {recommendations.missing_skills && recommendations.missing_skills.length > 0 && (
                    <div style={styles.recommendationSection}>
                      <div style={styles.sectionHeader}>
                        <div style={styles.iconCircle} className="skills">
                          <svg style={styles.sectionIcon} viewBox="0 0 24 24">
                            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                          </svg>
                        </div>
                        <div>
                          <h4 style={styles.sectionTitle}>Priority Skills to Learn</h4>
                          <p style={styles.sectionDescription}>Based on market demand and your career goals</p>
                        </div>
                      </div>
                      <div style={styles.skillsGrid}>
                        {recommendations.missing_skills.map((skill, idx) => (
                          <div key={idx} style={styles.skillCard}>
                            <div style={styles.skillCardHeader}>
                              <svg style={styles.skillIcon} viewBox="0 0 24 24">
                                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                              </svg>
                              <span style={styles.skillName}>{skill}</span>
                            </div>
                            <div style={styles.skillProgress}>
                              <div style={styles.progressBar}>
                                <div style={styles.progressFill}></div>
                              </div>
                              <span style={styles.progressText}>Start Learning</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Projects Section */}
                  {recommendations.recommended_projects && recommendations.recommended_projects.length > 0 && (
                    <div style={styles.recommendationSection}>
                      <div style={styles.sectionHeader}>
                        <div style={styles.iconCircle} className="projects">
                          <svg style={styles.sectionIcon} viewBox="0 0 24 24">
                            <path d="M3 3v18h18V3H3zm16 16H5V5h14v14zM11 7h2v2h-2V7zm0 4h2v2h-2v-2zm0 4h2v2h-2v-2z" />
                          </svg>
                        </div>
                        <div>
                          <h4 style={styles.sectionTitle}>Recommended Hands-on Projects</h4>
                          <p style={styles.sectionDescription}>Build these projects to gain practical experience</p>
                        </div>
                      </div>
                      <div style={styles.projectList}>
                        {recommendations.recommended_projects.map((project, idx) => (
                          <div key={idx} style={styles.projectListItem}>
                            <div style={styles.projectNumber}>{idx + 1}</div>
                            <div style={styles.projectContent}>
                              <h5 style={styles.projectTitle}>{project}</h5>
                              <div style={styles.projectTags}>
                                <span style={styles.projectTag}>Self-paced</span>
                                <span style={styles.projectTag}>Practical Experience</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Certifications Section */}
                  {recommendations.recommended_certifications && recommendations.recommended_certifications.length > 0 && (
                    <div style={styles.recommendationSection}>
                      <div style={styles.sectionHeader}>
                        <div style={styles.iconCircle} className="certifications">
                          <svg style={styles.sectionIcon} viewBox="0 0 24 24">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm4.59-12.42L10 14.17l-2.59-2.58L6 13l4 4 8-8z" />
                          </svg>
                        </div>
                        <div>
                          <h4 style={styles.sectionTitle}>Recommended Certifications</h4>
                          <p style={styles.sectionDescription}>Pursue these certifications to validate your skills</p>
                        </div>
                      </div>
                      <div style={styles.certificationList}>
                        {recommendations.recommended_certifications.map((cert, idx) => (
                          <div key={idx} style={styles.certificationListItem}>
                            <div style={styles.certificationNumber}>{idx + 1}</div>
                            <div>
                              <h5 style={styles.certificationTitle}>{cert}</h5>
                              <p style={styles.certificationDescription}>Self-study certification to enhance your profile</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* No Recommendations State */}
                  {(!recommendations.missing_skills || recommendations.missing_skills.length === 0) &&
                    (!recommendations.recommended_projects || recommendations.recommended_projects.length === 0) &&
                    (!recommendations.recommended_certifications || recommendations.recommended_certifications.length === 0) && (
                      <div style={styles.emptyState}>
                        <svg style={styles.emptyStateIcon} viewBox="0 0 24 24">
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
                        </svg>
                        <h4>No recommendations yet</h4>
                        <p>Update your skills profile to get personalized recommendations</p>
                      </div>
                    )}
                </div>
              ) : (
                <div style={styles.recommendationsPlaceholder}>
                  <svg style={styles.placeholderIcon} viewBox="0 0 24 24">
                    <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14zM7 10h2v7H7zm4-3h2v10h-2zm4-3h2v13h-2z" />
                  </svg>
                  <h4>AI-Powered Insights Await</h4>
                  <p>Click "Get Recommendations" to receive personalized career guidance based on your profile</p>
                </div>
              )}
            </div>

            {/* MARKET READINESS - Unified UI */}
            <div style={styles.recommendationsCard}>
              <div style={styles.recommendationsHeader}>
                <div>
                  <h3 style={styles.recommendationsTitle}>Market Readiness Analysis</h3>
                  <p style={styles.recommendationsSubtitle}>See how prepared you are for the current job market</p>
                </div>
                <button
                  onClick={handleLoadBenchmark}
                  disabled={loadingBenchmark}
                  style={loadingBenchmark ? styles.buttonDisabled : styles.primaryButton}
                >
                  {loadingBenchmark ? (
                    <>
                      <svg style={styles.spinner} viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" strokeDasharray="31.4 31.4" />
                      </svg>
                      Analyzing...
                    </>
                  ) : 'Analyze Readiness'}
                </button>
              </div>

              {benchmark ? (
                <div style={styles.recommendationsContent}>
                  {/* Readiness Score Section */}
                  <div style={styles.recommendationSection}>
                    <div style={styles.sectionHeader}>
                      <div style={styles.iconCircle} className="readiness">
                        <svg style={styles.sectionIcon} viewBox="0 0 24 24">
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                        </svg>
                      </div>
                      <div>
                        <h4 style={styles.sectionTitle}>Market Readiness Score</h4>
                        <p style={styles.sectionDescription}>Your overall preparedness for target roles</p>
                      </div>
                    </div>
                    <div style={styles.readinessScore}>
                      <div style={{
                        ...styles.scoreCircle,
                        background: `conic-gradient(#0077b5 ${benchmark.readiness_percentage * 3.6}deg, #e2e8f0 0deg)`
                      }}>
                        <div style={styles.scoreCircleInner}>
                          <div style={styles.scoreValue}>{benchmark.readiness_percentage}%</div>
                          <div style={styles.scoreLabel}>Readiness</div>
                        </div>
                      </div>
                      <div style={styles.scoreDescription}>
                        <p>Based on current market demands and your skill profile, you are {benchmark.readiness_percentage >= 75 ? 'well prepared' : benchmark.readiness_percentage >= 50 ? 'moderately prepared' : 'needing improvement'} for target roles.</p>
                      </div>
                    </div>
                  </div>

                  {/* Matched Skills Section */}
                  {benchmark.matched_skills && benchmark.matched_skills.length > 0 && (
                    <div style={styles.recommendationSection}>
                      <div style={styles.sectionHeader}>
                        <div style={styles.iconCircle} className="matched">
                          <svg style={styles.sectionIcon} viewBox="0 0 24 24">
                            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                          </svg>
                        </div>
                        <div>
                          <h4 style={styles.sectionTitle}>Matched Skills ({benchmark.matched_skills.length})</h4>
                          <p style={styles.sectionDescription}>Skills you have that match market requirements</p>
                        </div>
                      </div>
                      <div style={styles.skillsChips}>
                        {benchmark.matched_skills.map((skill, idx) => (
                          <span key={idx} style={styles.skillChipMatched}>{skill}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Missing Skills Section */}
                  {benchmark.missing_skills && benchmark.missing_skills.length > 0 && (
                    <div style={styles.recommendationSection}>
                      <div style={styles.sectionHeader}>
                        <div style={styles.iconCircle} className="missing">
                          <svg style={styles.sectionIcon} viewBox="0 0 24 24">
                            <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
                          </svg>
                        </div>
                        <div>
                          <h4 style={styles.sectionTitle}>Skills to Improve ({benchmark.missing_skills.length})</h4>
                          <p style={styles.sectionDescription}>Skills you need to develop for better market readiness</p>
                        </div>
                      </div>
                      <div style={styles.skillsList}>
                        {benchmark.missing_skills.map((skill, idx) => (
                          <div key={idx} style={styles.missingSkillItem}>
                            <div style={styles.missingSkillNumber}>{idx + 1}</div>
                            <div style={styles.missingSkillContent}>
                              <h5 style={styles.missingSkillTitle}>{skill}</h5>
                              <div style={styles.missingSkillTags}>
                                <span style={styles.missingSkillTag}>High Demand</span>
                                <span style={styles.missingSkillTag}>Priority</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div style={styles.recommendationsPlaceholder}>
                  <svg style={styles.placeholderIcon} viewBox="0 0 24 24">
                    <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14zM7 10h2v7H7zm4-3h2v10h-2zm4-3h2v13h-2z" />
                  </svg>
                  <h4>Market Readiness Analysis</h4>
                  <p>Click "Analyze Readiness" to see how prepared you are for current market demands</p>
                </div>
              )}
            </div>

            {/* ROLE SUITABILITY - Unified UI */}
            <div style={styles.recommendationsCard}>
              <div style={styles.recommendationsHeader}>
                <div>
                  <h3 style={styles.recommendationsTitle}>Role Suitability Analysis</h3>
                  <p style={styles.recommendationsSubtitle}>Discover roles that best match your skills and profile</p>
                </div>
                <button
                  onClick={handleLoadRoleFit}
                  disabled={loadingRoleFit}
                  style={loadingRoleFit ? styles.buttonDisabled : styles.primaryButton}
                >
                  {loadingRoleFit ? (
                    <>
                      <svg style={styles.spinner} viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" strokeDasharray="31.4 31.4" />
                      </svg>
                      Analyzing...
                    </>
                  ) : 'Find Suitable Roles'}
                </button>
              </div>

              {roleFit.length > 0 ? (
                <div style={styles.recommendationsContent}>
                  {/* Top Matched Roles Section */}
                  <div style={styles.recommendationSection}>
                    <div style={styles.sectionHeader}>
                      <div style={styles.iconCircle} className="roles">
                        <svg style={styles.sectionIcon} viewBox="0 0 24 24">
                          <path d="M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z" />
                        </svg>
                      </div>
                      <div>
                        <h4 style={styles.sectionTitle}>Recommended Roles ({roleFit.length})</h4>
                        <p style={styles.sectionDescription}>Roles that best match your current skill set</p>
                      </div>
                    </div>
                    <div style={styles.rolesList}>
                      {roleFit.map((role, idx) => (
                        <div key={idx} style={styles.roleCard}>
                          <div style={styles.roleCardHeader}>
                            <div style={styles.roleRank}>{idx + 1}</div>
                            <div style={styles.roleInfo}>
                              <h5 style={styles.roleTitle}>{role.role.replaceAll("_", " ")}</h5>
                              <div style={styles.roleMatch}>
                                <div style={styles.matchBar}>
                                  <div
                                    style={{
                                      ...styles.matchFill,
                                      width: `${role.match_percentage}%`,
                                      backgroundColor: role.match_percentage >= 80 ? '#10b981' :
                                        role.match_percentage >= 60 ? '#f59e0b' : '#ef4444'
                                    }}
                                  ></div>
                                </div>
                                <div style={styles.matchPercentage}>{role.match_percentage}% Match</div>
                              </div>
                            </div>
                          </div>

                          {/* Skills Summary */}
                          <div style={styles.roleSkillsSummary}>
                            <div style={styles.skillSummaryItem}>
                              <svg style={styles.summaryIconSmall} viewBox="0 0 24 24">
                                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                              </svg>
                              <span>{role.matched_skills?.length || 0} skills matched</span>
                            </div>
                            <div style={styles.skillSummaryItem}>
                              <svg style={styles.summaryIconSmall} viewBox="0 0 24 24">
                                <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
                              </svg>
                              <span>{role.missing_skills?.length || 0} skills to learn</span>
                            </div>
                          </div>

                          {/* Skills Preview */}
                          {role.matched_skills && role.matched_skills.length > 0 && (
                            <div style={styles.roleSkillsPreview}>
                              <div style={styles.skillsPreviewLabel}>Key Matched Skills:</div>
                              <div style={styles.skillsPreviewChips}>
                                {role.matched_skills.slice(0, 4).map((skill, skillIdx) => (
                                  <span key={skillIdx} style={styles.skillPreviewChip}>{skill}</span>
                                ))}
                                {role.matched_skills.length > 4 && (
                                  <span style={styles.moreSkills}>+{role.matched_skills.length - 4} more</span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Role Comparison Summary */}
                  <div style={styles.recommendationSection}>
                    <div style={styles.sectionHeader}>
                      <div style={styles.iconCircle} className="comparison">
                        <svg style={styles.sectionIcon} viewBox="0 0 24 24">
                          <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14zM7 10h2v7H7zm4-3h2v10h-2zm4-3h2v13h-2z" />
                        </svg>
                      </div>
                      <div>
                        <h4 style={styles.sectionTitle}>Role Comparison Summary</h4>
                        <p style={styles.sectionDescription}>Overview of your suitability across different roles</p>
                      </div>
                    </div>
                    <div style={styles.comparisonStats}>
                      <div style={styles.statItem}>
                        <div style={styles.statValue}>
                          {roleFit.filter(r => r.match_percentage >= 80).length}
                        </div>
                        <div style={styles.statLabel}>Excellent Matches</div>
                      </div>
                      <div style={styles.statDivider}></div>
                      <div style={styles.statItem}>
                        <div style={styles.statValue}>
                          {roleFit.filter(r => r.match_percentage >= 60 && r.match_percentage < 80).length}
                        </div>
                        <div style={styles.statLabel}>Good Matches</div>
                      </div>
                      <div style={styles.statDivider}></div>
                      <div style={styles.statItem}>
                        <div style={styles.statValue}>
                          {roleFit.filter(r => r.match_percentage < 60).length}
                        </div>
                        <div style={styles.statLabel}>Needs Improvement</div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={styles.recommendationsPlaceholder}>
                  <svg style={styles.placeholderIcon} viewBox="0 0 24 24">
                    <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14zM7 10h2v7H7zm4-3h2v10h-2zm4-3h2v13h-2z" />
                  </svg>
                  <h4>Role Suitability Analysis</h4>
                  <p>Click "Find Suitable Roles" to discover roles that best match your skills and experience</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* CURRENT GOALS SECTION - MOVED BEFORE FOOTER */}
      <div style={styles.goalsSection}>
        <div style={styles.goalsCard}>
          <h3 style={styles.goalsTitle}>Current Goals</h3>
          <div style={styles.goalsList}>
            <div style={styles.goalItem}>
              <div style={styles.goalDot}></div>
              <span>Complete 3 projects this month</span>
            </div>
            <div style={styles.goalItem}>
              <div style={styles.goalDot}></div>
              <span>Update resume with new skills</span>
            </div>
            <div style={styles.goalItem}>
              <div style={styles.goalDot}></div>
              <span>Apply to 5 target companies</span>
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <div style={styles.footer}>
        <div style={styles.footerContent}>
          <div style={styles.footerLinks}>
            <span style={styles.footerLink}>Privacy Policy</span>
            <span style={styles.footerLink}>Terms of Service</span>
            <span style={styles.footerLink}>Help Center</span>
            <span style={styles.footerLink}>Contact Support</span>
          </div>
          <button
            onClick={() => {
              localStorage.removeItem("auth");
              window.location.href = "/login";
            }}
            style={styles.logoutButton}
          >
            <svg style={styles.logoutIcon} viewBox="0 0 24 24">
              <path d="M10.09 15.59L11.5 17l5-5-5-5-1.41 1.41L12.67 11H3v2h9.67l-2.58 2.59zM19 3H5c-1.11 0-2 .9-2 2v4h2V5h14v14H5v-4H3v4c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z" />
            </svg>
            Logout
          </button>
        </div>
      </div>

      {/* ERROR TOAST */}
      {error && (
        <div style={styles.errorToast}>
          <svg style={styles.errorIcon} viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v6z" />
          </svg>
          <span style={styles.errorText}>{error}</span>
          <button onClick={() => setError("")} style={styles.toastClose}>
            ×
          </button>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#f5f7fa',
    fontFamily: '"Segoe UI", system-ui, -apple-system, sans-serif',
    width: '100vw',
    maxWidth: '100%',
    overflowX: 'hidden',
    margin: 0,
    padding: 0,
    boxSizing: 'border-box',
  },
  header: {
    backgroundColor: '#fff',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
    padding: '20px 40px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid #e6e9ed',
    width: '100%',
    boxSizing: 'border-box',
    position: 'sticky',
    top: 0,
    zIndex: 100,
  },
  headerContent: {
    flex: 1,
  },
  title: {
    fontSize: '28px',
    fontWeight: '700',
    color: '#1a202c',
    margin: '0',
    background: 'linear-gradient(135deg, #0077b5 0%, #00a0dc 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  subtitle: {
    fontSize: '14px',
    color: '#64748b',
    marginTop: '8px',
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
  },
  userBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '10px 16px',
    backgroundColor: '#f8fafc',
    borderRadius: '12px',
    border: '1px solid #e2e8f0',
  },
  avatar: {
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    backgroundColor: '#0077b5',
    color: 'white',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '600',
    fontSize: '16px',
  },
  userName: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#1a202c',
  },
  userStatus: {
    fontSize: '12px',
    color: '#64748b',
  },
  notificationButton: {
    backgroundColor: 'transparent',
    border: 'none',
    cursor: 'pointer',
    padding: '8px',
    borderRadius: '8px',
    color: '#64748b',
    transition: 'all 0.2s',
  },
  bellIcon: {
    width: '24px',
    height: '24px',
    fill: 'currentColor',
  },
  mainGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr',
    gap: '24px',
    padding: '24px',
    maxWidth: '100%',
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 'calc(100vh - 120px)',
  },
  mainContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    width: '100%',
    maxWidth: '100%',
    boxSizing: 'border-box',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: '16px',
    padding: '24px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    width: '100%',
    boxSizing: 'border-box',
  },
  skillsHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '24px',
    width: '100%',
    flexWrap: 'wrap',
    gap: '20px',
  },
  skillsHeaderLeft: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  cardTitle: {
    fontSize: '18px',
    fontWeight: '600',
    color: '#1a202c',
    margin: 0,
  },
  cardBadge: {
    fontSize: '12px',
    color: '#64748b',
    backgroundColor: '#f1f5f9',
    padding: '4px 12px',
    borderRadius: '12px',
    whiteSpace: 'nowrap',
    alignSelf: 'flex-start',
  },
  // Stats Card Styles - Modified for horizontal layout
  statsCard: {
    backgroundColor: '#f8fafc',
    borderRadius: '12px',
    padding: '16px 24px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    maxWidth: '400px',
    border: '1px solid #e2e8f0',
  },
  statItem: {
    textAlign: 'center',
    flex: 1,
  },
  statNumber: {
    fontSize: '20px',
    fontWeight: '700',
    color: '#0077b5',
  },
  statLabel: {
    fontSize: '11px',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginTop: '2px',
  },
  statDivider: {
    width: '1px',
    height: '30px',
    backgroundColor: '#e2e8f0',
  },
  textArea: {
    width: '100%',
    padding: '16px',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    fontSize: '14px',
    color: '#1a202c',
    resize: 'vertical',
    minHeight: '120px',
    fontFamily: 'inherit',
    transition: 'all 0.2s',
    boxSizing: 'border-box',
  },
  cardFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '16px',
    width: '100%',
    flexWrap: 'wrap',
    gap: '16px',
  },
  primaryButton: {
    backgroundColor: '#0077b5',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    transition: 'all 0.2s',
    minWidth: '140px',
  },
  buttonDisabled: {
    backgroundColor: '#cbd5e1',
    color: '#64748b',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'not-allowed',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    opacity: 0.7,
    minWidth: '140px',
  },
  successButton: {
    backgroundColor: '#10b981',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s',
    minWidth: '140px',
  },
  spinner: {
    width: '16px',
    height: '16px',
    animation: 'spin 1s linear infinite',
  },
  skillCount: {
    fontSize: '12px',
    color: '#64748b',
    whiteSpace: 'nowrap',
  },
  uploadSection: {
    marginBottom: '24px',
    width: '100%',
  },
  uploadArea: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    alignItems: 'center',
    width: '100%',
  },
  uploadLabel: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px',
    padding: '32px',
    border: '2px dashed #e2e8f0',
    borderRadius: '12px',
    cursor: 'pointer',
    color: '#64748b',
    width: '100%',
    textAlign: 'center',
    transition: 'all 0.2s',
    '&:hover': {
      borderColor: '#0077b5',
      backgroundColor: '#f8fafc',
    },
  },
  uploadIcon: {
    width: '48px',
    height: '48px',
    fill: '#cbd5e1',
  },
  uploadText: {
    textAlign: 'center',
  },
  uploadTitle: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#475569',
    marginBottom: '4px',
    wordBreak: 'break-word',
  },
  uploadSubtitle: {
    fontSize: '12px',
    color: '#94a3b8',
  },
  resumeList: {
    marginTop: '24px',
    width: '100%',
  },
  listTitle: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#475569',
    marginBottom: '12px',
  },
  resumeItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    padding: '16px',
    backgroundColor: '#f8fafc',
    borderRadius: '8px',
    marginBottom: '8px',
    transition: 'all 0.2s',
    width: '100%',
    boxSizing: 'border-box',
    '&:hover': {
      backgroundColor: '#f1f5f9',
    },
  },
  resumeIcon: {
    width: '40px',
    height: '40px',
    backgroundColor: '#e2e8f0',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  fileIcon: {
    width: '20px',
    height: '20px',
    fill: '#64748b',
  },
  resumeInfo: {
    flex: 1,
    minWidth: 0,
  },
  resumeName: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#1a202c',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  resumeMeta: {
    fontSize: '12px',
    color: '#64748b',
  },
  viewButton: {
    backgroundColor: 'transparent',
    border: '1px solid #0077b5',
    color: '#0077b5',
    padding: '8px 16px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s',
    whiteSpace: 'nowrap',
    flexShrink: 0,
    '&:hover': {
      backgroundColor: '#0077b5',
      color: 'white',
    },
  },
  // Enhanced Resume Detail Styles
  resumeDetail: {
    marginTop: '24px',
    padding: '24px',
    backgroundColor: '#f8fafc',
    borderRadius: '12px',
    width: '100%',
    boxSizing: 'border-box',
    border: '1px solid #e2e8f0',
  },
  detailHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '24px',
    flexWrap: 'wrap',
    gap: '12px',
    paddingBottom: '16px',
    borderBottom: '2px solid #e2e8f0',
  },
  detailTitle: {
    fontSize: '20px',
    fontWeight: '700',
    color: '#1a202c',
    margin: 0,
    background: 'linear-gradient(135deg, #0077b5 0%, #00a0dc 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  scoreBadge: {
    backgroundColor: '#10b981',
    color: 'white',
    padding: '8px 16px',
    borderRadius: '20px',
    fontSize: '14px',
    fontWeight: '600',
    whiteSpace: 'nowrap',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  summarySection: {
    backgroundColor: 'white',
    padding: '20px',
    borderRadius: '12px',
    marginBottom: '24px',
    border: '1px solid #e2e8f0',
  },
  summaryTitle: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#1a202c',
    marginBottom: '16px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  summaryIcon: {
    width: '20px',
    height: '20px',
    fill: '#0077b5',
  },
  summaryContent: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '16px',
  },
  summaryItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  summaryLabel: {
    fontSize: '12px',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  summaryValue: {
    fontSize: '18px',
    fontWeight: '700',
    color: '#1a202c',
  },
  skillsSection: {
    backgroundColor: 'white',
    padding: '20px',
    borderRadius: '12px',
    marginBottom: '24px',
    border: '1px solid #e2e8f0',
  },
  sectionIcon: {
    width: '20px',
    height: '20px',
    fill: '#0077b5',
  },
  skillsChips: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    marginTop: '16px',
  },
  skillChip: {
    backgroundColor: '#dbeafe',
    color: '#1e40af',
    padding: '8px 16px',
    borderRadius: '20px',
    fontSize: '14px',
    fontWeight: '500',
    whiteSpace: 'nowrap',
    border: '1px solid #93c5fd',
  },
  keyPointsSection: {
    backgroundColor: 'white',
    padding: '20px',
    borderRadius: '12px',
    marginBottom: '24px',
    border: '1px solid #e2e8f0',
  },
  keyPointsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    marginTop: '16px',
  },
  keyPoint: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
    padding: '12px',
    backgroundColor: '#f0f9ff',
    borderRadius: '8px',
    borderLeft: '4px solid #0077b5',
  },
  bulletIcon: {
    width: '16px',
    height: '16px',
    fill: '#0077b5',
    flexShrink: 0,
    marginTop: '2px',
  },
  analysisSection: {
    backgroundColor: 'white',
    padding: '20px',
    borderRadius: '12px',
    marginBottom: '24px',
    border: '1px solid #e2e8f0',
  },
  analysisContent: {
    marginTop: '16px',
  },
  analysisPoint: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
    marginBottom: '12px',
    padding: '12px',
    backgroundColor: '#f8fafc',
    borderRadius: '8px',
    lineHeight: 1.6,
  },
  analysisBullet: {
    width: '16px',
    height: '16px',
    fill: '#10b981',
    flexShrink: 0,
    marginTop: '4px',
  },
  previewSection: {
    marginTop: '24px',
  },
  details: {
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    overflow: 'hidden',
  },
  summary: {
    padding: '16px',
    backgroundColor: '#f8fafc',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontWeight: '600',
    color: '#475569',
    fontSize: '14px',
    listStyle: 'none',
    '&::-webkit-details-marker': {
      display: 'none',
    },
  },
  chevronIcon: {
    width: '16px',
    height: '16px',
    fill: '#64748b',
    transition: 'transform 0.2s',
  },
  previewBox: {
    padding: '20px',
    backgroundColor: 'white',
    fontSize: '12px',
    color: '#64748b',
    lineHeight: '1.6',
    maxHeight: '300px',
    overflow: 'auto',
    whiteSpace: 'pre-wrap',
    borderTop: '1px solid #e2e8f0',
  },
  roleSelector: {
    display: 'flex',
    gap: '12px',
    marginBottom: '24px',
    width: '100%',
    flexWrap: 'wrap',
  },
  select: {
    flex: 1,
    minWidth: '200px',
    padding: '12px 16px',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    fontSize: '14px',
    color: '#1a202c',
    backgroundColor: 'white',
    cursor: 'pointer',
    boxSizing: 'border-box',
    '&:focus': {
      outline: 'none',
      borderColor: '#0077b5',
      boxShadow: '0 0 0 3px rgba(0, 119, 181, 0.1)',
    },
  },
  roadmap: {
    marginTop: '24px',
    width: '100%',
  },
  roadmapStats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '16px',
    marginBottom: '32px',
    width: '100%',
  },
  statCard: {
    backgroundColor: '#f8fafc',
    padding: '20px',
    borderRadius: '12px',
    textAlign: 'center',
    minWidth: 0,
  },
  statCardTitle: {
    fontSize: '12px',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: '8px',
  },
  statCardValue: {
    fontSize: '24px',
    fontWeight: '700',
    color: '#0077b5',
  },
  statCardSkills: {
    fontSize: '12px',
    color: '#64748b',
    marginTop: '8px',
    lineHeight: '1.4',
  },
  timeline: {
    display: 'flex',
    flexDirection: 'column',
    gap: '32px',
    width: '100%',
  },
  timelinePhase: {
    position: 'relative',
    paddingLeft: '40px',
    width: '100%',
  },
  phaseHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '16px',
    flexWrap: 'wrap',
  },
  phaseDot: {
    width: '24px',
    height: '24px',
    borderRadius: '50%',
    backgroundColor: '#0077b5',
    position: 'absolute',
    left: 0,
    flexShrink: 0,
  },
  phaseTitle: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#1a202c',
    textTransform: 'capitalize',
    margin: 0,
  },
  phaseList: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
    width: '100%',
  },
  phaseItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
    padding: '12px 0',
    fontSize: '14px',
    color: '#475569',
    borderBottom: '1px solid #f1f5f9',
    width: '100%',
    boxSizing: 'border-box',
  },
  checkIcon: {
    width: '16px',
    height: '16px',
    fill: '#10b981',
    flexShrink: 0,
    marginTop: '2px',
  },
  analyticsGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
    marginTop: '20px',
    width: '100%',
  },
  // Current Goals Section - Moved before footer
  goalsSection: {
    padding: '0 24px 24px 24px',
    width: '100%',
    boxSizing: 'border-box',
  },
  goalsCard: {
    backgroundColor: '#fff',
    borderRadius: '16px',
    padding: '24px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    width: '100%',
    boxSizing: 'border-box',
  },
  goalsTitle: {
    fontSize: '18px',
    fontWeight: '600',
    color: '#1a202c',
    marginBottom: '20px',
  },
  goalsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  goalItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px 0',
    fontSize: '14px',
    color: '#475569',
    borderBottom: '1px solid #f1f5f9',
  },
  goalDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    backgroundColor: '#0077b5',
    flexShrink: 0,
  },
  // Unified Recommendations Card Style
  recommendationsCard: {
    backgroundColor: '#fff',
    borderRadius: '16px',
    padding: '24px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    width: '100%',
    boxSizing: 'border-box',
  },
  recommendationsHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '32px',
    flexWrap: 'wrap',
    gap: '16px',
    paddingBottom: '24px',
    borderBottom: '2px solid #f1f5f9',
  },
  recommendationsTitle: {
    fontSize: '22px',
    fontWeight: '700',
    color: '#1a202c',
    margin: '0 0 8px 0',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  recommendationsSubtitle: {
    fontSize: '14px',
    color: '#64748b',
    margin: 0,
  },
  recommendationsContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: '32px',
  },
  recommendationSection: {
    backgroundColor: '#f8fafc',
    borderRadius: '12px',
    padding: '24px',
    border: '1px solid #e2e8f0',
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    marginBottom: '24px',
  },
  iconCircle: {
    width: '56px',
    height: '56px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    '&.skills': {
      backgroundColor: '#dbeafe',
    },
    '&.projects': {
      backgroundColor: '#fef3c7',
    },
    '&.certifications': {
      backgroundColor: '#d1fae5',
    },
    '&.readiness': {
      backgroundColor: '#c7d2fe',
    },
    '&.matched': {
      backgroundColor: '#bbf7d0',
    },
    '&.missing': {
      backgroundColor: '#fecaca',
    },
    '&.roles': {
      backgroundColor: '#ddd6fe',
    },
    '&.comparison': {
      backgroundColor: '#fde68a',
    },
  },
  sectionDescription: {
    fontSize: '14px',
    color: '#64748b',
    margin: '4px 0 0 0',
  },
  skillsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
    gap: '16px',
  },
  skillCard: {
    backgroundColor: 'white',
    padding: '20px',
    borderRadius: '12px',
    border: '1px solid #e2e8f0',
    transition: 'all 0.2s',
    '&:hover': {
      transform: 'translateY(-2px)',
      boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
    },
  },
  skillCardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '16px',
  },
  skillIcon: {
    width: '24px',
    height: '24px',
    fill: '#0077b5',
  },
  skillName: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#1a202c',
  },
  skillProgress: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  progressBar: {
    height: '6px',
    backgroundColor: '#e2e8f0',
    borderRadius: '3px',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    width: '30%',
    backgroundColor: '#0077b5',
    borderRadius: '3px',
  },
  progressText: {
    fontSize: '12px',
    color: '#64748b',
  },
  // Project List Styles
  projectList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    width: '100%',
  },
  projectListItem: {
    backgroundColor: 'white',
    padding: '16px',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    transition: 'all 0.2s',
    width: '100%',
    boxSizing: 'border-box',
    '&:hover': {
      backgroundColor: '#f8fafc',
    },
  },
  projectNumber: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: '#0077b5',
    color: 'white',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '700',
    fontSize: '14px',
    flexShrink: 0,
  },
  projectContent: {
    flex: 1,
  },
  projectTitle: {
    fontSize: '15px',
    fontWeight: '600',
    color: '#1a202c',
    margin: '0 0 8px 0',
  },
  projectTags: {
    display: 'flex',
    gap: '8px',
  },
  projectTag: {
    fontSize: '11px',
    color: '#475569',
    backgroundColor: '#f1f5f9',
    padding: '4px 8px',
    borderRadius: '12px',
  },
  // Certification List Styles
  certificationList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    width: '100%',
  },
  certificationListItem: {
    backgroundColor: 'white',
    padding: '16px',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    transition: 'all 0.2s',
    width: '100%',
    boxSizing: 'border-box',
    '&:hover': {
      backgroundColor: '#f8fafc',
    },
  },
  certificationNumber: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: '#d1fae5',
    color: '#065f46',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '700',
    fontSize: '14px',
    flexShrink: 0,
  },
  certificationTitle: {
    fontSize: '15px',
    fontWeight: '600',
    color: '#1a202c',
    margin: '0 0 4px 0',
  },
  certificationDescription: {
    fontSize: '13px',
    color: '#64748b',
    margin: 0,
  },
  // Market Readiness Specific Styles
  readinessScore: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '24px',
    marginTop: '16px',
  },
  scoreCircle: {
    width: '150px',
    height: '150px',
    borderRadius: '50%',
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreCircleInner: {
    width: '120px',
    height: '120px',
    borderRadius: '50%',
    backgroundColor: 'white',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
  },
  scoreValue: {
    fontSize: '32px',
    fontWeight: '700',
    color: '#1a202c',
    lineHeight: 1,
  },
  scoreLabel: {
    fontSize: '12px',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginTop: '4px',
  },
  scoreDescription: {
    textAlign: 'center',
    maxWidth: '600px',
    fontSize: '14px',
    color: '#475569',
    lineHeight: 1.6,
  },
  skillChipMatched: {
    backgroundColor: '#d1fae5',
    color: '#065f46',
    padding: '8px 16px',
    borderRadius: '20px',
    fontSize: '14px',
    fontWeight: '500',
    whiteSpace: 'nowrap',
    border: '1px solid #a7f3d0',
  },
  skillsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    width: '100%',
  },
  missingSkillItem: {
    backgroundColor: 'white',
    padding: '16px',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    transition: 'all 0.2s',
    width: '100%',
    boxSizing: 'border-box',
    '&:hover': {
      backgroundColor: '#fef2f2',
    },
  },
  missingSkillNumber: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: '#fee2e2',
    color: '#991b1b',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '700',
    fontSize: '14px',
    flexShrink: 0,
  },
  missingSkillContent: {
    flex: 1,
  },
  missingSkillTitle: {
    fontSize: '15px',
    fontWeight: '600',
    color: '#1a202c',
    margin: '0 0 8px 0',
  },
  missingSkillTags: {
    display: 'flex',
    gap: '8px',
  },
  missingSkillTag: {
    fontSize: '11px',
    color: '#991b1b',
    backgroundColor: '#fee2e2',
    padding: '4px 8px',
    borderRadius: '12px',
  },
  // Role Suitability Specific Styles
  rolesList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    width: '100%',
  },
  roleCard: {
    backgroundColor: 'white',
    padding: '20px',
    borderRadius: '12px',
    border: '1px solid #e2e8f0',
    transition: 'all 0.2s',
    width: '100%',
    boxSizing: 'border-box',
    '&:hover': {
      transform: 'translateY(-2px)',
      boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
    },
  },
  roleCardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    marginBottom: '16px',
  },
  roleRank: {
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    backgroundColor: '#0077b5',
    color: 'white',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '700',
    fontSize: '16px',
    flexShrink: 0,
  },
  roleInfo: {
    flex: 1,
  },
  roleTitle: {
    fontSize: '18px',
    fontWeight: '700',
    color: '#1a202c',
    margin: '0 0 12px 0',
    textTransform: 'capitalize',
  },
  roleMatch: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  matchBar: {
    flex: 1,
    height: '8px',
    backgroundColor: '#e2e8f0',
    borderRadius: '4px',
    overflow: 'hidden',
  },
  matchFill: {
    height: '100%',
    borderRadius: '4px',
    transition: 'width 0.5s ease',
  },
  matchPercentage: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#475569',
    whiteSpace: 'nowrap',
    minWidth: '80px',
  },
  roleSkillsSummary: {
    display: 'flex',
    gap: '16px',
    marginBottom: '16px',
    paddingBottom: '16px',
    borderBottom: '1px solid #e2e8f0',
  },
  skillSummaryItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '14px',
    color: '#475569',
  },
  summaryIconSmall: {
    width: '16px',
    height: '16px',
    fill: '#64748b',
  },
  roleSkillsPreview: {
    marginTop: '8px',
  },
  skillsPreviewLabel: {
    fontSize: '12px',
    color: '#64748b',
    marginBottom: '8px',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  skillsPreviewChips: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
  },
  skillPreviewChip: {
    backgroundColor: '#dbeafe',
    color: '#1e40af',
    padding: '6px 12px',
    borderRadius: '16px',
    fontSize: '12px',
    fontWeight: '500',
    whiteSpace: 'nowrap',
  },
  moreSkills: {
    fontSize: '12px',
    color: '#64748b',
    display: 'flex',
    alignItems: 'center',
  },
  comparisonStats: {
    backgroundColor: 'white',
    padding: '20px',
    borderRadius: '12px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    border: '1px solid #e2e8f0',
  },
  emptyState: {
    textAlign: 'center',
    padding: '40px 20px',
  },
  emptyStateIcon: {
    width: '48px',
    height: '48px',
    fill: '#cbd5e1',
    marginBottom: '16px',
  },
  recommendationsPlaceholder: {
    textAlign: 'center',
    padding: '60px 20px',
    backgroundColor: '#f8fafc',
    borderRadius: '12px',
    border: '2px dashed #e2e8f0',
  },
  placeholderIcon: {
    width: '64px',
    height: '64px',
    fill: '#cbd5e1',
    marginBottom: '16px',
  },
  footer: {
    marginTop: '0',
    padding: '24px 40px',
    backgroundColor: '#fff',
    borderTop: '1px solid #e6e9ed',
    width: '100%',
    boxSizing: 'border-box',
  },
  footerContent: {
    maxWidth: '100%',
    margin: '0 auto',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '16px',
  },
  footerLinks: {
    display: 'flex',
    gap: '24px',
    flexWrap: 'wrap',
  },
  footerLink: {
    fontSize: '12px',
    color: '#64748b',
    cursor: 'pointer',
    transition: 'color 0.2s',
    whiteSpace: 'nowrap',
    '&:hover': {
      color: '#0077b5',
    },
  },
  logoutButton: {
    backgroundColor: 'transparent',
    border: '1px solid #ef4444',
    color: '#ef4444',
    padding: '8px 16px',
    borderRadius: '6px',
    fontSize: '14px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    transition: 'all 0.2s',
    whiteSpace: 'nowrap',
    '&:hover': {
      backgroundColor: '#ef4444',
      color: 'white',
    },
  },
  logoutIcon: {
    width: '16px',
    height: '16px',
    fill: 'currentColor',
  },
  errorToast: {
    position: 'fixed',
    bottom: '24px',
    right: '24px',
    backgroundColor: '#ef4444',
    color: 'white',
    padding: '16px 20px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    boxShadow: '0 10px 25px rgba(239, 68, 68, 0.3)',
    zIndex: 10000,
    maxWidth: 'min(400px, calc(100vw - 48px))',
    boxSizing: 'border-box',
    animation: 'slideIn 0.3s ease',
  },
  errorIcon: {
    width: '20px',
    height: '20px',
    fill: 'currentColor',
    flexShrink: 0,
  },
  errorText: {
    flex: 1,
    fontSize: '14px',
    overflowWrap: 'break-word',
  },
  toastClose: {
    backgroundColor: 'transparent',
    border: 'none',
    color: 'white',
    fontSize: '24px',
    cursor: 'pointer',
    padding: 0,
    marginLeft: 'auto',
    flexShrink: 0,
    '&:hover': {
      opacity: 0.8,
    },
  },
};

// Add CSS animations
const styleSheet = document.styleSheets[0] || document.createElement('style');
if (document.styleSheets.length === 0) {
  document.head.appendChild(styleSheet);
}

const animations = `
  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  
  @keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  
  @keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(100%); opacity: 0; }
  }
  
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }
  
  details[open] .chevron-icon {
    transform: rotate(180deg);
  }
  
  .recommendations-card .recommendation-section {
    animation: fadeIn 0.5s ease;
  }
  
  .skill-card:hover .progress-fill {
    width: 60% !important;
    transition: width 0.3s ease;
  }
  
  /* Responsive styles */
  @media (max-width: 1200px) {
    .main-grid {
      grid-template-columns: 1fr;
    }
    
    .skills-grid {
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    }
  }
  
  @media (max-width: 992px) {
    .main-grid {
      grid-template-columns: 1fr;
      gap: 16px;
    }
    
    .header {
      padding: 16px 24px;
      flex-wrap: wrap;
    }
    
    .header-right {
      margin-top: 12px;
    }
    
    .recommendations-header {
      flex-direction: column;
      align-items: stretch;
    }
    
    .recommendations-header button {
      align-self: flex-start;
    }
  }
  
  @media (max-width: 768px) {
    .main-grid {
      padding: 16px;
    }
    
    .card {
      padding: 20px;
    }
    
    .skills-header {
      flex-direction: column;
      align-items: stretch;
    }
    
    .stats-card {
      max-width: 100%;
    }
    
    .role-selector {
      flex-direction: column;
    }
    
    .select {
      min-width: 100% !important;
    }
    
    .card-footer {
      flex-direction: column;
      align-items: stretch;
      gap: 12px;
    }
    
    .primary-button, .success-button, .button-disabled {
      width: 100%;
      justify-content: center;
    }
    
    .analytics-grid {
      grid-template-columns: 1fr;
    }
    
    .footer-content {
      flex-direction: column;
      align-items: flex-start;
      gap: 12px;
    }
    
    .skills-grid {
      grid-template-columns: 1fr;
    }
    
    .project-list-item,
    .certification-list-item,
    .missing-skill-item {
      flex-direction: column;
      align-items: flex-start;
      gap: 12px;
    }
    
    .project-content,
    .certification-content,
    .missing-skill-content {
      width: 100%;
    }
    
    .detail-header {
      flex-direction: column;
      align-items: flex-start;
      gap: 16px;
    }
    
    .score-badge {
      align-self: flex-start;
    }
    
    .role-card-header {
      flex-direction: column;
      align-items: flex-start;
      gap: 12px;
    }
    
    .role-match {
      width: 100%;
    }
    
    .role-skills-summary {
      flex-direction: column;
      gap: 8px;
    }
    
    .comparison-stats {
      flex-direction: column;
      gap: 16px;
    }
    
    .stat-divider {
      width: 100%;
      height: 1px;
    }
  }
  
  @media (max-width: 480px) {
    .header {
      flex-direction: column;
      align-items: flex-start;
    }
    
    .header-right {
      width: 100%;
      justify-content: space-between;
    }
    
    .user-badge {
      flex: 1;
    }
    
    .timeline-phase {
      padding-left: 30px;
    }
    
    .phase-dot {
      width: 20px;
      height: 20px;
    }
    
    .error-toast {
      bottom: 16px;
      right: 16px;
      left: 16px;
      max-width: 100%;
    }
    
    .section-header {
      flex-direction: column;
      align-items: flex-start;
      gap: 12px;
    }
    
    .icon-circle {
      width: 48px;
      height: 48px;
    }
    
    .project-number,
    .certification-number,
    .missing-skill-number,
    .role-rank {
      width: 28px;
      height: 28px;
      font-size: 12px;
    }
    
    .score-circle {
      width: 120px;
      height: 120px;
    }
    
    .score-circle-inner {
      width: 96px;
      height: 96px;
    }
    
    .score-value {
      font-size: 24px;
    }
  }
`;

try {
  styleSheet.insertRule(animations, styleSheet.cssRules.length);
} catch (e) {
  console.log('Styles added successfully');
}