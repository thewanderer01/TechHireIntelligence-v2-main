import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getRecruiterJobs, getJobCandidates, updateApplicationStatus, deleteApplication } from '../../api';

const CandidatePipelinePage = () => {
    const [jobs, setJobs] = useState([]);
    const [selectedJob, setSelectedJob] = useState('');
    const [candidates, setCandidates] = useState([]);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        fetchJobs();
    }, []);

    const fetchJobs = async () => {
        try {
            const data = await getRecruiterJobs();
            setJobs(data);
            if (data.length > 0) {
                // Check if we want to preserve selection or pick first
                setSelectedJob(data[0].id);
                fetchCandidates(data[0].id);
            }
        } catch (error) {
            console.error('Error fetching jobs:', error);
        }
    };

    const fetchCandidates = async (jobId) => {
        if (!jobId) return;
        setLoading(true);
        try {
            const data = await getJobCandidates(jobId);
            setCandidates(data);
        } catch (error) {
            console.error('Error fetching candidates:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleJobChange = (e) => {
        const jobId = e.target.value;
        setSelectedJob(jobId);
        fetchCandidates(jobId);
    };

    const updateStatus = async (applicationId, newStatus) => {
        try {
            await updateApplicationStatus(applicationId, { status: newStatus });
            fetchCandidates(selectedJob); // Refresh list
        } catch (error) {
            alert('Failed to update status');
        }
    };

    const handleDelete = async (applicationId) => {
        if (!window.confirm("Are you sure you want to remove this candidate from the pipeline?")) return;
        try {
            await deleteApplication(applicationId);
            fetchCandidates(selectedJob);
        } catch (error) {
            alert('Failed to remove candidate');
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'applied': return '#9ca3af';
            case 'screening': return '#f59e0b';
            case 'interview_scheduled': return '#3b82f6';
            case 'interviewed': return '#8b5cf6';
            case 'offer_released': return '#10b981';
            case 'hired': return '#059669';
            case 'rejected': return '#ef4444';
            default: return '#6b7280';
        }
    };

    return (
        <div>
            <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '24px' }}>Candidate Pipeline</h1>

            {/* Filter */}
            <div style={{ marginBottom: '24px', backgroundColor: 'white', padding: '16px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                <label style={{ fontWeight: '500', marginRight: '12px' }}>Select Job:</label>
                <select
                    value={selectedJob}
                    onChange={handleJobChange}
                    style={{ padding: '8px', borderRadius: '4px', border: '1px solid #d1d5db', fontSize: '14px', minWidth: '200px' }}
                >
                    {jobs.map(job => (
                        <option key={job.id} value={job.id}>{job.job_title}</option>
                    ))}
                </select>
            </div>

            {loading ? <p>Loading candidates...</p> : (
                candidates.length > 0 ? (
                    <div style={{ display: 'grid', gap: '16px' }}>
                        {candidates.map(candidate => (
                            <div key={candidate.application_id} style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        {candidate.student_name}
                                        <span style={{
                                            backgroundColor: getStatusColor(candidate.status),
                                            color: 'white',
                                            padding: '2px 8px',
                                            borderRadius: '999px',
                                            fontSize: '12px',
                                            marginLeft: '8px'
                                        }}>
                                            {candidate.status}
                                        </span>

                                    </h3>
                                    <p style={{ color: '#6b7280', margin: '4px 0' }}>
                                        {candidate.student_email} • {candidate.phone || 'No Phone'}
                                    </p>
                                    <p style={{ color: '#6b7280', margin: '4px 0', fontSize: '13px' }}>
                                        Applied for: <strong>{candidate.job_title}</strong>
                                    </p>
                                    <p style={{ fontSize: '12px', color: '#9ca3af' }}>Applied: {new Date(candidate.applied_at).toLocaleDateString()}</p>

                                    {/* Resume Link */}
                                    {candidate.resume_link && (
                                        <div style={{ marginTop: '8px' }}>
                                            <a
                                                href={`http://127.0.0.1:8000/static/${candidate.resume_link.replace('uploads\\', '').replace('uploads/', '')}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                style={{ fontSize: '12px', color: '#2563eb', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}
                                            >
                                                📄 View Resume
                                            </a>
                                        </div>
                                    )}
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    <button onClick={() => handleDelete(candidate.application_id)} style={{ fontSize: '10px', color: '#dc2626', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'right', marginBottom: '4px' }}>× Remove</button>

                                    {/* Actions based on Status */}
                                    {/* Primary Action: Schedule Interview (for Applied/Screening/Shortlisted) */}
                                    {['applied', 'screening', 'shortlisted'].includes(candidate.status) && (
                                        <button
                                            onClick={() => navigate('/recruiter/interviews', {
                                                state: {
                                                    application_id: candidate.application_id,
                                                    student_name: candidate.student_name,
                                                    job_title: candidate.job_title
                                                }
                                            })}
                                            style={{ padding: '6px 12px', backgroundColor: '#3b82f6', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '500' }}
                                        >
                                            Schedule Interview
                                        </button>
                                    )}

                                    {/* Secondary Action: Reject */}
                                    {candidate.status !== 'rejected' && candidate.status !== 'hired' && candidate.status !== 'interviewed' && candidate.status !== 'offer_released' && (
                                        <button onClick={() => updateStatus(candidate.application_id, 'rejected')} style={{ padding: '6px 12px', backgroundColor: '#fff', color: '#ef4444', border: '1px solid #ef4444', borderRadius: '4px', cursor: 'pointer' }}>Reject</button>
                                    )}

                                    {/* Subsequent Stages */}
                                    {candidate.status === 'interview_scheduled' && (
                                        <button onClick={() => updateStatus(candidate.application_id, 'interviewed')} style={{ padding: '6px 12px', backgroundColor: '#8b5cf6', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Mark Interviewed</button>
                                    )}
                                    {candidate.status === 'interviewed' && (
                                        <button onClick={() => updateStatus(candidate.application_id, 'offer_released')} style={{ padding: '6px 12px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Release Offer</button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p style={{ color: '#6b7280', textAlign: 'center', marginTop: '40px' }}>No candidates found for this job.</p>
                )
            )}
        </div >
    );
};

export default CandidatePipelinePage;
