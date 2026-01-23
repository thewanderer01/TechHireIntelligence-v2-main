import { useState } from "react";
import { fetchInterviewQuestions, evaluateInterviewAnswer } from "../api";

const ROLE_OPTIONS = [
  { key: "full_stack_developer", label: "Full Stack Developer" },
  { key: "backend_developer", label: "Backend Developer" },
  { key: "frontend_developer", label: "Frontend Developer" },
  { key: "data_scientist", label: "Data Scientist" },
  { key: "ml_engineer", label: "ML Engineer" },
];

const TYPE_OPTIONS = [
  { key: "technical", label: "Technical Interview" },
  { key: "behavioral", label: "Behavioral (HR)" },
];

export default function InterviewCoachPage() {
  const [role, setRole] = useState("full_stack_developer");
  const [interviewType, setInterviewType] = useState("technical");

  const [questions, setQuestions] = useState([]);
  const [currentQuestionId, setCurrentQuestionId] = useState("");
  const [currentQuestionText, setCurrentQuestionText] = useState("");

  const [answer, setAnswer] = useState("");
  const [evaluation, setEvaluation] = useState(null);

  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [loadingEvaluation, setLoadingEvaluation] = useState(false);
  const [error, setError] = useState("");

  async function handleLoadQuestions() {
    setError("");
    setEvaluation(null);
    setAnswer("");
    setCurrentQuestionId("");
    setCurrentQuestionText("");
    setLoadingQuestions(true);
    try {
      const data = await fetchInterviewQuestions(role, interviewType);
      setQuestions(data.questions || []);
      if (data.questions?.length) {
        setCurrentQuestionId(data.questions[0].id);
        setCurrentQuestionText(data.questions[0].question);
      }
    } catch {
      setError("Failed to load questions");
    } finally {
      setLoadingQuestions(false);
    }
  }

  function handleChangeQuestion(qid) {
    const q = questions.find((q) => q.id === qid);
    if (!q) return;
    setCurrentQuestionId(q.id);
    setCurrentQuestionText(q.question);
    setAnswer("");
    setEvaluation(null);
  }

  async function handleEvaluate() {
    if (!answer.trim()) {
      setError("Please write your answer first");
      return;
    }
    setError("");
    setLoadingEvaluation(true);
    try {
      const data = await evaluateInterviewAnswer({
        role,
        interview_type: interviewType,
        question_id: currentQuestionId,
        answer,
      });
      setEvaluation(data);
    } catch {
      setError("Evaluation failed");
    } finally {
      setLoadingEvaluation(false);
    }
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
        
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background-color: #f5f7fa;
          min-height: 100vh;
          overflow-x: hidden;
        }
        
        .interview-page {
          min-height: 100vh;
          width: 100vw;
          background: #f5f7fa;
          display: flex;
          flex-direction: column;
        }
        
        /* Main Content Area */
        .main-content {
          flex: 1;
          padding: 40px;
          max-width: 1400px;
          margin: 0 auto;
          width: 100%;
        }
        
        /* Header */
        .page-header {
          margin-bottom: 40px;
          text-align: center;
        }
        
        .page-title {
          font-size: 36px;
          font-weight: 700;
          color: #1f2937;
          margin-bottom: 12px;
          background: linear-gradient(135deg, #0077b5 0%, #004471 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        
        .page-subtitle {
          font-size: 18px;
          color: #6b7280;
          max-width: 600px;
          margin: 0 auto;
          line-height: 1.6;
        }
        
        /* Controls Card */
        .controls-card {
          background: white;
          border-radius: 16px;
          padding: 30px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);
          border: 1px solid #e8e8e8;
          margin-bottom: 30px;
        }
        
        .controls-row {
          display: flex;
          gap: 20px;
          align-items: center;
          flex-wrap: wrap;
        }
        
        /* Select Dropdowns */
        .select-dropdown {
          padding: 14px 20px;
          border: 2px solid #e5e7eb;
          border-radius: 10px;
          font-size: 15px;
          background: white;
          color: #1f2937;
          min-width: 250px;
          cursor: pointer;
          transition: all 0.3s ease;
          flex: 1;
        }
        
        .select-dropdown:focus {
          outline: none;
          border-color: #0077b5;
          box-shadow: 0 0 0 4px rgba(0, 119, 181, 0.1);
        }
        
        /* Buttons */
        .btn {
          padding: 14px 28px;
          border-radius: 10px;
          font-size: 15px;
          font-weight: 600;
          border: none;
          cursor: pointer;
          transition: all 0.3s ease;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
        }
        
        .btn-primary {
          background: linear-gradient(135deg, #0077b5 0%, #006097 100%);
          color: white;
        }
        
        .btn-primary:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(0, 119, 181, 0.3);
        }
        
        .btn-secondary {
          background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%);
          color: white;
        }
        
        .btn-secondary:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(139, 92, 246, 0.3);
        }
        
        .btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          transform: none !important;
        }
        
        /* Main Grid Layout */
        .main-grid {
          display: grid;
          grid-template-columns: 2fr 1fr;
          gap: 30px;
          width: 100%;
        }
        
        @media (max-width: 1200px) {
          .main-grid {
            grid-template-columns: 1fr;
          }
        }
        
        /* Cards */
        .interview-card {
          background: white;
          border-radius: 16px;
          padding: 30px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);
          border: 1px solid #e8e8e8;
          transition: all 0.3s ease;
          width: 100%;
        }
        
        .interview-card:hover {
          box-shadow: 0 8px 30px rgba(0, 0, 0, 0.12);
        }
        
        .card-title {
          font-size: 20px;
          font-weight: 600;
          color: #1f2937;
          margin-bottom: 24px;
          display: flex;
          align-items: center;
          gap: 12px;
        }
        
        .card-title-icon {
          color: #0077b5;
          font-size: 22px;
        }
        
        /* Question Box */
        .question-container {
          margin-bottom: 24px;
        }
        
        .question-select {
          width: 100%;
          padding: 14px 20px;
          border: 2px solid #e5e7eb;
          border-radius: 10px;
          font-size: 15px;
          background: white;
          color: #1f2937;
          margin-bottom: 20px;
          cursor: pointer;
        }
        
        .question-box {
          background: linear-gradient(135deg, #f0f7ff 0%, #e6f3ff 100%);
          border: 1px solid #bfdbfe;
          border-radius: 12px;
          padding: 24px;
          margin-bottom: 24px;
        }
        
        .question-label {
          font-weight: 600;
          color: #1e40af;
          margin-bottom: 12px;
          display: block;
        }
        
        .question-text {
          font-size: 16px;
          line-height: 1.6;
          color: #374151;
        }
        
        /* Answer Textarea */
        .answer-textarea {
          width: 100%;
          min-height: 200px;
          padding: 20px;
          border: 2px solid #e5e7eb;
          border-radius: 12px;
          font-size: 15px;
          font-family: 'Inter', sans-serif;
          resize: vertical;
          transition: all 0.3s ease;
          background: #f9fafb;
          margin-bottom: 24px;
          line-height: 1.6;
        }
        
        .answer-textarea:focus {
          outline: none;
          border-color: #0077b5;
          background: white;
          box-shadow: 0 0 0 4px rgba(0, 119, 181, 0.1);
        }
        
        .answer-textarea::placeholder {
          color: #9ca3af;
        }
        
        /* Evaluation Card */
        .evaluation-card {
          background: linear-gradient(135deg, #f9fafb 0%, #f3f4f6 100%);
          border: 2px solid #e5e7eb;
        }
        
        .evaluation-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 24px;
          padding-bottom: 20px;
          border-bottom: 2px solid #e5e7eb;
        }
        
        .score-container {
          text-align: center;
          margin-bottom: 24px;
        }
        
        .score-value {
          font-size: 48px;
          font-weight: 800;
          color: #0077b5;
          margin: 10px 0;
        }
        
        .score-label {
          font-size: 14px;
          color: #6b7280;
          font-weight: 600;
        }
        
        .score-badge {
          display: inline-block;
          padding: 8px 20px;
          border-radius: 50px;
          font-size: 14px;
          font-weight: 600;
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
          color: white;
        }
        
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 20px;
          margin-bottom: 24px;
        }
        
        .stat-item {
          background: white;
          border-radius: 10px;
          padding: 16px;
          text-align: center;
          border: 1px solid #e5e7eb;
        }
        
        .stat-value {
          font-size: 24px;
          font-weight: 700;
          color: #0077b5;
          margin-bottom: 4px;
        }
        
        .stat-label {
          font-size: 12px;
          color: #6b7280;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        
        .feedback-section {
          background: white;
          border-radius: 12px;
          padding: 20px;
          border: 1px solid #e5e7eb;
          margin-bottom: 20px;
        }
        
        .feedback-title {
          font-weight: 600;
          color: #1f2937;
          margin-bottom: 12px;
          font-size: 16px;
        }
        
        .feedback-text {
          color: #4b5563;
          line-height: 1.6;
          font-size: 15px;
        }
        
        .missing-keywords {
          background: linear-gradient(135deg, #fed7aa 0%, #fdba74 100%);
          border: 1px solid #f59e0b;
          border-radius: 12px;
          padding: 20px;
        }
        
        .keywords-title {
          font-weight: 600;
          color: #92400e;
          margin-bottom: 12px;
        }
        
        .keywords-list {
          color: #92400e;
          font-size: 14px;
          line-height: 1.5;
        }
        
        /* Error Message */
        .error-message {
          background: #fee2e2;
          border: 1px solid #fecaca;
          border-radius: 10px;
          padding: 16px 20px;
          color: #dc2626;
          font-weight: 500;
          margin-top: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
        }
        
        /* Loading Spinner */
        .loading-spinner {
          display: inline-block;
          width: 20px;
          height: 20px;
          border: 3px solid rgba(255, 255, 255, 0.3);
          border-radius: 50%;
          border-top-color: white;
          animation: spin 1s ease-in-out infinite;
        }
        
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        
        /* Responsive Design */
        @media (max-width: 1024px) {
          .main-content {
            padding: 20px;
          }
          
          .controls-card, .interview-card {
            padding: 24px;
          }
          
          .stats-grid {
            grid-template-columns: 1fr;
          }
        }
        
        @media (max-width: 768px) {
          .controls-row {
            flex-direction: column;
            align-items: stretch;
          }
          
          .select-dropdown {
            width: 100%;
            min-width: auto;
          }
          
          .page-title {
            font-size: 28px;
          }
          
          .page-subtitle {
            font-size: 16px;
          }
        }
      `}</style>

      <div className="interview-page">
        {/* REMOVED DUPLICATE HEADER - Header is already in App.js */}
        
        {/* Main Content Area */}
        <main className="main-content">
          {/* Page Header */}
          <div className="page-header">
            <h1 className="page-title">AI Interview Coach</h1>
            <p className="page-subtitle">
              Practice real interview questions and get instant AI feedback to improve your interview skills
            </p>
          </div>

          {/* Controls */}
          <div className="controls-card">
            <div className="controls-row">
              <select 
                className="select-dropdown"
                value={role} 
                onChange={(e) => setRole(e.target.value)}
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r.key} value={r.key}>{r.label}</option>
                ))}
              </select>

              <select
                className="select-dropdown"
                value={interviewType}
                onChange={(e) => setInterviewType(e.target.value)}
              >
                {TYPE_OPTIONS.map((t) => (
                  <option key={t.key} value={t.key}>{t.label}</option>
                ))}
              </select>

              <button 
                className="btn btn-primary"
                onClick={handleLoadQuestions}
                disabled={loadingQuestions}
              >
                {loadingQuestions ? (
                  <>
                    <span className="loading-spinner"></span>
                    Loading Questions...
                  </>
                ) : (
                  'Start Interview Session'
                )}
              </button>
            </div>
          </div>

          {/* Main Grid Layout */}
          <div className="main-grid">
            {/* Left Column - Question & Answer */}
            <div className="interview-card">
              <h2 className="card-title">
                <span className="card-title-icon">❓</span>
                Practice Interview
              </h2>

              {questions.length > 0 && (
                <div className="question-container">
                  <select
                    className="question-select"
                    value={currentQuestionId}
                    onChange={(e) => handleChangeQuestion(e.target.value)}
                  >
                    {questions.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.question.slice(0, 80)}...
                      </option>
                    ))}
                  </select>

                  <div className="question-box">
                    <span className="question-label">Current Question</span>
                    <p className="question-text">{currentQuestionText}</p>
                  </div>
                </div>
              )}

              <textarea
                rows={8}
                className="answer-textarea"
                placeholder="Type your answer here as if you were in a real interview... 
                
Tips:
• Structure your answer clearly
• Provide specific examples
• Explain your thought process
• Keep it concise but comprehensive"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                disabled={!currentQuestionText}
              />

              <button 
                className="btn btn-secondary"
                onClick={handleEvaluate}
                disabled={loadingEvaluation || !answer.trim()}
                style={{ width: '100%' }}
              >
                {loadingEvaluation ? (
                  <>
                    <span className="loading-spinner"></span>
                    AI is Evaluating Your Answer...
                  </>
                ) : (
                  'Get AI Feedback'
                )}
              </button>

              {error && (
                <div className="error-message">
                  ⚠️ {error}
                </div>
              )}
            </div>

            {/* Right Column - AI Feedback */}
            {evaluation && (
              <div className="interview-card evaluation-card">
                <div className="evaluation-header">
                  <h2 className="card-title">
                    <span className="card-title-icon">🤖</span>
                    AI Feedback
                  </h2>
                  <div className="score-badge">
                    {evaluation.score >= 8 ? 'Excellent!' : evaluation.score >= 6 ? 'Good!' : 'Needs Improvement'}
                  </div>
                </div>

                <div className="score-container">
                  <div className="score-label">Overall Score</div>
                  <div className="score-value">{evaluation.score}/10</div>
                  <div className="score-label">
                    {evaluation.score >= 8 ? 'Outstanding performance!' : 
                     evaluation.score >= 6 ? 'Solid answer with room for improvement' : 
                     'Needs more practice and refinement'}
                  </div>
                </div>

                <div className="stats-grid">
                  <div className="stat-item">
                    <div className="stat-value">{evaluation.keyword_coverage}%</div>
                    <div className="stat-label">Keyword Coverage</div>
                  </div>
                  <div className="stat-item">
                    <div className="stat-value">{evaluation.word_count}</div>
                    <div className="stat-label">Word Count</div>
                  </div>
                </div>

                <div className="feedback-section">
                  <div className="feedback-title">Detailed Feedback</div>
                  <p className="feedback-text">{evaluation.feedback}</p>
                </div>

                {evaluation.missing_keywords?.length > 0 && (
                  <div className="missing-keywords">
                    <div className="keywords-title">Missing Key Concepts</div>
                    <p className="keywords-list">
                      {evaluation.missing_keywords.join(', ')}
                    </p>
                  </div>
                )}
              </div>
            )}

            {!evaluation && (
              <div className="interview-card">
                <h2 className="card-title">
                  <span className="card-title-icon">💡</span>
                  Tips for Success
                </h2>
                <div className="feedback-section">
                  <div className="feedback-title">Interview Best Practices</div>
                  <ul style={{ paddingLeft: '20px', color: '#4b5563', lineHeight: '1.8' }}>
                    <li>Listen carefully to the question before answering</li>
                    <li>Structure your answer (Situation, Task, Action, Result)</li>
                    <li>Use specific examples from your experience</li>
                    <li>Explain your thought process clearly</li>
                    <li>Keep answers concise but comprehensive</li>
                    <li>Ask clarifying questions if needed</li>
                    <li>Practice speaking clearly and confidently</li>
                  </ul>
                </div>
                <div className="feedback-section" style={{ marginTop: '20px' }}>
                  <div className="feedback-title">How AI Evaluation Works</div>
                  <p className="feedback-text">
                    Our AI analyzes your answer based on content relevance, keyword coverage, 
                    structure, and clarity. It identifies missing concepts and provides 
                    actionable feedback to help you improve.
                  </p>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </>
  );
}