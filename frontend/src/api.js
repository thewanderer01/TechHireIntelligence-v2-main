import axios from "axios";

const API_BASE_URL = "http://127.0.0.1:8000/api/v1";

/* ================= AXIOS INSTANCE ================= */

export const api = axios.create({
  baseURL: API_BASE_URL,
});

/* ================= AUTH STATE ================= */

// In-memory auth (fast access)
let authState = {
  token: null,
  userId: null,
  role: null,
};

/* ================= RESTORE AUTH ON REFRESH ================= */

const storedToken = localStorage.getItem("token");
const storedUserId = localStorage.getItem("userId");
const storedRole = localStorage.getItem("role");

if (storedToken) {
  authState = {
    token: storedToken,
    userId: storedUserId,
    role: storedRole,
  };

  api.defaults.headers.common[
    "Authorization"
  ] = `Bearer ${storedToken}`;
}

/* ================= INTERCEPTORS ================= */

// Attach token to EVERY request (even after refresh)
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Global 401 handler
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      console.warn("Unauthorized – clearing auth");
      localStorage.clear();
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

/* ================= AUTH HELPERS ================= */

export function setAuth({ token, userId, role }) {
  authState = { token, userId, role };

  if (token) {
    localStorage.setItem("token", token);
    localStorage.setItem("userId", userId);
    localStorage.setItem("role", role);

    api.defaults.headers.common[
      "Authorization"
    ] = `Bearer ${token}`;
  }
}

export function getAuth() {
  return authState;
}

/* ================= AUTH APIS ================= */

export async function registerUser(data) {
  const res = await api.post("/auth/register", data);
  return res.data;
}

export async function loginUser(data) {
  const res = await api.post("/auth/login", data);

  if (res.data.access_token) {
    setAuth({
      token: res.data.access_token,
      userId: res.data.user_id,
      role: res.data.role,
    });
  }

  return res.data;
}

/* ================= RECRUITER APIS ================= */

// Dashboard
export async function getRecruiterDashboard() {
  const res = await api.get("/recruiter/dashboard");
  return res.data;
}

// Jobs
export async function getRecruiterJobs() {
  const res = await api.get("/recruiter/jobs");
  return res.data;
}

export async function createRecruiterJob(jobData) {
  const res = await api.post("/recruiter/jobs", jobData);
  return res.data;
}

export async function updateRecruiterJob(jobId, jobData) {
  const res = await api.put(`/recruiter/jobs/${jobId}`, jobData);
  return res.data;
}

export async function closeRecruiterJob(jobId) {
  const res = await api.put(`/recruiter/jobs/${jobId}/close`);
  return res.data;
}

export async function deleteRecruiterJob(jobId) {
  const res = await api.delete(`/recruiter/jobs/${jobId}`);
  return res.data;
}

// Candidates / Pipeline
export async function getJobCandidates(jobId) {
  const res = await api.get(`/recruiter/jobs/${jobId}/candidates`);
  return res.data;
}

export async function updateApplicationStatus(applicationId, statusData) {
  // statusData: { status: "interview", recruiter_notes: "...", rejection_reason: "..." }
  const res = await api.post(`/recruiter/applications/${applicationId}/status`, statusData);
  return res.data;
}

export async function deleteApplication(applicationId) {
  const res = await api.delete(`/recruiter/applications/${applicationId}`);
  return res.data;
}

// Interviews
export async function getRecruiterInterviews() {
  const res = await api.get("/recruiter/interviews");
  return res.data;
}

export async function scheduleInterview(interviewData) {
  const res = await api.post("/recruiter/interviews", interviewData);
  return res.data;
}

export async function cancelRecruiterInterview(interviewId) {
  const res = await api.delete(`/recruiter/interviews/${interviewId}`);
  return res.data;
}

export async function recordInterviewDecision(interviewId, decisionData) {
  const res = await api.post(`/recruiter/interviews/${interviewId}/decision`, decisionData);
  return res.data;
}

// Offers
export async function getRecruiterOffers() {
  const res = await api.get("/recruiter/offers");
  return res.data;
}

export async function createOffer(offerData) {
  const res = await api.post("/recruiter/offers", offerData);
  return res.data;
}

export async function deleteRecruiterOffer(offerId) {
  const res = await api.delete(`/recruiter/offers/${offerId}`);
  return res.data;
}

// Student Offers
export async function getStudentOffers() {
  const res = await api.get("/student/recruiter-offers");
  return res.data;
}

export async function respondToOffer(offerId, response) {
  const res = await api.post(`/student/recruiter-offers/${offerId}/respond`, { response });
  return res.data;
}

/* ================= PLACEMENT CELL APIS ================= */

// Companies
export async function createCompany(companyData) {
  const res = await api.post("/placement/companies/", companyData);
  return res.data;
}

export async function getCompanies() {
  const res = await api.get("/placement/companies/");
  return res.data;
}

export async function getCompany(companyId) {
  const res = await api.get(`/placement/companies/${companyId}`);
  return res.data;
}

// Job Descriptions
export async function createJobDescription(jobData) {
  const res = await api.post("/placement/job-descriptions/", jobData);
  return res.data;
}

export async function getJobDescriptions(companyId = null) {
  const params = companyId ? { company_id: companyId } : {};
  const res = await api.get("/placement/job-descriptions/", { params });
  return res.data;
}

// Bulk Upload
export async function bulkUploadResumes(files) {
  const formData = new FormData();
  files.forEach((file) => formData.append("files", file));

  const res = await api.post("/placement/bulk-upload/", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

  return res.data;
}

export async function getBulkUploadStatus(batchId) {
  const res = await api.get(`/placement/bulk-upload/${batchId}/status`);
  return res.data;
}

// Matching & Shortlisting
export async function matchResumesToJob(jobId) {
  const res = await api.post(`/placement/match-resumes/${jobId}`);
  return res.data;
}

export async function getShortlists(jobId, filters = {}) {
  const res = await api.get(`/placement/shortlists/${jobId}`, {
    params: filters,
  });
  return res.data;
}

export async function approveShortlist(shortlistId, notes = "") {
  const res = await api.post(
    `/placement/shortlists/${shortlistId}/approve`,
    { notes }
  );
  return res.data;
}

export async function forwardToRecruiter(shortlistId) {
  const res = await api.post(
    `/placement/shortlists/${shortlistId}/forward`
  );
  return res.data;
}

// Analytics
export async function getPlacementAnalytics() {
  const res = await api.get("/placement/analytics/dashboard");
  return res.data;
}

export async function getSkillGapAnalysis() {
  const res = await api.get("/placement/analytics/skill-gap");
  return res.data;
}

export async function getDepartmentAnalytics() {
  const res = await api.get("/placement/analytics/department");
  return res.data;
}

/* ================= STUDENT APIS ================= */

export async function getRoadmap(userId, targetRole) {
  const res = await api.post(`/student/roadmap/${userId}`, {
    target_role: targetRole,
  });
  return res.data;
}

export async function updateStudentProfile(userId, profileData) {
  const res = await api.post(`/student/profile/${userId}`, profileData);
  return res.data;
}

export async function getStudentProfile(userId) {
  const res = await api.get(`/student/profile/${userId}`);
  return res.data;
}

export async function uploadResume(userId, file) {
  const formData = new FormData();
  formData.append("file", file);

  const res = await api.post(`/resume/upload/${userId}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
}

export async function listResumes(userId) {
  const res = await api.get(`/resume/list/${userId}`);
  return res.data;
}

export async function getResumeDetail(resumeId) {
  const res = await api.get(`/resume/detail/${resumeId}`);
  return res.data;
}

export async function fetchInterviewQuestions(role, interviewType) {
  const res = await api.get("/interview/questions", {
    params: { role, interview_type: interviewType },
  });
  return res.data;
}

export async function evaluateInterviewAnswer(payload) {
  const res = await api.post("/interview/evaluate", payload);
  return res.data;
}

export async function getStudentRecommendations(userId) {
  const res = await api.get(`/student/recommendations/${userId}`);
  return res.data;
}

export async function getSkillBenchmark(userId) {
  const res = await api.get(`/student/benchmark/${userId}`);
  return res.data;
}

export async function getRoleFit(userId) {
  const res = await api.get(`/student/role-fit/${userId}`);
  return res.data;
}

/* ================= PUBLIC APIS ================= */

export async function getPublicJob(jobId) {
  // Use public endpoint
  const res = await api.get(`/public/jobs/${jobId}/apply`);
  return res.data;
}

export async function applyPublicJob(jobId, formData) {
  const res = await api.post(`/public/jobs/${jobId}/apply`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
}
