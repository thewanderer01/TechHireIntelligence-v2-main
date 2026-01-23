import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getPublicJob, applyPublicJob } from '../../api';

const PublicJobApplyPage = () => {
    const { jobId } = useParams();
    const navigate = useNavigate();

    const [job, setJob] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [success, setSuccess] = useState(false);

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        resume: null
    });

    useEffect(() => {
        fetchJobDetails();
    }, [jobId]);

    const fetchJobDetails = async () => {
        try {
            const data = await getPublicJob(jobId);
            setJob(data);
        } catch (error) {
            console.error(error);
            alert('Job not found or no longer accepting applications.');
            navigate('/');
        } finally {
            setLoading(false);
        }
    };

    const handleFileChange = (e) => {
        setFormData({ ...formData, resume: e.target.files[0] });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.resume) {
            alert('Please upload your resume');
            return;
        }

        setSubmitting(true);
        try {
            const payload = new FormData();
            payload.append('name', formData.name);
            payload.append('email', formData.email);
            payload.append('phone', formData.phone);
            payload.append('resume', formData.resume);

            await applyPublicJob(jobId, payload);
            setSuccess(true);
        } catch (error) {
            alert('Application failed: ' + (error.response?.data?.detail || error.message));
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Loading job details...</div>;

    if (success) return (
        <div style={{ padding: '40px', maxWidth: '600px', margin: '0 auto', textAlign: 'center', fontFamily: 'Inter, sans-serif' }}>
            <div style={{ backgroundColor: '#ecfdf5', padding: '40px', borderRadius: '16px', border: '1px solid #10b981' }}>
                <h2 style={{ color: '#047857', fontSize: '24px', marginBottom: '16px' }}>Application Submitted! 🎉</h2>
                <p style={{ color: '#065f46', marginBottom: '24px' }}>
                    Your application for <strong>{job?.title}</strong> has been sent to the recruiting team.
                </p>
                <button
                    onClick={() => navigate('/')}
                    style={{ backgroundColor: '#059669', color: 'white', border: 'none', padding: '12px 24px', borderRadius: '8px', cursor: 'pointer', fontSize: '16px' }}
                >
                    Return to Home
                </button>
            </div>
        </div>
    );

    return (
        <div style={{ maxWidth: '800px', margin: '40px auto', padding: '0 20px', fontFamily: 'Inter, sans-serif' }}>
            {/* Header */}
            <div style={{ marginBottom: '40px', textAlign: 'center' }}>
                <h1 style={{ fontSize: '32px', fontWeight: '800', marginBottom: '12px', color: '#111827' }}>{job?.title}</h1>
                <p style={{ fontSize: '18px', color: '#6b7280' }}>
                    {job?.company_id ? `Company ID: ${job.company_id}` : 'TechHire Partner'} • {job?.location} • {job?.type}
                </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '40px' }}>
                {/* Left: Job Description */}
                <div>
                    <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '16px', color: '#111827' }}>About the Role</h3>
                    <div style={{ color: '#374151', lineHeight: '1.6', whiteSpace: 'pre-line' }}>
                        {job?.description}
                    </div>
                </div>

                {/* Right: Application Form */}
                <div style={{ backgroundColor: 'white', padding: '32px', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)', height: 'fit-content' }}>
                    <h3 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '24px', color: '#111827' }}>Apply Now</h3>

                    <form onSubmit={handleSubmit}>
                        <div style={{ marginBottom: '16px' }}>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500', color: '#374151' }}>Full Name *</label>
                            <input
                                required
                                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                                value={formData.name}
                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                                placeholder="Jane Doe"
                            />
                        </div>

                        <div style={{ marginBottom: '16px' }}>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500', color: '#374151' }}>Email Address *</label>
                            <input
                                required
                                type="email"
                                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                                value={formData.email}
                                onChange={e => setFormData({ ...formData, email: e.target.value })}
                                placeholder="jane@example.com"
                            />
                        </div>

                        <div style={{ marginBottom: '16px' }}>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500', color: '#374151' }}>Phone Number</label>
                            <input
                                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                                value={formData.phone}
                                onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                placeholder="+1 (555) 000-0000"
                            />
                        </div>

                        <div style={{ marginBottom: '24px' }}>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500', color: '#374151' }}>Resume / CV *</label>
                            <input
                                required
                                type="file"
                                accept=".pdf,.doc,.docx"
                                onChange={handleFileChange}
                                style={{ width: '100%', padding: '8px' }}
                            />
                            <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>Accepted formats: PDF, DOC, DOCX</p>
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            style={{
                                width: '100%',
                                padding: '14px',
                                backgroundColor: '#2563eb',
                                color: 'white',
                                border: 'none',
                                borderRadius: '8px',
                                fontSize: '16px',
                                fontWeight: '600',
                                cursor: submitting ? 'not-allowed' : 'pointer',
                                opacity: submitting ? 0.7 : 1
                            }}
                        >
                            {submitting ? 'Submitting Application...' : 'Submit Application'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default PublicJobApplyPage;
