import React, { useState, useEffect } from 'react';
import {
    getRecruiterInterviews,
    scheduleInterview,
    cancelRecruiterInterview,
    recordInterviewDecision
} from '../../api';
import { useLocation } from 'react-router-dom';

const InterviewManagementPage = () => {
    const [interviews, setInterviews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(null);

    const location = useLocation();
    const [showForm, setShowForm] = useState(false);

    const [formData, setFormData] = useState({
        application_id: '',
        student_name: '',
        job_title: '',
        scheduled_at: '',
        duration_minutes: 30,
        interview_type: 'technical',
        meeting_link: '',
        location: 'Remote',
        assessment_link: '',
        assessment_deadline: ''
    });

    useEffect(() => {
        fetchInterviews();

        if (location.state?.application_id) {
            setFormData(prev => ({
                ...prev,
                application_id: location.state.application_id,
                student_name: location.state.student_name,
                job_title: location.state.job_title
            }));
            setShowForm(true);
        }
    }, [location.state]);

    // 🔥 FETCH ALL INTERVIEWS (Active + Past)
    const fetchInterviews = async () => {
        try {
            const data = await getRecruiterInterviews();
            // No filtering here - we want history too
            setInterviews(data);
        } catch (error) {
            console.error('Error fetching interviews:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await scheduleInterview({
                application_id: formData.application_id,
                scheduled_at: formData.scheduled_at,
                duration_minutes: Number(formData.duration_minutes),
                interview_type: formData.interview_type,
                meeting_link: formData.meeting_link,
                location: formData.location,
                assessment_link: formData.interview_type === 'coding' ? formData.assessment_link : null,
                assessment_deadline: (formData.interview_type === 'coding' && formData.assessment_deadline) ? formData.assessment_deadline : null
            });

            alert(formData.interview_type === 'coding' ? 'Interview scheduled & Assessment Email sent!' : 'Interview scheduled successfully!');
            setShowForm(false);
            setFormData({
                application_id: '',
                student_name: '',
                job_title: '',
                scheduled_at: '',
                duration_minutes: 30,
                interview_type: 'technical',
                meeting_link: '',
                location: 'Remote',
                assessment_link: '',
                assessment_deadline: ''
            });

            fetchInterviews();
        } catch (error) {
            alert('Failed to schedule interview: ' + (error.response?.data?.detail || error.message));
        }
    };

    const handleDecision = async (interviewId, decision) => {
        const notes = prompt(`Enter notes for ${decision} (optional):`, '');
        if (notes === null) return;

        try {
            setProcessing(interviewId);
            await recordInterviewDecision(interviewId, {
                decision,
                notes
            });

            await fetchInterviews();
        } catch (error) {
            // alert('Failed to record decision'); // Optional: backend often throws 400 if already decided, we can suppress or show
        } finally {
            setProcessing(null);
        }
    };

    const handleCancel = async (interviewId) => {
        if (!window.confirm('Are you sure you want to delete/archive this interview?')) return;

        try {
            await cancelRecruiterInterview(interviewId);
            // Remove from local list (since backend archives it, it won't show up in next fetch)
            setInterviews(prev => prev.filter(i => i.id !== interviewId));
        } catch (error) {
            alert('Failed to cancel interview');
        }
    };

    const upcomingInterviews = interviews.filter(i => i.status === 'scheduled');
    const pastInterviews = interviews.filter(i => i.status !== 'scheduled');

    return (
        <div>
            <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '24px' }}>
                Interview Management
            </h1>

            {showForm && (
                <div style={{ background: '#fff', padding: '24px', borderRadius: '8px', marginBottom: '32px' }}>
                    <h2>Schedule Interview</h2>
                    <form onSubmit={handleSubmit}>
                        <div style={{ marginBottom: '16px' }}>
                            <label style={{ display: 'block', marginBottom: '8px' }}>Date & Time</label>
                            <input
                                type="datetime-local"
                                name="scheduled_at"
                                value={formData.scheduled_at}
                                onChange={handleInputChange}
                                required
                                style={{ width: '100%', padding: '8px', border: '1px solid #d1d5db', borderRadius: '4px' }}
                            />
                        </div>

                        <div style={{ marginBottom: '16px' }}>
                            <label style={{ display: 'block', marginBottom: '8px' }}>Interview Type</label>
                            <select
                                name="interview_type"
                                value={formData.interview_type}
                                onChange={handleInputChange}
                                style={{ width: '100%', padding: '8px', border: '1px solid #d1d5db', borderRadius: '4px' }}
                            >
                                <option value="technical">Technical</option>
                                <option value="hr">HR</option>
                                <option value="managerial">Managerial</option>
                                <option value="coding">Coding Round</option>
                            </select>
                        </div>

                        {formData.interview_type === 'coding' && (
                            <div style={{ padding: '16px', backgroundColor: '#eff6ff', borderRadius: '8px', marginBottom: '16px', border: '1px solid #bfdbfe' }}>
                                <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#1d4ed8' }}>📧 Automated Coding Assessment</h4>
                                <div style={{ marginBottom: '16px' }}>
                                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500' }}>Assessment Link (HackerRank, LeetCode, etc.) <span style={{ color: 'red' }}>*</span></label>
                                    <input
                                        type="url"
                                        name="assessment_link"
                                        value={formData.assessment_link || ''}
                                        onChange={handleInputChange}
                                        required
                                        placeholder="https://..."
                                        style={{ width: '100%', padding: '8px', border: '1px solid #d1d5db', borderRadius: '4px' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500' }}>Completion Deadline</label>
                                    <input
                                        type="datetime-local"
                                        name="assessment_deadline"
                                        value={formData.assessment_deadline || ''}
                                        onChange={handleInputChange}
                                        style={{ width: '100%', padding: '8px', border: '1px solid #d1d5db', borderRadius: '4px' }}
                                    />
                                </div>
                                <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '8px' }}>* Candidate will receive an email with these details automatically.</p>
                            </div>
                        )}

                        <div style={{ marginBottom: '16px' }}>
                            <label style={{ display: 'block', marginBottom: '8px' }}>Duration (Minutes)</label>
                            <input
                                type="number"
                                name="duration_minutes"
                                value={formData.duration_minutes}
                                onChange={handleInputChange}
                                style={{ width: '100%', padding: '8px', border: '1px solid #d1d5db', borderRadius: '4px' }}
                            />
                        </div>

                        <div style={{ marginBottom: '16px' }}>
                            <label style={{ display: 'block', marginBottom: '8px' }}>Meeting Link (Zoom/Google Meet) {formData.interview_type === 'coding' ? '(Optional)' : ''}</label>
                            <input
                                type="url"
                                name="meeting_link"
                                value={formData.meeting_link}
                                onChange={handleInputChange}
                                placeholder="https://zoom.us/..."
                                style={{ width: '100%', padding: '8px', border: '1px solid #d1d5db', borderRadius: '4px' }}
                            />
                        </div>

                        {/* Hidden fields / defaults used for other params currently */}

                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button type="submit" style={{ background: '#2563eb', color: 'white', padding: '10px 20px', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Confirm Schedule</button>
                            <button type="button" onClick={() => setShowForm(false)} style={{ background: 'none', border: '1px solid #d1d5db', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer' }}>Cancel</button>
                        </div>
                    </form>
                </div>
            )}

            {loading ? (
                <p>Loading interviews...</p>
            ) : (
                <div style={{ display: 'grid', gap: '40px' }}>

                    {/* UPCOMING SECTION */}
                    <div>
                        <h2 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '16px', color: '#111827' }}>
                            Upcoming Interviews ({upcomingInterviews.length})
                        </h2>
                        {upcomingInterviews.length === 0 ? (
                            <p style={{ color: '#6b7280' }}>No active interviews.</p>
                        ) : (
                            <div style={{ display: 'grid', gap: '16px' }}>
                                {upcomingInterviews.map(interview => (
                                    <div
                                        key={interview.id}
                                        style={{
                                            background: '#fff',
                                            padding: '20px',
                                            borderRadius: '8px',
                                            boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                                        }}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <h3 style={{ margin: 0 }}>{interview.interview_type.toUpperCase()} Interview</h3>
                                            <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: '4px', fontSize: '12px' }}>
                                                SCHEDULED
                                            </span>
                                        </div>
                                        <p style={{ margin: '8px 0' }}>{new Date(interview.scheduled_at).toLocaleString()}</p>
                                        <p>Duration: {interview.duration_minutes} mins</p>

                                        {interview.meeting_link && (
                                            <a href={interview.meeting_link} target="_blank" rel="noreferrer" style={{ display: 'block', marginTop: '4px', color: '#2563eb' }}>
                                                Join Meeting
                                            </a>
                                        )}

                                        <div style={{ marginTop: '12px', display: 'flex', gap: '8px' }}>
                                            <button
                                                onClick={() => handleDecision(interview.id, 'selected')}
                                                disabled={processing === interview.id}
                                                style={{ background: '#10b981', color: '#fff', padding: '6px 12px', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                                            >
                                                Select
                                            </button>
                                            <button
                                                onClick={() => handleDecision(interview.id, 'rejected')}
                                                disabled={processing === interview.id}
                                                style={{ background: '#ef4444', color: '#fff', padding: '6px 12px', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                                            >
                                                Reject
                                            </button>
                                            <button
                                                onClick={() => handleCancel(interview.id)}
                                                style={{ background: '#f3f4f6', color: '#374151', padding: '6px 12px', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* PAST / HISTORY SECTION */}
                    <div>
                        <h2 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '16px', color: '#6b7280' }}>
                            Past Interviews ({pastInterviews.length})
                        </h2>
                        {pastInterviews.length === 0 ? (
                            <p style={{ color: '#9ca3af' }}>No completed interviews yet.</p>
                        ) : (
                            <div style={{ display: 'grid', gap: '16px' }}>
                                {pastInterviews.map(interview => (
                                    <div
                                        key={interview.id}
                                        style={{
                                            background: '#f9fafb',
                                            padding: '20px',
                                            borderRadius: '8px',
                                            border: '1px solid #e5e7eb',
                                            opacity: 0.8
                                        }}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <h3 style={{ margin: 0, color: '#4b5563' }}>{interview.interview_type.toUpperCase()}</h3>
                                            <span style={{
                                                background: interview.status === 'selected' ? '#dcfce7' :
                                                    interview.status === 'rejected' ? '#fee2e2' : '#e5e7eb',
                                                color: interview.status === 'selected' ? '#166534' :
                                                    interview.status === 'rejected' ? '#991b1b' : '#374151',
                                                padding: '2px 8px', borderRadius: '4px', fontSize: '12px'
                                            }}>
                                                {interview.status.toUpperCase()}
                                            </span>
                                        </div>
                                        <p style={{ margin: '8px 0', fontSize: '14px', color: '#6b7280' }}>
                                            {new Date(interview.scheduled_at).toLocaleString()}
                                        </p>
                                        <div style={{ textAlign: 'right' }}>
                                            <button
                                                onClick={() => handleCancel(interview.id)}
                                                style={{ marginTop: '8px', background: 'transparent', color: '#ef4444', border: '1px solid #ef4444', padding: '4px 8px', borderRadius: '4px', fontSize: '12px', cursor: 'pointer' }}
                                            >
                                                Delete Record
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                </div>
            )}
        </div>
    );
};

export default InterviewManagementPage;
