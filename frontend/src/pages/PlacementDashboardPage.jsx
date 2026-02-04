import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  getAuth,
  api,
} from "../api";

export default function PlacementDashboardPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const auth = getAuth();

  const urlTab = searchParams.get('tab') || 'dashboard';
  const [activeTab, setActiveTab] = useState(urlTab);
  const [companies, setCompanies] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [resumeStats, setResumeStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [uploadStatus, setUploadStatus] = useState(null);

  // Update URL when tab changes
  useEffect(() => {
    const params = new URLSearchParams();
    if (activeTab !== 'dashboard') {
      params.set('tab', activeTab);
    }
    navigate(`/placement-dashboard?${params.toString()}`, { replace: true });
  }, [activeTab, navigate]);

  // Check if user is placement cell
  useEffect(() => {
    if (auth.role !== "placement_cell") {
      navigate("/dashboard");
    }
    loadDashboardData();
  }, [auth.role, navigate]);

  const handleLogout = () => {
    if (window.confirm("Are you sure you want to logout?")) {
      // Clear authentication tokens
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      sessionStorage.clear();

      // Navigate to login page
      navigate('/login');
    }
  };

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError("");
      console.log("Loading dashboard data...");

      // Clear previous data to prevent stale data
      setResumes([]);
      setResumeStats(null);
      setAnalytics(null);

      // Load companies
      const companiesRes = await api.get("/placement/companies/");
      console.log("Companies response:", companiesRes.data);
      setCompanies(companiesRes.data);

      // Load jobs
      console.log("Fetching jobs from API...");
      const jobsRes = await api.get("/placement/job-descriptions/");
      console.log("Jobs API response:", jobsRes.data);

      // Handle different response formats
      let jobsData = jobsRes.data;

      if (jobsData && jobsData.data && Array.isArray(jobsData.data)) {
        setJobs(jobsData.data);
      } else if (jobsData && jobsData.results && Array.isArray(jobsData.results)) {
        setJobs(jobsData.results);
      } else if (Array.isArray(jobsData)) {
        setJobs(jobsData);
      } else {
        console.warn("Unexpected jobs response format:", jobsData);
        setJobs([]);
      }

      console.log("Jobs loaded:", jobs.length);

      // Load resumes - Add cache busting to prevent stale data
      const timestamp = new Date().getTime();
      const resumesRes = await api.get(`/placement/resumes/?limit=100&_t=${timestamp}`);
      console.log("Resumes response:", resumesRes.data);

      // Handle different response formats for resumes
      let resumesData = [];
      if (resumesRes.data?.resumes && Array.isArray(resumesRes.data.resumes)) {
        resumesData = resumesRes.data.resumes;
      } else if (Array.isArray(resumesRes.data)) {
        resumesData = resumesRes.data;
      }

      console.log(`Loaded ${resumesData.length} resumes`);
      setResumes(resumesData);

      // Load resume stats with cache busting
      try {
        const statsRes = await api.get(`/placement/resumes/stats?_t=${timestamp}`);
        console.log("Resume stats:", statsRes.data);
        setResumeStats(statsRes.data);
      } catch (err) {
        console.log("Resume stats not available yet:", err);
        setResumeStats(null);
      }

      // Load analytics with cache busting
      try {
        const analyticsRes = await api.get(`/placement/analytics/dashboard?_t=${timestamp}`);
        console.log("Analytics:", analyticsRes.data);
        setAnalytics(analyticsRes.data);
      } catch (err) {
        console.log("Analytics not available yet:", err);
        setAnalytics(null);
      }

      console.log("Dashboard data loaded successfully");

    } catch (err) {
      console.error("Failed to load dashboard data:", err);
      setError("Failed to load dashboard data: " + (err.response?.data?.detail || err.message || "Unknown error"));
    } finally {
      setLoading(false);
    }
  };

  const handleBulkUpload = async (files) => {
    const formData = new FormData();
    files.forEach(file => {
      formData.append("files", file);
    });

    try {
      setUploadStatus({ batchId: null, message: "Uploading files...", status: "uploading" });

      const res = await api.post("/placement/bulk-upload/", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });

      setUploadStatus({
        batchId: res.data.batch_id,
        message: res.data.message,
        status: "processing"
      });

      // Show status monitoring
      if (res.data.batch_id) {
        monitorUploadStatus(res.data.batch_id);
      }

      // Refresh data after a delay to allow processing
      setTimeout(() => {
        loadDashboardData();
      }, 3000);

    } catch (err) {
      setError("Failed to upload resumes");
      console.error(err);
      setUploadStatus({
        batchId: null,
        message: "Upload failed: " + (err.response?.data?.detail || err.message),
        status: "failed"
      });
    }
  };

  const monitorUploadStatus = async (batchId) => {
    let intervalId = null;

    try {
      intervalId = setInterval(async () => {
        try {
          const statusRes = await api.get(`/placement/bulk-upload/${batchId}/status`);

          setUploadStatus(prev => ({
            ...prev,
            currentStatus: statusRes.data.status,
            processed: statusRes.data.processed,
            failed: statusRes.data.failed,
            total: statusRes.data.total
          }));

          if (statusRes.data.status === "completed") {
            if (intervalId) clearInterval(intervalId);
            setUploadStatus(prev => ({
              ...prev,
              message: `Processing completed! Processed: ${statusRes.data.processed}, Failed: ${statusRes.data.failed}`,
              status: "completed"
            }));
            loadDashboardData();
          }
        } catch (err) {
          console.error("Error checking upload status:", err);
        }
      }, 2000);

      // Stop after 5 minutes
      setTimeout(() => {
        if (intervalId) clearInterval(intervalId);
      }, 300000);
    } catch (err) {
      console.error("Error setting up upload monitoring:", err);
      if (intervalId) clearInterval(intervalId);
    }
  };

  // Handle Add Company
  const handleAddCompany = async (companyData) => {
    try {
      await api.post("/placement/companies/", companyData);
      alert("Company added successfully!");
      loadDashboardData();
      setActiveTab("companies");
    } catch (err) {
      alert("Failed to add company: " + (err.response?.data?.detail || err.message));
    }
  };

  // Handle Update Company
  const handleUpdateCompany = async (companyId, companyData) => {
    try {
      await api.put(`/placement/companies/${companyId}`, companyData);
      alert("Company updated successfully!");
      loadDashboardData();
      return true;
    } catch (err) {
      alert("Failed to update company: " + (err.response?.data?.detail || err.message));
      return false;
    }
  };

  // Handle Delete Company
  const handleDeleteCompany = async (companyId, companyName) => {
    if (!window.confirm(`Are you sure you want to delete "${companyName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      await api.delete(`/placement/companies/${companyId}`);
      alert("Company deleted successfully!");
      loadDashboardData();
    } catch (err) {
      alert("Failed to delete company: " + (err.response?.data?.detail || err.message));
    }
  };

  // Handle verify resume
  const handleVerifyResume = async (resumeId, resumeName) => {
    try {
      await api.post(`/placement/resumes/${resumeId}/verify`);
      alert(`Resume "${resumeName}" verified successfully!`);
      loadDashboardData();
    } catch (err) {
      alert("Failed to verify resume: " + (err.response?.data?.detail || err.message));
    }
  };

  // Handle delete resume - UPDATED to handle immediate state update
  const handleDeleteResume = async (resumeId, resumeName) => {
    if (!window.confirm(`Are you sure you want to delete "${resumeName || 'this resume'}"? This action cannot be undone.`)) {
      return;
    }

    try {
      // Call the DELETE endpoint
      const response = await api.delete(`/placement/resumes/${resumeId}`);

      if (response.status === 200) {
        alert(`Resume "${resumeName || 'Unknown'}" deleted successfully!`);

        // IMMEDIATELY update the local state to reflect deletion
        setResumes(prevResumes => prevResumes.filter(r => r.id !== resumeId));

        // Also reload full data to ensure consistency
        setTimeout(() => {
          loadDashboardData();
        }, 500);

      } else {
        throw new Error(`Server returned status ${response.status}`);
      }

    } catch (err) {
      console.error("Failed to delete resume:", err);

      let errorMessage = "Failed to delete resume: ";

      if (err.response) {
        const status = err.response.status;
        const data = err.response.data;

        if (status === 404) {
          errorMessage += "Resume not found.";
        } else if (status === 400) {
          errorMessage += data.detail || "Cannot delete resume with associated shortlists.";
        } else if (status === 403) {
          errorMessage += "You don't have permission to delete this resume.";
        } else if (status === 405) {
          errorMessage += "DELETE method not allowed. Please update backend.";
        } else if (data && data.detail) {
          errorMessage += data.detail;
        } else {
          errorMessage += `Server error (${status})`;
        }
      } else if (err.message) {
        errorMessage += err.message;
      } else {
        errorMessage += "Unknown error occurred.";
      }

      alert(errorMessage);
    }
  };

  // Helper function to format date properly
  const formatDateForBackend = (dateString) => {
    if (!dateString) {
      // Default: 30 days from now
      return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    }

    try {
      // HTML date input gives YYYY-MM-DD, add time to make it a full datetime
      const date = new Date(dateString + 'T23:59:59');
      if (isNaN(date.getTime())) {
        throw new Error('Invalid date');
      }
      return date.toISOString();
    } catch (err) {
      console.error('Date formatting error:', err);
      // Fallback to default
      return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    }
  };

  // Handle create test job
  const handleCreateTestJob = async () => {
    if (companies.length === 0) {
      alert("Please add at least one company first!");
      setActiveTab("add-company");
      return;
    }

    const testDeadline = formatDateForBackend();

    const testJob = {
      job_title: "Software Engineer Intern",
      company_id: companies[0].id,
      job_type: "Internship",
      location: "Remote",
      description: "Test job description for demonstration purposes.",
      required_skills: ["Python", "JavaScript", "SQL"],
      application_deadline: testDeadline,
      salary_range: "$20-25/hour",
      status: "active"
    };

    try {
      console.log("Creating test job:", testJob);
      const response = await api.post("/placement/job-descriptions/", testJob);
      console.log("Test job created:", response.data);
      alert("Test job created successfully!");
      loadDashboardData();
      setActiveTab("jobs");
    } catch (err) {
      console.error("Error creating test job:", err);
      console.error("Error response data:", err.response?.data);

      let errorMessage = "Failed to create test job";
      if (err.response?.data?.detail) {
        errorMessage = err.response.data.detail;
      } else if (err.response?.data?.message) {
        errorMessage = err.response.data.message;
      } else if (typeof err.response?.data === 'string') {
        errorMessage = err.response.data;
      } else if (err.response?.data) {
        errorMessage = JSON.stringify(err.response.data);
      } else if (err.message) {
        errorMessage = err.message;
      }

      alert(`Failed to create test job: ${errorMessage}`);
    }
  };

  // Handle create real job
  const handleAddJob = async (jobData) => {
    try {
      console.log("=== JOB CREATION DEBUG ===");
      console.log("Original job data:", jobData);

      // Format date properly
      const formattedDeadline = formatDateForBackend(jobData.application_deadline);
      console.log("Formatted deadline:", formattedDeadline);

      // Build payload EXACTLY as backend expects
      const payload = {
        job_title: jobData.job_title,
        company_id: parseInt(jobData.company_id),
        job_type: jobData.job_type || "Full-time",
        location: jobData.location || "Remote",
        description: jobData.description || "",
        required_skills: Array.isArray(jobData.required_skills)
          ? jobData.required_skills
          : (jobData.requirements
            ? typeof jobData.requirements === 'string'
              ? jobData.requirements.split('\n')
                .map(s => s.trim())
                .filter(s => s.length > 0)
              : []
            : []),
        application_deadline: formattedDeadline,
        salary_range: jobData.salary_range || "Not specified",
        status: "active"
      };

      console.log("Payload being sent to backend:", payload);
      console.log("Payload JSON string:", JSON.stringify(payload));

      const response = await api.post("/placement/job-descriptions/", payload);
      console.log("✅ Success! Response:", response.data);

      alert(`Job "${payload.job_title}" created successfully!`);
      loadDashboardData();
      return true;

    } catch (err) {
      console.error("❌ Job creation failed!");
      console.error("Error object:", err);

      // Extract meaningful error message
      let errorMessage = "Unknown error occurred";

      if (err.response) {
        console.error("Response status:", err.response.status);
        console.error("Response data:", err.response.data);

        const errorData = err.response.data;

        if (errorData.detail) {
          errorMessage = errorData.detail;
        } else if (errorData.message) {
          errorMessage = errorData.message;
        } else if (typeof errorData === 'string') {
          errorMessage = errorData;
        } else if (Array.isArray(errorData)) {
          errorMessage = errorData.map(e => e.msg || e.message || JSON.stringify(e)).join('\n');
        } else if (typeof errorData === 'object') {
          errorMessage = JSON.stringify(errorData);
        }
      } else if (err.request) {
        console.error("No response received:", err.request);
        errorMessage = "No response from server. Check network connection.";
      } else {
        console.error("Request setup error:", err.message);
        errorMessage = err.message;
      }

      console.error("Final error message:", errorMessage);
      alert(`Failed to create job:\n\n${errorMessage}`);
      return false;
    }
  };

  // Handle delete job - NEW FUNCTION
  const handleDeleteJob = async (jobId, jobTitle, force = false) => {
    if (!window.confirm(`Are you sure you want to delete "${jobTitle}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const endpoint = force
        ? `/placement/job-descriptions/${jobId}/force`
        : `/placement/job-descriptions/${jobId}`;

      const response = await api.delete(endpoint);

      if (response.status === 200) {
        const message = force
          ? `Job "${jobTitle}" and all associated shortlists deleted successfully!`
          : `Job "${jobTitle}" deleted successfully!`;

        alert(message);
        loadDashboardData();
      } else {
        throw new Error(`Server returned status ${response.status}`);
      }

    } catch (err) {
      console.error("Failed to delete job:", err);

      let errorMessage = "Failed to delete job: ";

      if (err.response) {
        const status = err.response.status;
        const data = err.response.data;

        if (status === 404) {
          errorMessage += "Job not found.";
        } else if (status === 400) {
          // Check if it's about shortlists
          if (data.detail && data.detail.includes("associated candidate") || data.detail.includes("associated shortlist")) {
            const confirmForceDelete = window.confirm(
              `This job has associated candidates. Do you want to force delete the job and all associated data?\n\n` +
              `Regular delete: ${data.detail}\n\n` +
              `Force delete will remove the job and all associated candidate matches.`
            );

            if (confirmForceDelete) {
              // Retry with force delete
              handleDeleteJob(jobId, jobTitle, true);
              return;
            } else {
              return; // User cancelled
            }
          } else {
            errorMessage += data.detail;
          }
        } else if (status === 403) {
          errorMessage += "You don't have permission to delete this job.";
        } else if (status === 405) {
          errorMessage += "DELETE method not allowed. Please update backend.";
        } else if (data && data.detail) {
          errorMessage += data.detail;
        } else {
          errorMessage += `Server error (${status})`;
        }
      } else if (err.message) {
        errorMessage += err.message;
      } else {
        errorMessage += "Unknown error occurred.";
      }

      alert(errorMessage);
    }
  };

  return (
    <div style={styles.container}>
      {/* Header */}
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <h1 style={styles.title}>Placement Cell Management</h1>
          <div style={styles.userInfo}>
            <span style={styles.userEmail}>{auth.email || "User"}</span>
            <span style={styles.userRole}>({auth.role?.replace("_", " ") || "Placement Cell"})</span>
          </div>
        </div>
        <div style={styles.headerActions}>
          <button
            type="button"
            style={styles.logoutButton}
            onClick={handleLogout}
            title="Logout"
          >
            <span style={styles.logoutIcon}>🚪</span>
            Logout
          </button>
          <button
            type="button"
            style={styles.primaryButton}
            onClick={() => setActiveTab("bulk-upload")}
          >
            📁 Bulk Upload Resumes
          </button>
          <button
            type="button"
            style={styles.secondaryButton}
            onClick={() => setActiveTab("add-company")}
          >
            ➕ Add Company
          </button>
        </div>
      </header>

      {/* Tabs Navigation */}
      <nav style={styles.tabs}>
        {["dashboard", "resumes", "companies", "jobs", "shortlists", "forwarded", "analytics", "bulk-upload", "add-company"].map(tab => (
          <button
            key={tab}
            type="button"
            style={{
              ...styles.tabButton,
              ...(activeTab === tab ? styles.activeTab : {})
            }}
            onClick={() => setActiveTab(tab)}
          >
            {tab.replace("-", " ").toUpperCase()}
          </button>
        ))}
      </nav>

      {/* Loading/Error State */}
      {loading && (
        <div style={styles.loadingOverlay}>
          <div style={styles.loadingSpinner}></div>
          <p>Loading dashboard data...</p>
        </div>
      )}

      {error && (
        <div style={styles.errorAlert}>
          <p>{error}</p>
          <button type="button" onClick={() => setError("")} style={styles.smallButton}>Dismiss</button>
          <button type="button" onClick={loadDashboardData} style={styles.primaryButton}>Retry</button>
        </div>
      )}

      {/* Upload Status */}
      {uploadStatus && (
        <div style={{
          ...styles.uploadStatus,
          backgroundColor: uploadStatus.status === 'completed' ? '#d1fae5' :
            uploadStatus.status === 'failed' ? '#fee2e2' : '#fef3c7',
          borderColor: uploadStatus.status === 'completed' ? '#10b981' :
            uploadStatus.status === 'failed' ? '#ef4444' : '#f59e0b',
          color: uploadStatus.status === 'completed' ? '#065f46' :
            uploadStatus.status === 'failed' ? '#991b1b' : '#92400e'
        }}>
          <div style={{ flex: 1 }}>
            <p style={{ fontWeight: 'bold', marginBottom: '8px' }}>{uploadStatus.message}</p>
            {uploadStatus.currentStatus && (
              <p>Status: {uploadStatus.currentStatus}</p>
            )}
            {uploadStatus.processed !== undefined && (
              <p>Progress: {uploadStatus.processed}/{uploadStatus.total} processed ({uploadStatus.failed} failed)</p>
            )}
            {uploadStatus.batchId && (
              <p style={{ fontSize: '12px', marginTop: '8px' }}>Batch ID: {uploadStatus.batchId}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setUploadStatus(null)}
            style={styles.smallButton}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content */}
      <div style={styles.main}>
        {activeTab === "dashboard" && (
          <DashboardOverview
            analytics={analytics}
            companies={companies}
            jobs={jobs}
            resumeStats={resumeStats}
            resumes={resumes}
          />
        )}
        {activeTab === "resumes" && (
          <ResumesTab
            resumes={resumes}
            resumeStats={resumeStats}
            onRefresh={loadDashboardData}
            onVerifyResume={handleVerifyResume}
            onDeleteResume={handleDeleteResume}
          />
        )}
        {activeTab === "companies" && (
          <CompaniesTab
            companies={companies}
            onUpdateCompany={handleUpdateCompany}
            onDeleteCompany={handleDeleteCompany}
          />
        )}
        {activeTab === "jobs" && (
          <JobsTab
            jobs={jobs}
            companies={companies}
            onCreateTestJob={handleCreateTestJob}
            onAddJob={handleAddJob}
            onDeleteJob={handleDeleteJob} // Pass delete function
            onRefresh={loadDashboardData}
            formatDateForBackend={formatDateForBackend}
            setActiveTab={setActiveTab}
          />
        )}
        {activeTab === "shortlists" && (
          <ShortlistsTab
            jobs={jobs}
            onRefresh={loadDashboardData}
            api={api}
          />
        )}
        {activeTab === "forwarded" && (
          <ForwardedTab
            jobs={jobs}
            api={api}
            onRefresh={loadDashboardData}
          />
        )}
        {activeTab === "analytics" && <AnalyticsTab analytics={analytics} />}
        {activeTab === "bulk-upload" && <BulkUploadTab onUpload={handleBulkUpload} uploadStatus={uploadStatus} />}
        {activeTab === "add-company" && <AddCompanyTab onAddCompany={handleAddCompany} />}
      </div>
    </div>
  );
}

// Dashboard Overview Component - COMPLETELY UPDATED
const DashboardOverview = ({ analytics, companies, jobs, resumeStats, resumes }) => {
  // Calculate metrics based on ACTUAL data, not stale analytics
  const totalStudents = resumes.length || 0;
  const placedStudents = analytics?.overview?.placed_students || 0;
  const placementRate = totalStudents > 0
    ? Math.round((placedStudents / totalStudents) * 100)
    : 0;

  const totalResumes = resumes.length || 0;
  const verifiedResumes = resumes.filter(r => r.is_verified).length || 0;
  const verificationRate = totalResumes > 0
    ? Math.round((verifiedResumes / totalResumes) * 100)
    : 0;

  return (
    <div>
      <div style={styles.dashboardGrid}>
        {/* Total Students - Based on ACTUAL resumes */}
        <div style={styles.statsCard}>
          <h3>Total Students</h3>
          <p style={styles.statNumber}>{totalStudents}</p>
          <small style={{ color: '#6b7280', fontSize: '12px' }}>
            Active resumes
          </small>
        </div>

        {/* Total Shortlisted */}
        <div style={styles.statsCard}>
          <h3>Total Shortlisted</h3>
          <p style={styles.statNumber}>{analytics?.overview?.total_shortlisted || 0}</p>
          <small style={{ color: '#6b7280', fontSize: '12px' }}>
            Result of matching
          </small>
        </div>

        {/* Placed Students */}
        <div style={styles.statsCard}>
          <h3>Placed Students</h3>
          <p style={styles.statNumber}>{placedStudents}</p>
        </div>

        {/* Placement Rate - Recalculated */}
        <div style={styles.statsCard}>
          <h3>Placement Rate</h3>
          <p style={styles.statNumber}>{placementRate}%</p>
          <small style={{ color: '#6b7280', fontSize: '12px' }}>
            Based on {totalStudents} students
          </small>
        </div>

        {/* Active Companies */}
        <div style={styles.statsCard}>
          <h3>Active Companies</h3>
          <p style={styles.statNumber}>{companies?.length || 0}</p>
        </div>

        {/* Active Jobs */}
        <div style={styles.statsCard}>
          <h3>Active Jobs</h3>
          <p style={styles.statNumber}>{jobs?.length || 0}</p>
        </div>

        {/* Total Resumes - Consistent with students */}
        <div style={styles.statsCard}>
          <h3>Total Resumes</h3>
          <p style={styles.statNumber}>{totalResumes}</p>
          <small style={{ color: '#6b7280', fontSize: '12px' }}>
            Same as total students
          </small>
        </div>
      </div>

      {/* Resume Verification Stats */}
      <div style={styles.dashboardGrid}>
        <div style={styles.statsCard}>
          <h3>Verified Resumes</h3>
          <p style={styles.statNumber}>{verifiedResumes}</p>
          <small style={{ color: '#6b7280', fontSize: '12px' }}>
            {verificationRate}% verified
          </small>
        </div>

        <div style={styles.statsCard}>
          <h3>Verification Rate</h3>
          <p style={styles.statNumber}>{verificationRate}%</p>
        </div>

        {/* Use resumeStats for recent batches if available */}
        <div style={styles.statsCard}>
          <h3>Recent Batches</h3>
          <p style={styles.statNumber}>
            {resumeStats?.recent_batches?.length || 0}
          </p>
        </div>
      </div>

      {/* Recent Items Section */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '24px', marginTop: '32px' }}>
        <div style={{ backgroundColor: 'white', padding: '24px', borderRadius: '12px' }}>
          <h3>Recent Companies ({companies?.slice(0, 5)?.length || 0})</h3>
          <ul style={{ paddingLeft: '20px' }}>
            {companies?.slice(0, 5).map(company => (
              <li key={company.id} style={{ marginBottom: '8px' }}>
                <strong>{company.name}</strong> - {company.industry || 'No industry'}
              </li>
            ))}
            {(companies?.length === 0) && <li>No companies added yet</li>}
          </ul>
        </div>

        <div style={{ backgroundColor: 'white', padding: '24px', borderRadius: '12px' }}>
          <h3>Recent Jobs ({jobs?.slice(0, 5)?.length || 0})</h3>
          <ul style={{ paddingLeft: '20px' }}>
            {jobs?.slice(0, 5).map(job => (
              <li key={job.id} style={{ marginBottom: '8px' }}>
                <strong>{job.job_title || 'Untitled Job'}</strong> - {job.company_name || 'Unknown Company'}
              </li>
            ))}
            {(jobs?.length === 0) && <li>No jobs posted yet</li>}
          </ul>
        </div>

        <div style={{ backgroundColor: 'white', padding: '24px', borderRadius: '12px' }}>
          <h3>Recent Resumes ({resumes?.slice(0, 5)?.length || 0})</h3>
          <ul style={{ paddingLeft: '20px' }}>
            {resumes?.slice(0, 5).map(resume => (
              <li key={resume.id} style={{ marginBottom: '8px' }}>
                <strong>{resume.full_name || 'Unknown Student'}</strong> - {resume.university || 'No university'}
              </li>
            ))}
            {(resumes?.length === 0) && <li>No resumes uploaded yet</li>}
          </ul>
        </div>
      </div>
    </div>
  );
};

// Resumes Tab Component
const ResumesTab = ({ resumes, resumeStats, onRefresh, onVerifyResume, onDeleteResume }) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("analyzed_at");
  const [sortOrder, setSortOrder] = useState("desc");
  const [selectedResume, setSelectedResume] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [selectAll, setSelectAll] = useState(false);
  const [selectedResumes, setSelectedResumes] = useState({});

  // Handle bulk delete
  const handleBulkDelete = async () => {
    const selectedIds = Object.keys(selectedResumes).filter(id => selectedResumes[id]);

    if (selectedIds.length === 0) {
      alert("Please select at least one resume to delete.");
      return;
    }

    const confirmMessage = `Are you sure you want to delete ${selectedIds.length} resume(s)? This action cannot be undone.`;

    if (!window.confirm(confirmMessage)) {
      return;
    }

    setDeleting(true);

    let successCount = 0;
    let errorCount = 0;

    for (const resumeId of selectedIds) {
      try {
        const resume = resumes.find(r => r.id == resumeId);
        await onDeleteResume(resumeId, resume?.full_name || "Selected resume");
        successCount++;
      } catch (error) {
        console.error(`Failed to delete resume ${resumeId}:`, error);
        errorCount++;
      }
    }

    // Clear selections
    setSelectedResumes({});
    setSelectAll(false);
    setDeleting(false);

    // Show summary
    if (successCount > 0 && errorCount === 0) {
      alert(`Successfully deleted ${successCount} resume(s)!`);
    } else if (successCount > 0 && errorCount > 0) {
      alert(`Deleted ${successCount} resume(s). ${errorCount} resume(s) failed to delete.`);
    } else {
      alert(`Failed to delete ${errorCount} resume(s).`);
    }
  };

  const handleSelectAll = () => {
    const newSelectAll = !selectAll;
    setSelectAll(newSelectAll);

    const newSelected = {};
    filteredResumes.forEach(resume => {
      newSelected[resume.id] = newSelectAll;
    });
    setSelectedResumes(newSelected);
  };

  const handleSelectResume = (resumeId) => {
    setSelectedResumes(prev => ({
      ...prev,
      [resumeId]: !prev[resumeId]
    }));
  };

  const filteredResumes = resumes.filter(resume => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      (resume.full_name && resume.full_name.toLowerCase().includes(term)) ||
      (resume.email && resume.email.toLowerCase().includes(term)) ||
      (resume.university && resume.university.toLowerCase().includes(term)) ||
      (resume.branch && resume.branch.toLowerCase().includes(term))
    );
  });

  const sortedResumes = [...filteredResumes].sort((a, b) => {
    if (sortBy === "analyzed_at") {
      return sortOrder === "desc"
        ? new Date(b.analyzed_at) - new Date(a.analyzed_at)
        : new Date(a.analyzed_at) - new Date(b.analyzed_at);
    }
    if (sortBy === "full_name") {
      return sortOrder === "desc"
        ? (b.full_name || "").localeCompare(a.full_name || "")
        : (a.full_name || "").localeCompare(b.full_name || "");
    }
    if (sortBy === "cgpa") {
      return sortOrder === "desc"
        ? (b.cgpa || 0) - (a.cgpa || 0)
        : (a.cgpa || 0) - (b.cgpa || 0);
    }
    return 0;
  });

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return date.toLocaleDateString() + " " + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getSkillsArray = (skills) => {
    if (!skills) return [];

    if (Array.isArray(skills)) {
      return skills;
    }

    if (typeof skills === 'string') {
      try {
        const parsed = JSON.parse(skills);
        if (Array.isArray(parsed)) {
          return parsed;
        }
        return skills.split(',').map(s => s.trim()).filter(s => s);
      } catch (e) {
        return skills.split(',').map(s => s.trim()).filter(s => s);
      }
    }

    return [];
  };

  const formatSkills = (skills, maxItems = 3) => {
    const skillsArray = getSkillsArray(skills);
    if (skillsArray.length === 0) return 'N/A';

    const displaySkills = skillsArray.slice(0, maxItems);
    const displayText = displaySkills.join(', ');

    if (skillsArray.length > maxItems) {
      return displayText + '...';
    }

    return displayText;
  };

  const handleViewResume = (resume, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setSelectedResume(resume);
    setShowModal(true);
    return false;
  };

  const handleCloseModal = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setShowModal(false);
    setSelectedResume(null);
    return false;
  };

  const handleVerify = async (resumeId, resumeName, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    await onVerifyResume(resumeId, resumeName);
    return false;
  };

  const handleDelete = async (resumeId, resumeName, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    setDeleting(true);
    try {
      await onDeleteResume(resumeId, resumeName);
    } finally {
      setDeleting(false);
    }
    return false;
  };

  const selectedCount = Object.values(selectedResumes).filter(val => val).length;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h2>Uploaded Resumes ({resumes.length})</h2>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <button
            type="button"
            style={styles.primaryButton}
            onClick={onRefresh}
            disabled={deleting}
          >
            🔄 Refresh
          </button>

          {selectedCount > 0 && (
            <button
              type="button"
              style={{
                ...styles.primaryButton,
                backgroundColor: '#ef4444',
                opacity: deleting ? 0.7 : 1
              }}
              onClick={handleBulkDelete}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : `🗑️ Delete Selected (${selectedCount})`}
            </button>
          )}
        </div>
      </div>

      {resumeStats && (
        <div style={styles.dashboardGrid}>
          <div style={styles.statsCard}>
            <h3>Total Resumes</h3>
            <p style={styles.statNumber}>{resumeStats.total_resumes || 0}</p>
          </div>
          <div style={styles.statsCard}>
            <h3>Verified</h3>
            <p style={styles.statNumber}>{resumeStats.verified_resumes || 0}</p>
          </div>
          <div style={styles.statsCard}>
            <h3>Verification Rate</h3>
            <p style={styles.statNumber}>{resumeStats.verification_rate?.toFixed(1) || 0}%</p>
          </div>
          <div style={styles.statsCard}>
            <h3>Recent Batches</h3>
            <p style={styles.statNumber}>{resumeStats.recent_batches?.length || 0}</p>
          </div>
        </div>
      )}

      <div style={{
        backgroundColor: 'white',
        padding: '20px',
        borderRadius: '12px',
        marginBottom: '24px',
        display: 'flex',
        gap: '16px',
        alignItems: 'center'
      }}>
        <input
          type="text"
          placeholder="Search by name, email, university, or branch..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          style={{
            flex: 1,
            padding: '10px',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            fontSize: '14px'
          }}
        />
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          style={{ padding: '10px', borderRadius: '6px', border: '1px solid #d1d5db' }}
        >
          <option value="analyzed_at">Sort by Date</option>
          <option value="full_name">Sort by Name</option>
          <option value="cgpa">Sort by CGPA</option>
        </select>
        <button
          type="button"
          onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
          style={{ padding: '10px', borderRadius: '6px', backgroundColor: '#f3f4f6', border: 'none' }}
        >
          {sortOrder === 'desc' ? '↓ Desc' : '↑ Asc'}
        </button>
      </div>

      {sortedResumes.length === 0 ? (
        <div style={{ backgroundColor: 'white', padding: '32px', borderRadius: '12px', textAlign: 'center' }}>
          <p style={{ fontSize: '18px', color: '#6b7280' }}>No resumes found.</p>
          <p>Upload resumes using the "Bulk Upload Resumes" tab.</p>
        </div>
      ) : (
        <div style={styles.tableContainer}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.tableTh}>
                  <input
                    type="checkbox"
                    checked={selectAll}
                    onChange={handleSelectAll}
                    style={{ cursor: 'pointer' }}
                    disabled={deleting}
                  />
                </th>
                <th style={styles.tableTh}>Name</th>
                <th style={styles.tableTh}>Email</th>
                <th style={styles.tableTh}>University</th>
                <th style={styles.tableTh}>Branch</th>
                <th style={styles.tableTh}>CGPA</th>
                <th style={styles.tableTh}>Skills</th>
                <th style={styles.tableTh}>Status</th>
                <th style={styles.tableTh}>Uploaded</th>
                <th style={styles.tableTh}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedResumes.map(resume => (
                <tr key={resume.id}>
                  <td style={styles.tableTd}>
                    <input
                      type="checkbox"
                      checked={selectedResumes[resume.id] || false}
                      onChange={() => handleSelectResume(resume.id)}
                      style={{ cursor: 'pointer' }}
                      disabled={deleting}
                    />
                  </td>
                  <td style={styles.tableTd}>
                    <strong>{resume.full_name || 'Unknown'}</strong>
                    <div style={{ fontSize: '12px', color: '#6b7280' }}>
                      ID: {resume.user_id}
                    </div>
                  </td>
                  <td style={styles.tableTd}>
                    {resume.email || 'N/A'}
                  </td>
                  <td style={styles.tableTd}>
                    {resume.university || 'N/A'}
                    {resume.passing_year && (
                      <div style={{ fontSize: '12px', color: '#6b7280' }}>
                        Year: {resume.passing_year}
                      </div>
                    )}
                  </td>
                  <td style={styles.tableTd}>
                    {resume.branch || 'N/A'}
                  </td>
                  <td style={styles.tableTd}>
                    {resume.cgpa || 'N/A'}
                  </td>
                  <td style={styles.tableTd}>
                    <div style={{ maxWidth: '200px' }}>
                      {formatSkills(resume.skills, 3)}
                    </div>
                  </td>
                  <td style={styles.tableTd}>
                    <span style={{
                      ...styles.statusBadge,
                      backgroundColor: resume.is_verified ? "#10b981" : "#f59e0b"
                    }}>
                      {resume.is_verified ? 'Verified' : 'Pending'}
                    </span>
                  </td>
                  <td style={styles.tableTd}>
                    {formatDate(resume.analyzed_at)}
                  </td>
                  <td style={styles.tableTd}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <button
                        type="button"
                        style={{ ...styles.smallButton, backgroundColor: '#3b82f6', color: 'white' }}
                        onClick={(e) => handleViewResume(resume, e)}
                        disabled={deleting}
                      >
                        View
                      </button>
                      {!resume.is_verified && (
                        <button
                          type="button"
                          style={{ ...styles.smallButton, backgroundColor: '#10b981', color: 'white' }}
                          onClick={(e) => handleVerify(resume.id, resume.full_name, e)}
                          disabled={deleting}
                        >
                          Verify
                        </button>
                      )}
                      <button
                        type="button"
                        style={{
                          ...styles.smallButton,
                          backgroundColor: '#ef4444',
                          color: 'white',
                          opacity: deleting ? 0.6 : 1
                        }}
                        onClick={(e) => handleDelete(resume.id, resume.full_name, e)}
                        disabled={deleting}
                        title="Delete this resume"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && selectedResume && (
        <div style={styles.modalOverlay} onClick={handleCloseModal}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2>Resume Details</h2>
              <button
                type="button"
                onClick={handleCloseModal}
                style={{
                  fontSize: '28px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#6b7280',
                  padding: '0',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                ×
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div>
                <h3 style={{ marginTop: 0 }}>Personal Information</h3>
                <p><strong>Name:</strong> {selectedResume.full_name || 'N/A'}</p>
                <p><strong>Email:</strong> {selectedResume.email || 'N/A'}</p>
                <p><strong>Phone:</strong> {selectedResume.phone || 'N/A'}</p>
                <p><strong>University:</strong> {selectedResume.university || 'N/A'}</p>
                <p><strong>Branch:</strong> {selectedResume.branch || 'N/A'}</p>
                <p><strong>Passing Year:</strong> {selectedResume.passing_year || 'N/A'}</p>
                <p><strong>CGPA:</strong> {selectedResume.cgpa || 'N/A'}</p>
                <p><strong>Total Experience:</strong> {selectedResume.total_experience || 0} years</p>
              </div>

              <div>
                <h3 style={{ marginTop: 0 }}>Skills</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                  {getSkillsArray(selectedResume.skills).map((skill, index) => (
                    <span key={index} style={{
                      backgroundColor: '#e0f2fe',
                      color: '#0369a1',
                      padding: '4px 8px',
                      borderRadius: '12px',
                      fontSize: '12px'
                    }}>
                      {skill}
                    </span>
                  ))}
                  {getSkillsArray(selectedResume.skills).length === 0 && (
                    <span style={{ color: '#6b7280', fontStyle: 'italic' }}>No skills listed</span>
                  )}
                </div>
              </div>
            </div>

            <div style={{ marginTop: '20px' }}>
              <p><strong>Uploaded:</strong> {formatDate(selectedResume.analyzed_at)}</p>
              <p><strong>Status:</strong> {selectedResume.is_verified ? 'Verified' : 'Pending Verification'}</p>
              <p><strong>ATS Score:</strong> {selectedResume.ats_score || 'N/A'}</p>
              <p><strong>Completeness Score:</strong> {selectedResume.completeness_score || 'N/A'}</p>
            </div>

            <div style={{ marginTop: '24px', display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                style={{ ...styles.primaryButton, backgroundColor: '#ef4444' }}
                onClick={() => {
                  if (window.confirm(`Are you sure you want to delete "${selectedResume.full_name || 'this resume'}"?`)) {
                    handleDelete(selectedResume.id, selectedResume.full_name);
                    handleCloseModal();
                  }
                }}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Delete Resume"}
              </button>
              <button
                type="button"
                style={styles.secondaryButton}
                onClick={handleCloseModal}
              >
                Close
              </button>
              {!selectedResume.is_verified && (
                <button
                  type="button"
                  style={styles.primaryButton}
                  onClick={() => {
                    onVerifyResume(selectedResume.id, selectedResume.full_name);
                    handleCloseModal();
                  }}
                >
                  Verify Resume
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Companies Tab Component
const CompaniesTab = ({ companies, onUpdateCompany, onDeleteCompany }) => {
  const [editingCompany, setEditingCompany] = useState(null);
  const [editFormData, setEditFormData] = useState({});

  const handleEditClick = (company) => {
    setEditingCompany(company.id);
    setEditFormData({
      name: company.name || '',
      industry: company.industry || '',
      website: company.website || '',
      contact_person: company.contact_person || '',
      contact_email: company.contact_email || '',
      contact_phone: company.contact_phone || '',
      description: company.description || '',
      status: company.status || 'active'
    });
  };

  const handleEditChange = (e) => {
    setEditFormData({
      ...editFormData,
      [e.target.name]: e.target.value
    });
  };

  const handleSaveEdit = async (companyId) => {
    const success = await onUpdateCompany(companyId, editFormData);
    if (success) {
      setEditingCompany(null);
      setEditFormData({});
    }
  };

  const handleCancelEdit = () => {
    setEditingCompany(null);
    setEditFormData({});
  };

  return (
    <div>
      <h2>Companies ({companies.length})</h2>
      {companies.length === 0 ? (
        <div style={{ backgroundColor: 'white', padding: '32px', borderRadius: '12px', textAlign: 'center' }}>
          <p style={{ fontSize: '18px', color: '#6b7280' }}>No companies found.</p>
          <p>Click the "Add Company" button to add your first company.</p>
        </div>
      ) : (
        <div style={styles.tableContainer}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.tableTh}>Name</th>
                <th style={styles.tableTh}>Industry</th>
                <th style={styles.tableTh}>Contact</th>
                <th style={styles.tableTh}>Website</th>
                <th style={styles.tableTh}>Status</th>
                <th style={styles.tableTh}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {companies.map(company => (
                <tr key={company.id}>
                  {editingCompany === company.id ? (
                    <>
                      <td style={styles.tableTd}>
                        <input
                          type="text"
                          name="name"
                          value={editFormData.name}
                          onChange={handleEditChange}
                          style={styles.editInput}
                          placeholder="Company Name"
                        />
                      </td>
                      <td style={styles.tableTd}>
                        <input
                          type="text"
                          name="industry"
                          value={editFormData.industry}
                          onChange={handleEditChange}
                          style={styles.editInput}
                          placeholder="Industry"
                        />
                      </td>
                      <td style={styles.tableTd}>
                        <input
                          type="email"
                          name="contact_email"
                          value={editFormData.contact_email}
                          onChange={handleEditChange}
                          style={styles.editInput}
                          placeholder="Email"
                        />
                        <input
                          type="text"
                          name="contact_phone"
                          value={editFormData.contact_phone}
                          onChange={handleEditChange}
                          style={{ ...styles.editInput, marginTop: '4px' }}
                          placeholder="Phone"
                        />
                      </td>
                      <td style={styles.tableTd}>
                        <input
                          type="url"
                          name="website"
                          value={editFormData.website}
                          onChange={handleEditChange}
                          style={styles.editInput}
                          placeholder="Website"
                        />
                      </td>
                      <td style={styles.tableTd}>
                        <select
                          name="status"
                          value={editFormData.status}
                          onChange={handleEditChange}
                          style={styles.editSelect}
                        >
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                        </select>
                      </td>
                      <td style={styles.tableTd}>
                        <button
                          type="button"
                          style={{ ...styles.smallButton, backgroundColor: '#10b981', color: 'white' }}
                          onClick={() => handleSaveEdit(company.id)}
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          style={{ ...styles.smallButton, backgroundColor: '#6b7280', color: 'white' }}
                          onClick={handleCancelEdit}
                        >
                          Cancel
                        </button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td style={styles.tableTd}>
                        <strong>{company.name}</strong>
                        {company.description && (
                          <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                            {company.description.substring(0, 60)}...
                          </div>
                        )}
                      </td>
                      <td style={styles.tableTd}>{company.industry || 'N/A'}</td>
                      <td style={styles.tableTd}>
                        {company.contact_email && <div>📧 {company.contact_email}</div>}
                        {company.contact_phone && <div>📞 {company.contact_phone}</div>}
                        {company.contact_person && <div>👤 {company.contact_person}</div>}
                      </td>
                      <td style={styles.tableTd}>
                        {company.website ? (
                          <a href={company.website} target="_blank" rel="noopener noreferrer" style={{ color: '#0077b5' }}>
                            {company.website.substring(0, 30)}...
                          </a>
                        ) : 'N/A'}
                      </td>
                      <td style={styles.tableTd}>
                        <span style={{
                          ...styles.statusBadge,
                          backgroundColor: company.status === "active" ? "#10b981" :
                            company.status === "inactive" ? "#ef4444" : "#6b7280"
                        }}>
                          {company.status || 'active'}
                        </span>
                      </td>
                      <td style={styles.tableTd}>
                        <button
                          type="button"
                          style={{ ...styles.smallButton, backgroundColor: '#3b82f6', color: 'white' }}
                          onClick={() => handleEditClick(company)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          style={{ ...styles.smallButton, backgroundColor: '#ef4444', color: 'white' }}
                          onClick={() => onDeleteCompany(company.id, company.name)}
                        >
                          Delete
                        </button>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// Jobs Tab Component - UPDATED WITH DELETE BUTTONS
const JobsTab = ({ jobs, companies, onCreateTestJob, onAddJob, onDeleteJob, onRefresh, formatDateForBackend, setActiveTab }) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newJob, setNewJob] = useState({
    job_title: '',
    company_id: '',
    company_name: '',
    job_type: 'Full-time',
    location: 'Remote',
    description: '',
    requirements: '',
    salary_range: '',
    application_deadline: '',
    status: 'active'
  });

  // Use only real jobs data
  const displayJobs = Array.isArray(jobs) ? jobs : [];

  // Debug function to test API
  const testJobAPI = async () => {
    if (companies.length === 0) {
      alert("Add a company first!");
      return;
    }

    // Test with proper date format
    const testDeadline = formatDateForBackend();

    const testPayload = {
      job_title: "Test API Job",
      company_id: companies[0].id,
      job_type: "Internship",
      location: "Remote",
      description: "Test description for API debugging",
      required_skills: ["Testing", "Debugging"],
      application_deadline: testDeadline,
      salary_range: "$50,000 - $60,000",
      status: "active"
    };

    console.log("=== API TEST ===");
    console.log("Testing API with payload:", testPayload);
    console.log("Date string:", testDeadline);

    try {
      const response = await api.post("/placement/job-descriptions/", testPayload);
      console.log("✅ API test SUCCESS:", response.data);
      alert("✅ API test successful! Job created.");
      onRefresh();
    } catch (err) {
      console.error("❌ API test FAILED:", err);
      console.error("Error response:", err.response?.data);

      let errorMessage = "Unknown error";
      if (err.response?.data?.detail) {
        errorMessage = err.response.data.detail;
      } else if (typeof err.response?.data === 'string') {
        errorMessage = err.response.data;
      } else if (err.response?.data) {
        errorMessage = JSON.stringify(err.response.data);
      } else if (err.message) {
        errorMessage = err.message;
      }

      alert(`❌ API test failed:\n\n${errorMessage}`);
    }
  };

  const handleAddJobSubmit = async () => {
    if (!newJob.job_title.trim()) {
      alert("Please enter a job title");
      return;
    }

    if (!newJob.company_id) {
      alert("Please select a company");
      return;
    }

    // Use the shared date formatting function
    const formattedDeadline = formatDateForBackend(newJob.application_deadline);
    console.log("Formatted deadline for submission:", formattedDeadline);

    const jobData = {
      job_title: newJob.job_title,
      company_id: parseInt(newJob.company_id),
      job_type: newJob.job_type,
      location: newJob.location,
      description: newJob.description,
      requirements: newJob.requirements,
      application_deadline: formattedDeadline,
      salary_range: newJob.salary_range,
      status: 'active'
    };

    console.log("Job data to send:", jobData);

    const success = await onAddJob(jobData);
    if (success) {
      setShowAddForm(false);
      setNewJob({
        job_title: '',
        company_id: '',
        company_name: '',
        job_type: 'Full-time',
        location: 'Remote',
        description: '',
        requirements: '',
        salary_range: '',
        application_deadline: '',
        status: 'active'
      });
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'No deadline';
    try {
      return new Date(dateString).toLocaleDateString();
    } catch {
      return dateString;
    }
  };

  const handleViewShortlists = (jobId) => {
    // Save job ID to localStorage for ShortlistsTab to read
    localStorage.setItem('selectedJobForShortlists', jobId.toString());
    // Switch to shortlists tab
    setActiveTab("shortlists");
  };

  const handleEditJob = (jobId) => {
    // TODO: Implement edit job functionality
    alert("Edit job functionality coming soon!");
  };

  const handleDeleteJobClick = (jobId, jobTitle) => {
    onDeleteJob(jobId, jobTitle);
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h2>Job Descriptions ({displayJobs.length})</h2>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <button
            type="button"
            style={{ ...styles.smallButton, backgroundColor: '#6b7280', color: 'white' }}
            onClick={testJobAPI}
            title="Test API connection"
          >
            🔧 Test API
          </button>
          <button
            type="button"
            style={styles.secondaryButton}
            onClick={onRefresh}
          >
            🔄 Refresh
          </button>
          {companies.length > 0 ? (
            <button
              type="button"
              style={styles.primaryButton}
              onClick={() => setShowAddForm(true)}
            >
              ➕ Add Job
            </button>
          ) : (
            <button
              type="button"
              style={styles.primaryButton}
              onClick={() => alert("Please add a company first! Go to 'Add Company' tab.")}
              title="Add a company first"
            >
              ➕ Add Job
            </button>
          )}
          {displayJobs.length === 0 && companies.length > 0 && (
            <button
              type="button"
              style={{ ...styles.primaryButton, backgroundColor: '#f59e0b' }}
              onClick={onCreateTestJob}
            >
              🧪 Create Test Job
            </button>
          )}
        </div>
      </div>

      {/* Add Job Form */}
      {showAddForm && (
        <div style={{ backgroundColor: 'white', padding: '24px', borderRadius: '12px', marginBottom: '24px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
          <h3 style={{ marginTop: 0, marginBottom: '20px' }}>Add New Job Description</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={styles.formLabel}>Job Title *</label>
              <input
                placeholder="e.g., Software Engineer"
                value={newJob.job_title}
                onChange={(e) => setNewJob({ ...newJob, job_title: e.target.value })}
                style={styles.input}
                required
              />
            </div>
            <div>
              <label style={styles.formLabel}>Company *</label>
              <select
                value={newJob.company_id}
                onChange={(e) => {
                  const companyId = e.target.value;
                  const company = companies.find(c => c.id == companyId);
                  setNewJob({
                    ...newJob,
                    company_id: companyId,
                    company_name: company ? company.name : ''
                  });
                }}
                style={styles.input}
                required
              >
                <option value="">Select a company</option>
                {companies.map(company => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={styles.formLabel}>Job Type</label>
              <select
                value={newJob.job_type}
                onChange={(e) => setNewJob({ ...newJob, job_type: e.target.value })}
                style={styles.input}
              >
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Internship">Internship</option>
                <option value="Contract">Contract</option>
              </select>
            </div>
            <div>
              <label style={styles.formLabel}>Location</label>
              <input
                placeholder="e.g., Remote, New York, etc."
                value={newJob.location}
                onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
                style={styles.input}
              />
            </div>
            <div>
              <label style={styles.formLabel}>Salary Range</label>
              <input
                placeholder="e.g., $60,000 - $80,000"
                value={newJob.salary_range}
                onChange={(e) => setNewJob({ ...newJob, salary_range: e.target.value })}
                style={styles.input}
              />
            </div>
            <div>
              <label style={styles.formLabel}>Application Deadline</label>
              <input
                type="date"
                value={newJob.application_deadline}
                onChange={(e) => setNewJob({ ...newJob, application_deadline: e.target.value })}
                style={styles.input}
              />
              <small style={{ color: '#6b7280', fontSize: '12px' }}>
                Leave empty for 30 days from now
              </small>
            </div>
            <div style={{ gridColumn: '1 / span 2' }}>
              <label style={styles.formLabel}>Job Description</label>
              <textarea
                placeholder="Describe the job responsibilities, requirements, etc."
                rows={3}
                value={newJob.description}
                onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
                style={{ ...styles.input, width: '100%' }}
              />
            </div>
            <div style={{ gridColumn: '1 / span 2' }}>
              <label style={styles.formLabel}>Requirements (one per line)</label>
              <textarea
                placeholder="Enter requirements, one per line"
                rows={2}
                value={newJob.requirements}
                onChange={(e) => setNewJob({ ...newJob, requirements: e.target.value })}
                style={{ ...styles.input, width: '100%' }}
              />
            </div>
          </div>
          <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
            <button type="button" style={styles.primaryButton} onClick={handleAddJobSubmit}>
              Save Job
            </button>
            <button type="button" style={styles.secondaryButton} onClick={() => setShowAddForm(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Info message if no jobs */}
      {displayJobs.length === 0 && !showAddForm && (
        <div style={{ backgroundColor: 'white', padding: '32px', borderRadius: '12px', textAlign: 'center', marginBottom: '24px' }}>
          <p style={{ fontSize: '18px', color: '#6b7280' }}>No job descriptions found.</p>
          <p style={{ marginBottom: '20px' }}>Create job descriptions for your companies.</p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            {companies.length > 0 ? (
              <>
                <button
                  type="button"
                  style={styles.primaryButton}
                  onClick={() => setShowAddForm(true)}
                >
                  ➕ Create Your First Job
                </button>
                <button
                  type="button"
                  style={{ ...styles.secondaryButton, backgroundColor: '#f59e0b', color: 'white' }}
                  onClick={onCreateTestJob}
                >
                  🧪 Create Test Job
                </button>
              </>
            ) : (
              <div style={{ width: '100%' }}>
                <p style={{ marginBottom: '12px' }}>You need to add a company first!</p>
                <button
                  type="button"
                  style={styles.primaryButton}
                  onClick={() => setActiveTab("add-company")}
                >
                  ➕ Add Company First
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Jobs Grid with Delete Buttons */}
      {displayJobs.length > 0 && (
        <div style={styles.jobsGrid}>
          {displayJobs.map(job => (
            <div key={job.id} style={styles.jobCard}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                <h3 style={{ marginTop: 0, color: '#1e293b', flex: 1 }}>{job.job_title || 'Untitled Job'}</h3>
                <button
                  type="button"
                  style={{
                    ...styles.smallButton,
                    backgroundColor: '#ef4444',
                    color: 'white',
                    padding: '4px 8px',
                    fontSize: '12px',
                    borderRadius: '4px'
                  }}
                  onClick={() => handleDeleteJobClick(job.id, job.job_title)}
                  title="Delete this job"
                >
                  🗑️
                </button>
              </div>

              <p><strong>Company:</strong> {job.company_name || job.company?.name || 'Unknown Company'}</p>
              <p><strong>Type:</strong> {job.job_type || 'Full-time'}</p>
              <p><strong>Location:</strong> {job.location || 'Remote'}</p>
              <p><strong>Deadline:</strong> {formatDate(job.application_deadline)}</p>
              <p><strong>Salary:</strong> {job.salary_range || 'Not specified'}</p>
              <p><strong>Status:</strong>
                <span style={{
                  ...styles.statusBadge,
                  backgroundColor: job.status === 'active' ? '#10b981' :
                    job.status === 'closed' ? '#ef4444' : '#6b7280',
                  marginLeft: '8px'
                }}>
                  {job.status || 'Active'}
                </span>
              </p>
              {job.description && (
                <div style={{ marginTop: '12px', maxHeight: '80px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  <p style={{ fontSize: '14px', color: '#6b7280' }}>
                    {job.description.substring(0, 100)}...
                  </p>
                </div>
              )}
              <div style={{ marginTop: '16px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  style={styles.primaryButton}
                  onClick={() => handleViewShortlists(job.id)}
                >
                  View Shortlists
                </button>
                <button
                  type="button"
                  style={{ ...styles.secondaryButton, backgroundColor: '#3b82f6', color: 'white' }}
                  onClick={() => handleEditJob(job.id)}
                >
                  Edit Job
                </button>
                <button
                  type="button"
                  style={{ ...styles.secondaryButton, backgroundColor: '#ef4444', color: 'white' }}
                  onClick={() => handleDeleteJobClick(job.id, job.job_title)}
                >
                  Delete Job
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// Shortlists Tab Component - UPDATED
const ShortlistsTab = ({ jobs, onRefresh, api }) => {
  const [shortlists, setShortlists] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [loading, setLoading] = useState(false);
  const [matching, setMatching] = useState(false);
  const [error, setError] = useState("");
  const [matchResults, setMatchResults] = useState(null);
  const [filterStatus, setFilterStatus] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // Check for saved job ID from Jobs tab
  useEffect(() => {
    const savedJobId = localStorage.getItem('selectedJobForShortlists');
    if (savedJobId) {
      setSelectedJob(parseInt(savedJobId));
      localStorage.removeItem('selectedJobForShortlists'); // Clear after reading
    }
    fetchAllShortlists();
  }, []);

  const fetchAllShortlists = async () => {
    try {
      setLoading(true);
      setError("");

      const allShortlists = [];

      // First, get all jobs if not passed (though usually passed prop)
      // Using props.jobs is better but let's be safe
      const jobsList = jobs.length > 0 ? jobs : (await api.get("/placement/job-descriptions/")).data;

      // Fetch shortlists for each job
      for (const job of jobsList) {
        try {
          const response = await api.get(`/placement/shortlists/${job.id}`);
          const jobShortlists = Array.isArray(response.data) ? response.data : [];

          // Add job info to each shortlist
          const enrichedShortlists = jobShortlists.map(shortlist => ({
            ...shortlist,
            job_title: job.job_title,
            company_name: job.company_name,
            job_id: job.id
          }));

          allShortlists.push(...enrichedShortlists);
        } catch (err) {
          // Job might not have shortlists yet
          // console.log(`No shortlists for job ${job.id}:`, err.message);
        }
      }

      setShortlists(allShortlists);
    } catch (error) {
      console.error("Error fetching shortlists:", error);
      setError("Failed to load shortlists");
    } finally {
      setLoading(false);
    }
  };

  const fetchJobShortlists = async (jobId) => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get(`/placement/shortlists/${jobId}`);
      const job = jobs.find(j => j.id === jobId);

      // Add job info to shortlists
      const enrichedShortlists = (response.data || []).map(shortlist => ({
        ...shortlist,
        job_title: job?.job_title,
        company_name: job?.company_name,
        job_id: jobId
      }));

      setShortlists(enrichedShortlists);
    } catch (error) {
      console.error("Error fetching job shortlists:", error);
      setError("Failed to load shortlists for this job");
    } finally {
      setLoading(false);
    }
  };

  const handleMatchResumes = async (jobId) => {
    try {
      setMatching(true);
      setError("");

      const response = await api.post(`/placement/match-resumes/${jobId}`);
      setMatchResults(response.data);

      // Refresh shortlists after matching
      setTimeout(() => {
        if (selectedJob === jobId) {
          fetchJobShortlists(jobId);
        } else {
          fetchAllShortlists();
        }
        onRefresh(); // Update main dashboard counts
      }, 1000);

    } catch (error) {
      console.error("Error matching resumes:", error);
      setError("Failed to match resumes: " + (error.response?.data?.detail || error.message));
    } finally {
      setMatching(false);
    }
  };

  const handleApproveShortlist = async (shortlistId, notes = "") => {
    try {
      setLoading(true);

      await api.post(`/placement/shortlists/${shortlistId}/approve`, { notes });

      alert("Shortlist approved successfully!");

      // Refresh data
      if (selectedJob) {
        fetchJobShortlists(selectedJob);
      } else {
        fetchAllShortlists();
      }
      onRefresh(); // Update main dashboard counts
    } catch (error) {
      console.error("Error approving shortlist:", error);
      alert("Failed to approve shortlist: " + (error.response?.data?.detail || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleForwardToRecruiter = async (shortlistId) => {
    const companyName = prompt("Enter the Company Name you are forwarding to:");
    if (!companyName) return; // Cancelled

    if (!window.confirm(`Are you sure you want to forward this resume to "${companyName}"? This will move the candidate to the 'Forwarded' tab.`)) {
      return;
    }

    try {
      setLoading(true);

      await api.post(`/placement/shortlists/${shortlistId}/forward`, { company_name: companyName });

      alert("Resume forwarded to recruiter successfully! Candidate moved to Forwarded tab.");

      // Refresh data
      if (selectedJob) {
        fetchJobShortlists(selectedJob);
      } else {
        fetchAllShortlists();
      }
      onRefresh(); // Update overview and other tabs
    } catch (error) {
      console.error("Error forwarding to recruiter:", error);
      alert("Failed to forward to recruiter: " + (error.response?.data?.detail || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleSelectJob = (jobId) => {
    setSelectedJob(jobId);
    if (jobId) {
      fetchJobShortlists(jobId);
    } else {
      fetchAllShortlists();
    }
  };

  // FILTERING LOGIC - EXCLUDE FORWARDED/PLACED
  const filteredShortlists = shortlists.filter(shortlist => {
    // CRITICAL: Exclude forwarded, placed, hired statuses
    if (['forwarded', 'placed', 'hired'].includes(shortlist.status)) return false;
    if (shortlist.forwarded_to_recruiter) return false;

    // Filter by search term
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchesSearch =
        (shortlist.student_name && shortlist.student_name.toLowerCase().includes(term)) ||
        (shortlist.job_title && shortlist.job_title.toLowerCase().includes(term)) ||
        (shortlist.company_name && shortlist.company_name.toLowerCase().includes(term)) ||
        (shortlist.status && shortlist.status.toLowerCase().includes(term));

      if (!matchesSearch) return false;
    }

    // Filter by status dropdown
    if (filterStatus && shortlist.status !== filterStatus) {
      return false;
    }

    return true;
  });

  const getStatusBadgeColor = (status) => {
    switch (status) {
      case "approved": return "#10b981";
      case "pending": return "#f59e0b";
      case "rejected": return "#ef4444";
      default: return "#6b7280";
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    try {
      return new Date(dateString).toLocaleDateString() + " " +
        new Date(dateString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return dateString;
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h2>Shortlisted Candidates (Pending/Approved)</h2>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            type="button"
            style={styles.secondaryButton}
            onClick={fetchAllShortlists}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "🔄 Refresh All"}
          </button>
        </div>
      </div>

      {/* Match Results Notification */}
      {matchResults && (
        <div style={{
          backgroundColor: "#d1fae5",
          border: "1px solid #10b981",
          padding: "16px",
          borderRadius: "8px",
          marginBottom: "24px",
          color: "#065f46"
        }}>
          <h3 style={{ marginTop: 0, color: "#065f46" }}>✅ Matching Complete!</h3>
          <p><strong>Job ID:</strong> {matchResults.job_id}</p>
          <p><strong>Total Resumes Processed:</strong> {matchResults.total_resumes}</p>
          <p>
            <strong>Candidates Matched:</strong> {matchResults.newly_created !== undefined
              ? `${matchResults.total_shortlists || matchResults.matched} (${matchResults.newly_created} new, ${matchResults.already_shortlisted} existing)`
              : matchResults.matched}
          </p>
          <button
            type="button"
            style={{ ...styles.smallButton, backgroundColor: "#10b981", color: "white", marginTop: "8px" }}
            onClick={() => setMatchResults(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div style={styles.errorAlert}>
          <p>{error}</p>
          <button type="button" onClick={() => setError("")} style={styles.smallButton}>Dismiss</button>
        </div>
      )}

      {/* Job Selection and Filters */}
      <div style={{
        backgroundColor: "white",
        padding: "24px",
        borderRadius: "12px",
        marginBottom: "24px",
        boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
      }}>
        <h3 style={{ marginTop: 0, marginBottom: "16px" }}>Job Selection & Filters</h3>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
          <div>
            <label style={styles.formLabel}>Select Job</label>
            <select
              value={selectedJob || ""}
              onChange={(e) => handleSelectJob(e.target.value ? parseInt(e.target.value) : null)}
              style={styles.input}
              disabled={loading}
            >
              <option value="">All Jobs</option>
              {jobs.map(job => (
                <option key={job.id} value={job.id}>
                  {job.job_title} - {job.company_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={styles.formLabel}>Filter by Status</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              style={styles.input}
              disabled={loading}
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <label style={styles.formLabel}>Search Candidates</label>
            <input
              type="text"
              placeholder="Search by student name, job title, company..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={styles.input}
              disabled={loading}
            />
          </div>

          {selectedJob && (
            <button
              type="button"
              style={{ ...styles.primaryButton, backgroundColor: "#8b5cf6" }}
              onClick={() => handleMatchResumes(selectedJob)}
              disabled={matching || loading}
            >
              {matching ? "🤖 Matching..." : "🤖 Run AI Matching"}
            </button>
          )}
        </div>

        {selectedJob && (
          <div style={{ marginTop: "16px", padding: "12px", backgroundColor: "#f0f7ff", borderRadius: "6px" }}>
            <p style={{ margin: 0 }}>
              <strong>Selected Job:</strong> {jobs.find(j => j.id === selectedJob)?.job_title} -
              {jobs.find(j => j.id === selectedJob)?.company_name}
            </p>
          </div>
        )}
      </div>

      {/* Shortlists Table */}
      {loading && !shortlists.length ? (
        <div style={{ textAlign: 'center', padding: '48px' }}>
          <div style={styles.loadingSpinner}></div>
          <p>Loading shortlists...</p>
        </div>
      ) : filteredShortlists.length === 0 ? (
        <div style={{ backgroundColor: 'white', padding: '48px', borderRadius: '12px', textAlign: 'center' }}>
          <h3 style={{ color: '#6b7280' }}>No shortlists found</h3>
          <p style={{ marginBottom: '24px' }}>
            {selectedJob
              ? "No candidates have been shortlisted for this job yet. Try running AI matching to find suitable candidates."
              : "No shortlists found. Select a job or run AI matching to generate shortlists."}
          </p>
          {selectedJob && (
            <button
              type="button"
              style={styles.primaryButton}
              onClick={() => handleMatchResumes(selectedJob)}
              disabled={matching}
            >
              {matching ? "Matching..." : "🤖 Run AI Matching"}
            </button>
          )}
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3>
              {selectedJob
                ? `Shortlists for Selected Job (${filteredShortlists.length})`
                : `All Shortlists (${filteredShortlists.length})`
              }
            </h3>
            <div style={{ fontSize: '14px', color: '#6b7280' }}>
              Showing {filteredShortlists.length} of {shortlists.length} candidates
            </div>
          </div>

          <div style={styles.tableContainer}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.tableTh}>Candidate</th>
                  {!selectedJob && <th style={styles.tableTh}>Job</th>}
                  <th style={styles.tableTh}>Match Score</th>
                  <th style={styles.tableTh}>Status</th>
                  <th style={styles.tableTh}>Skills Match</th>
                  <th style={styles.tableTh}>Date</th>
                  <th style={styles.tableTh}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredShortlists.map(shortlist => (
                  <tr key={shortlist.id}>
                    <td style={styles.tableTd}>
                      <div style={{ fontWeight: '600' }}>{shortlist.student_name || "Unknown Student"}</div>
                      <div style={{ fontSize: '12px', color: '#6b7280' }}>
                        Resume ID: {shortlist.resume_id}
                      </div>
                    </td>

                    {!selectedJob && (
                      <td style={styles.tableTd}>
                        <div style={{ fontWeight: '500' }}>{shortlist.job_title}</div>
                        <div style={{ fontSize: '12px', color: '#6b7280' }}>
                          {shortlist.company_name}
                        </div>
                      </td>
                    )}

                    <td style={styles.tableTd}>
                      <div style={{
                        width: '60px',
                        height: '60px',
                        borderRadius: '50%',
                        backgroundColor: shortlist.overall_score >= 80 ? '#10b981' :
                          shortlist.overall_score >= 60 ? '#f59e0b' : '#ef4444',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontWeight: 'bold',
                        fontSize: '16px',
                        margin: '0 auto'
                      }}>
                        {Math.round(shortlist.overall_score || 0)}%
                      </div>
                    </td>

                    <td style={styles.tableTd}>
                      <span style={{
                        ...styles.statusBadge,
                        backgroundColor: getStatusBadgeColor(shortlist.status || 'pending')
                      }}>
                        {shortlist.status || 'pending'}
                      </span>
                    </td>

                    <td style={styles.tableTd}>
                      <div style={{ fontSize: '14px' }}>
                        {Math.round(shortlist.skill_match_percentage || 0)}%
                      </div>
                      <div style={{ fontSize: '12px', color: '#6b7280' }}>
                        ATS: {shortlist.ats_score || 'N/A'}
                      </div>
                    </td>

                    <td style={styles.tableTd}>
                      {formatDate(shortlist.created_at)}
                    </td>

                    <td style={styles.tableTd}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {shortlist.status === 'pending' && (
                          <button
                            type="button"
                            style={{ ...styles.smallButton, backgroundColor: '#10b981', color: 'white' }}
                            onClick={() => {
                              const notes = prompt("Add optional notes for approval:");
                              if (notes !== null) {
                                handleApproveShortlist(shortlist.id, notes);
                              }
                            }}
                          >
                            Approve
                          </button>
                        )}

                        {shortlist.status === 'approved' && !shortlist.forwarded_to_recruiter && (
                          <button
                            type="button"
                            style={{ ...styles.smallButton, backgroundColor: '#3b82f6', color: 'white' }}
                            onClick={() => handleForwardToRecruiter(shortlist.id)}
                          >
                            Forward to Recruiter
                          </button>
                        )}

                        <button
                          type="button"
                          style={{ ...styles.smallButton, backgroundColor: '#6b7280', color: 'white' }}
                          onClick={() => {
                            // Navigate to resume details
                            window.location.href = `/placement-dashboard?tab=resumes`;
                          }}
                        >
                          View Resume
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

// Forwarded Tab Component (NEW)
const ForwardedTab = ({ jobs, api, onRefresh }) => {
  const [forwardedList, setForwardedList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchForwardedCandidates();
  }, []);

  const fetchForwardedCandidates = async () => {
    try {
      setLoading(true);
      setError("");

      const allForwarded = [];
      const jobsList = jobs.length > 0 ? jobs : (await api.get("/placement/job-descriptions/")).data;

      for (const job of jobsList) {
        try {
          const response = await api.get(`/placement/shortlists/${job.id}?status=forwarded`);
          const list = Array.isArray(response.data) ? response.data : [];

          const enriched = list.map(item => ({
            ...item,
            job_title: job.job_title,
            company_name: job.company_name
          }));

          allForwarded.push(...enriched);
        } catch (err) {
          // ignore
        }
      }

      setForwardedList(allForwarded);
    } catch (err) {
      console.error("Error fetching forwarded list:", err);
      setError("Failed to load forwarded candidates");
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsPlaced = async (shortlistId, studentName) => {
    if (!window.confirm(`Confirm placement for ${studentName}? This will move the candidate to 'Placed Students' history.`)) {
      return;
    }

    try {
      await api.post(`/placement/shortlists/${shortlistId}/place`, {});
      alert("Candidate marked as Placed!");
      fetchForwardedCandidates();
      onRefresh();
    } catch (err) {
      alert("Failed to mark as placed: " + err.message);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    try {
      return new Date(dateString).toLocaleDateString() + " " +
        new Date(dateString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return dateString;
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h2>Forwarded to Recruiter ({forwardedList.length})</h2>
        <button
          type="button"
          style={styles.secondaryButton}
          onClick={fetchForwardedCandidates}
          disabled={loading}
        >
          🔄 Refresh
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '48px' }}>
          <div style={styles.loadingSpinner}></div>
          <p>Loading forwarded candidates...</p>
        </div>
      ) : forwardedList.length === 0 ? (
        <div style={{ backgroundColor: 'white', padding: '32px', borderRadius: '12px', textAlign: 'center' }}>
          <p>No candidates currently forwarded.</p>
        </div>
      ) : (
        <div style={styles.tableContainer}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.tableTh}>Candidate</th>
                <th style={styles.tableTh}>Forwarded To</th>
                <th style={styles.tableTh}>Job Role</th>
                <th style={styles.tableTh}>Forwarded Date</th>
                <th style={styles.tableTh}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {forwardedList.map(item => (
                <tr key={item.id}>
                  <td style={styles.tableTd}>
                    <strong>{item.student_name}</strong>
                    <div style={{ fontSize: '12px', color: '#666' }}>ID: {item.resume_id}</div>
                  </td>
                  <td style={styles.tableTd}>
                    <strong>{item.forwarded_company_name || "Unknown Company"}</strong>
                  </td>
                  <td style={styles.tableTd}>
                    {item.job_title}
                    <div style={{ fontSize: '12px', color: '#666' }}>{item.company_name}</div>
                  </td>
                  <td style={styles.tableTd}>
                    {formatDate(item.forwarded_at)}
                  </td>
                  <td style={styles.tableTd}>
                    <button
                      style={styles.successButton}
                      onClick={() => handleMarkAsPlaced(item.id, item.student_name)}
                    >
                      Mark as Placed
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// Analytics Tab Component - UPDATED
const AnalyticsTab = ({ analytics }) => {
  // If analytics is null or has error, show message
  if (!analytics || analytics.error) {
    return (
      <div>
        <h2>Placement Analytics Dashboard</h2>
        <div style={{ backgroundColor: 'white', padding: '32px', borderRadius: '12px', textAlign: 'center' }}>
          <p style={{ fontSize: '18px', color: '#6b7280' }}>No analytics data available yet.</p>
          <p>Analytics will appear after you add companies, jobs, and resumes.</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2>Placement Analytics Dashboard</h2>

      <div style={styles.dashboardGrid}>
        <div style={styles.statsCard}>
          <h3>Total Students</h3>
          <p style={styles.statNumber}>{analytics?.overview?.total_students || 0}</p>
          <small style={{ color: '#6b7280', fontSize: '12px' }}>
            Students with resumes
          </small>
        </div>
        <div style={styles.statsCard}>
          <h3>Placed Students</h3>
          <p style={styles.statNumber}>{analytics?.overview?.placed_students || 0}</p>
        </div>
        <div style={styles.statsCard}>
          <h3>Placement Rate</h3>
          <p style={styles.statNumber}>{analytics?.overview?.placement_rate || 0}%</p>
        </div>
        <div style={styles.statsCard}>
          <h3>Active Companies</h3>
          <p style={styles.statNumber}>{analytics?.overview?.total_companies || 0}</p>
        </div>
        <div style={styles.statsCard}>
          <h3>Active Jobs</h3>
          <p style={styles.statNumber}>{analytics?.overview?.active_jobs || 0}</p>
        </div>
        <div style={styles.statsCard}>
          <h3>Total Applications</h3>
          <p style={styles.statNumber}>{analytics?.overview?.total_applications || 0}</p>
        </div>
        <div style={styles.statsCard}>
          <h3>Total Shortlisted</h3>
          <p style={styles.statNumber}>{analytics?.overview?.total_shortlisted || 0}</p>
        </div>
      </div>

      {/* Additional analytics sections if available */}
      {analytics.skill_analysis && (
        <div style={{ marginTop: '32px' }}>
          <h3>Skill Analysis</h3>
          <div style={{ backgroundColor: 'white', padding: '24px', borderRadius: '12px' }}>
            <h4>Top Required Skills</h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
              {analytics.skill_analysis.top_required_skills?.slice(0, 10).map((skill, index) => (
                <span key={index} style={{
                  backgroundColor: '#e0f2fe',
                  color: '#0369a1',
                  padding: '6px 12px',
                  borderRadius: '16px',
                  fontSize: '14px'
                }}>
                  {skill.skill} ({skill.count})
                </span>
              ))}
            </div>

            <h4>Top Student Skills</h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {analytics.skill_analysis.top_student_skills?.slice(0, 10).map((skill, index) => (
                <span key={index} style={{
                  backgroundColor: '#d1fae5',
                  color: '#065f46',
                  padding: '6px 12px',
                  borderRadius: '16px',
                  fontSize: '14px'
                }}>
                  {skill.skill} ({skill.count})
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Bulk Upload Tab Component
const BulkUploadTab = ({ onUpload, uploadStatus }) => {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = (e) => {
    setFiles(Array.from(e.target.files));
  };

  const handleUpload = async () => {
    if (files.length === 0) {
      alert("Please select files first");
      return;
    }

    setUploading(true);
    try {
      await onUpload(files);
      setFiles([]);
      document.querySelector('input[type="file"]').value = '';
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={styles.uploadContainer}>
      <h2>Bulk Resume Upload</h2>

      {uploadStatus && (
        <div style={{
          backgroundColor: uploadStatus.status === 'completed' ? '#d1fae5' :
            uploadStatus.status === 'failed' ? '#fee2e2' : '#fef3c7',
          border: '1px solid',
          borderColor: uploadStatus.status === 'completed' ? '#10b981' :
            uploadStatus.status === 'failed' ? '#ef4444' : '#f59e0b',
          padding: '16px',
          borderRadius: '8px',
          marginBottom: '24px',
          color: uploadStatus.status === 'completed' ? '#065f46' :
            uploadStatus.status === 'failed' ? '#991b1b' : '#92400e'
        }}>
          <p style={{ fontWeight: 'bold', marginBottom: '8px' }}>{uploadStatus.message}</p>
          {uploadStatus.currentStatus && (
            <p>Status: {uploadStatus.currentStatus}</p>
          )}
          {uploadStatus.processed !== undefined && (
            <p>Progress: {uploadStatus.processed}/{uploadStatus.total} processed ({uploadStatus.failed} failed)</p>
          )}
        </div>
      )}

      <div style={styles.uploadBox}>
        <input
          type="file"
          multiple
          accept=".pdf,.doc,.docx"
          onChange={handleFileChange}
          style={styles.fileInput}
          disabled={uploading}
        />
        <p>Selected: {files.length} files</p>
        {files.length > 0 && (
          <ul style={{ textAlign: 'left', marginBottom: '16px', maxHeight: '200px', overflowY: 'auto' }}>
            {files.map((file, index) => (
              <li key={index} style={{ marginBottom: '4px', fontSize: '14px' }}>{file.name}</li>
            ))}
          </ul>
        )}
        <button
          type="button"
          style={styles.primaryButton}
          onClick={handleUpload}
          disabled={uploading || files.length === 0}
        >
          {uploading ? 'Uploading...' : 'Upload & Process'}
        </button>
        <p style={{ fontSize: '14px', color: '#6b7280', marginTop: '16px' }}>
          Supported formats: PDF, DOC, DOCX<br />
          Files will be automatically parsed and student profiles will be created.
        </p>
      </div>
    </div>
  );
};

// Add Company Tab Component
const AddCompanyTab = ({ onAddCompany }) => {
  const [formData, setFormData] = useState({
    name: '',
    industry: '',
    website: '',
    contact_person: '',
    contact_email: '',
    contact_phone: '',
    description: '',
    status: 'active'
  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onAddCompany(formData);
    setFormData({
      name: '',
      industry: '',
      website: '',
      contact_person: '',
      contact_email: '',
      contact_phone: '',
      description: '',
      status: 'active'
    });
  };

  return (
    <div>
      <h2>Add New Company</h2>
      <form style={styles.form} onSubmit={handleSubmit}>
        <input
          style={styles.input}
          placeholder="Company Name *"
          name="name"
          value={formData.name}
          onChange={handleChange}
          required
        />
        <input
          style={styles.input}
          placeholder="Industry (e.g., Technology, Finance)"
          name="industry"
          value={formData.industry}
          onChange={handleChange}
        />
        <input
          style={styles.input}
          placeholder="Website (https://...)"
          name="website"
          value={formData.website}
          onChange={handleChange}
          type="url"
        />
        <input
          style={styles.input}
          placeholder="Contact Person"
          name="contact_person"
          value={formData.contact_person}
          onChange={handleChange}
        />
        <input
          style={styles.input}
          placeholder="Contact Email *"
          name="contact_email"
          value={formData.contact_email}
          onChange={handleChange}
          type="email"
          required
        />
        <input
          style={styles.input}
          placeholder="Contact Phone"
          name="contact_phone"
          value={formData.contact_phone}
          onChange={handleChange}
          type="tel"
        />
        <textarea
          style={styles.textarea}
          placeholder="Company Description"
          rows={4}
          name="description"
          value={formData.description}
          onChange={handleChange}
        />
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          <label>
            Status:
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              style={{ marginLeft: '8px', padding: '8px', borderRadius: '4px' }}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        </div>
        <button type="submit" style={styles.primaryButton}>
          Add Company
        </button>
      </form>
    </div>
  );
};

// Styles
const styles = {
  container: {
    minHeight: "100vh",
    backgroundColor: "#f5f7fa",
    fontFamily: "'Segoe UI', system-ui, sans-serif"
  },
  header: {
    backgroundColor: "#1e293b",
    color: "white",
    padding: "24px 32px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "16px"
  },
  headerLeft: {
    display: "flex",
    flexDirection: "column",
    gap: "4px"
  },
  title: {
    fontSize: "28px",
    fontWeight: "700",
    margin: 0
  },
  userInfo: {
    display: "flex",
    gap: "8px",
    fontSize: "14px",
    color: "#cbd5e1"
  },
  userEmail: {
    fontWeight: "500"
  },
  userRole: {
    fontStyle: "italic"
  },
  headerActions: {
    display: "flex",
    gap: "12px",
    alignItems: "center"
  },
  logoutButton: {
    backgroundColor: "transparent",
    color: "white",
    border: "1px solid rgba(255, 255, 255, 0.3)",
    padding: "8px 16px",
    borderRadius: "6px",
    cursor: "pointer",
    fontWeight: "500",
    fontSize: "14px",
    transition: "all 0.2s",
    display: "flex",
    alignItems: "center",
    gap: "6px",
    marginRight: "8px"
  },
  logoutIcon: {
    fontSize: "16px"
  },
  primaryButton: {
    backgroundColor: "#0077b5",
    color: "white",
    border: "none",
    padding: "10px 20px",
    borderRadius: "6px",
    cursor: "pointer",
    fontWeight: "600",
    fontSize: "14px",
    transition: "background-color 0.2s",
    ":hover": {
      backgroundColor: "#005a8c"
    }
  },
  secondaryButton: {
    backgroundColor: "transparent",
    color: "#0077b5",
    border: "1px solid #0077b5",
    padding: "10px 20px",
    borderRadius: "6px",
    cursor: "pointer",
    fontSize: "14px",
    transition: "background-color 0.2s",
    ":hover": {
      backgroundColor: "#f0f7ff"
    }
  },
  tabs: {
    backgroundColor: "white",
    padding: "0 32px",
    borderBottom: "1px solid #e5e7eb",
    display: "flex",
    gap: "4px",
    overflowX: "auto"
  },
  tabButton: {
    padding: "12px 24px",
    backgroundColor: "transparent",
    border: "none",
    cursor: "pointer",
    fontSize: "14px",
    fontWeight: "600",
    color: "#6b7280",
    whiteSpace: "nowrap",
    transition: "all 0.2s"
  },
  activeTab: {
    color: "#0077b5",
    borderBottom: "2px solid #0077b5"
  },
  main: {
    padding: "32px",
    maxWidth: "1400px",
    margin: "0 auto"
  },
  dashboardGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
    gap: "24px",
    marginBottom: "32px"
  },
  statsCard: {
    backgroundColor: "white",
    padding: "24px",
    borderRadius: "12px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
    textAlign: "center"
  },
  statNumber: {
    fontSize: "32px",
    fontWeight: "700",
    margin: "8px 0 0 0",
    color: "#0077b5"
  },
  tableContainer: {
    backgroundColor: "white",
    borderRadius: "12px",
    overflow: "hidden",
    boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
    overflowX: "auto"
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "800px"
  },
  tableTh: {
    padding: "16px",
    textAlign: "left",
    borderBottom: "1px solid #e5e7eb",
    backgroundColor: "#f9fafb",
    fontWeight: "600"
  },
  tableTd: {
    padding: "16px",
    borderBottom: "1px solid #e5e7eb",
    verticalAlign: "top"
  },
  statusBadge: {
    padding: "4px 12px",
    borderRadius: "20px",
    fontSize: "12px",
    color: "white",
    fontWeight: "600",
    display: "inline-block"
  },
  smallButton: {
    padding: "6px 12px",
    margin: "0 4px",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: "600",
    transition: "opacity 0.2s",
    ":hover": {
      opacity: 0.9
    }
  },
  editInput: {
    width: "100%",
    padding: "6px",
    border: "1px solid #d1d5db",
    borderRadius: "4px",
    fontSize: "12px"
  },
  editSelect: {
    width: "100%",
    padding: "6px",
    border: "1px solid #d1d5db",
    borderRadius: "4px",
    fontSize: "12px"
  },
  jobsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
    gap: "24px"
  },
  jobCard: {
    backgroundColor: "white",
    padding: "24px",
    borderRadius: "12px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
    display: "flex",
    flexDirection: "column"
  },
  uploadContainer: {
    backgroundColor: "white",
    padding: "32px",
    borderRadius: "12px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
    maxWidth: "600px",
    margin: "0 auto"
  },
  uploadBox: {
    border: "2px dashed #d1d5db",
    borderRadius: "8px",
    padding: "48px",
    textAlign: "center"
  },
  fileInput: {
    marginBottom: "24px",
    padding: "8px",
    width: "100%"
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    maxWidth: "600px",
    backgroundColor: "white",
    padding: "32px",
    borderRadius: "12px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
  },
  formLabel: {
    display: 'block',
    marginBottom: '6px',
    fontWeight: '600',
    fontSize: '14px',
    color: '#374151'
  },
  input: {
    padding: "12px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    fontSize: "16px",
    width: '100%',
    boxSizing: 'border-box'
  },
  textarea: {
    padding: "12px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    fontSize: "16px",
    resize: "vertical",
    fontFamily: "inherit"
  },
  loadingOverlay: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(255,255,255,0.8)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000
  },
  loadingSpinner: {
    width: "40px",
    height: "40px",
    border: "4px solid #f3f4f6",
    borderTop: "4px solid #0077b5",
    borderRadius: "50%",
    animation: "spin 1s linear infinite",
    marginBottom: "16px"
  },
  errorAlert: {
    backgroundColor: "#fee2e2",
    border: "1px solid #fca5a5",
    color: "#dc2626",
    padding: "16px",
    borderRadius: "8px",
    marginBottom: "24px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center"
  },
  uploadStatus: {
    padding: "16px",
    borderRadius: "8px",
    marginBottom: "24px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center"
  },
  modalOverlay: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1001,
    padding: "20px"
  },
  modalContent: {
    backgroundColor: "white",
    padding: "32px",
    borderRadius: "12px",
    boxShadow: "0 10px 25px rgba(0, 0, 0, 0.2)",
    maxWidth: "800px",
    width: "100%",
    maxHeight: "80vh",
    overflowY: "auto"
  }
};

// Add CSS animation
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement('style');
  styleSheet.textContent = `
    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
  `;
  document.head.appendChild(styleSheet);
}