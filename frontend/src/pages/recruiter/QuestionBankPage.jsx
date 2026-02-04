import React, { useState, useEffect } from 'react';
import { api } from '../../api';

// --- COMPONENTS ---

const QuestionBankPage = () => {
    const [jobs, setJobs] = useState([]);
    const [questions, setQuestions] = useState([]);
    const [loading, setLoading] = useState(false);

    // Filters
    const [selectedJob, setSelectedJob] = useState(''); // job_id
    const [selectedType, setSelectedType] = useState('technical');

    const [showModal, setShowModal] = useState(false);
    const [editingQuestion, setEditingQuestion] = useState(null); // null = add mode

    // Fetch filters and data
    useEffect(() => {
        fetchJobs();
    }, []);

    useEffect(() => {
        fetchQuestions();
    }, [selectedJob, selectedType]);

    const fetchJobs = async () => {
        try {
            const res = await api.get('/recruiter/jobs');
            setJobs(res.data);
            if (res.data.length > 0 && !selectedJob) {
                setSelectedJob(res.data[0].id); // Default to first job
            }
        } catch (err) {
            console.error(err);
        }
    };

    const fetchQuestions = async () => {
        setLoading(true);
        try {
            // Build query params
            const params = new URLSearchParams();
            if (selectedJob) params.append('job_id', selectedJob);
            if (selectedType) params.append('interview_type', selectedType);

            const res = await api.get(`/recruiter/questions?${params.toString()}`);
            setQuestions(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Delete this question?")) return;
        try {
            await api.delete(`/recruiter/questions/${id}`);
            fetchQuestions();
        } catch (err) {
            alert("Failed to delete");
        }
    };

    const handleEdit = (q) => {
        setEditingQuestion(q);
        setShowModal(true);
    };

    return (
        <div style={{ display: 'flex', gap: '32px', height: 'calc(100vh - 100px)' }}>
            {/* Filters Sidebar */}
            <div style={{ width: '280px', backgroundColor: 'white', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', height: 'fit-content' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '24px' }}>Filters</h2>

                <div style={{ marginBottom: '24px' }}>
                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500', fontSize: '14px', color: '#374151' }}>Job Role</label>
                    <select
                        value={selectedJob}
                        onChange={(e) => setSelectedJob(e.target.value)}
                        style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                    >
                        <option value="">All Jobs</option>
                        {jobs.map(j => <option key={j.id} value={j.id}>{j.job_title}</option>)}
                    </select>
                </div>

                <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500', fontSize: '14px', color: '#374151' }}>Interview Type</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {['technical', 'hr', 'managerial', 'coding'].map(type => (
                            <button
                                key={type}
                                onClick={() => setSelectedType(type)}
                                style={{
                                    textAlign: 'left',
                                    padding: '10px 16px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    cursor: 'pointer',
                                    backgroundColor: selectedType === type ? '#eff6ff' : 'transparent',
                                    color: selectedType === type ? '#2563eb' : '#4b5563',
                                    fontWeight: selectedType === type ? '600' : '500',
                                    textTransform: 'capitalize'
                                }}
                            >
                                {type}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Questions List */}
            <div style={{ flex: 1, overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                    <h1 style={{ fontSize: '24px', fontWeight: 'bold' }}>Question Bank</h1>
                    <button
                        onClick={() => { setEditingQuestion(null); setShowModal(true); }}
                        style={{ backgroundColor: '#2563eb', color: 'white', padding: '10px 20px', borderRadius: '8px', fontWeight: '600', border: 'none', cursor: 'pointer' }}
                    >
                        + Add Question
                    </button>
                </div>

                {loading ? <p>Loading questions...</p> : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {questions.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280', backgroundColor: 'white', borderRadius: '12px' }}>
                                No questions found for existing filter.
                            </div>
                        ) : (
                            questions.map(q => (
                                <div key={q.id} style={{ backgroundColor: 'white', padding: '20px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                                    <div>
                                        <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                                            <span style={{
                                                backgroundColor: '#f3f4f6', color: '#4b5563',
                                                fontSize: '11px', fontWeight: '600', padding: '2px 8px', borderRadius: '999px', textTransform: 'uppercase'
                                            }}>
                                                {q.interview_type}
                                            </span>
                                            {q.difficulty && (
                                                <span style={{
                                                    backgroundColor: q.difficulty === 'Hard' ? '#fee2e2' : q.difficulty === 'Medium' ? '#fef3c7' : '#d1fae5',
                                                    color: q.difficulty === 'Hard' ? '#991b1b' : q.difficulty === 'Medium' ? '#92400e' : '#065f46',
                                                    fontSize: '11px', fontWeight: '600', padding: '2px 8px', borderRadius: '999px'
                                                }}>
                                                    {q.difficulty}
                                                </span>
                                            )}
                                        </div>
                                        <p style={{ fontSize: '16px', color: '#111827', margin: 0, whiteSpace: 'pre-wrap' }}>{q.question_text}</p>
                                    </div>
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                        <button onClick={() => handleEdit(q)} style={{ color: '#2563eb', padding: '6px', border: 'none', background: 'none', cursor: 'pointer', fontWeight: '600' }}>Edit</button>
                                        <button onClick={() => handleDelete(q.id)} style={{ color: '#ef4444', padding: '6px', border: 'none', background: 'none', cursor: 'pointer', fontWeight: '600' }}>Delete</button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>

            {showModal && (
                <QuestionModal
                    onClose={() => setShowModal(false)}
                    onSuccess={() => { setShowModal(false); fetchQuestions(); }}
                    jobs={jobs}
                    initialData={editingQuestion}
                    defaultJob={selectedJob}
                    defaultType={selectedType}
                />
            )}
        </div>
    );
};

const QuestionModal = ({ onClose, onSuccess, jobs, initialData, defaultJob, defaultType }) => {
    const [formData, setFormData] = useState(initialData ? {
        job_id: initialData.job_id,
        interview_type: initialData.interview_type,
        question_text: initialData.question_text,
        difficulty: initialData.difficulty || ''
    } : {
        job_id: defaultJob || (jobs.length > 0 ? jobs[0].id : ''),
        interview_type: defaultType || 'technical',
        question_text: '',
        difficulty: ''
    });

    const isCoding = formData.interview_type === 'coding';

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (initialData) {
                await api.put(`/recruiter/questions/${initialData.id}`, formData);
            } else {
                await api.post('/recruiter/questions', formData);
            }
            onSuccess();
        } catch (err) {
            alert("Error: " + (err.response?.data?.detail || err.message));
        }
    };

    return (
        <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100
        }}>
            <div style={{ backgroundColor: 'white', padding: '32px', borderRadius: '16px', width: '500px' }}>
                <h2 style={{ marginBottom: '24px', fontSize: '20px', fontWeight: 'bold' }}>
                    {initialData ? 'Edit Question' : 'Add New Question'}
                </h2>

                <form onSubmit={handleSubmit}>
                    <div style={{ marginBottom: '16px' }}>
                        <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500' }}>Job Role</label>
                        <select
                            value={formData.job_id}
                            onChange={e => setFormData({ ...formData, job_id: e.target.value })}
                            style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                            required
                        >
                            <option value="">Select Job</option>
                            {jobs.map(j => <option key={j.id} value={j.id}>{j.job_title}</option>)}
                        </select>
                    </div>

                    <div style={{ marginBottom: '16px' }}>
                        <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500' }}>Interview Type</label>
                        <select
                            value={formData.interview_type}
                            onChange={e => setFormData({ ...formData, interview_type: e.target.value })}
                            style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                        >
                            <option value="technical">Technical</option>
                            <option value="hr">HR</option>
                            <option value="managerial">Managerial</option>
                            <option value="coding">Coding</option>
                        </select>
                    </div>

                    {isCoding && (
                        <div style={{ marginBottom: '16px' }}>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500' }}>Difficulty</label>
                            <select
                                value={formData.difficulty}
                                onChange={e => setFormData({ ...formData, difficulty: e.target.value })}
                                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                            >
                                <option value="">Select Difficulty</option>
                                <option value="Easy">Easy</option>
                                <option value="Medium">Medium</option>
                                <option value="Hard">Hard</option>
                            </select>
                        </div>
                    )}

                    <div style={{ marginBottom: '24px' }}>
                        <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500' }}>Question</label>
                        <textarea
                            rows="4"
                            required
                            value={formData.question_text}
                            onChange={e => setFormData({ ...formData, question_text: e.target.value })}
                            style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                            placeholder="Type your question here..."
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                        <button type="button" onClick={onClose} style={{ padding: '10px 20px', borderRadius: '8px', fontWeight: '500', color: '#374151', background: 'none', border: '1px solid #d1d5db', cursor: 'pointer' }}>Cancel</button>
                        <button type="submit" style={{ backgroundColor: '#2563eb', color: 'white', padding: '10px 20px', borderRadius: '8px', fontWeight: '500', border: 'none', cursor: 'pointer' }}>Save</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default QuestionBankPage;
