import React, { useState, useEffect } from 'react';
import { getRecruiterOffers, createOffer, getRecruiterJobs, getJobCandidates, deleteRecruiterOffer } from '../../api';

const OfferManagementPage = () => {
    const [offers, setOffers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);

    // For creating offer
    const [eligibleCandidates, setEligibleCandidates] = useState([]);
    const [newOffer, setNewOffer] = useState({
        application_id: '',
        annual_salary: '',
        joining_date: '',
        notes: ''
    });

    useEffect(() => {
        fetchOffers();
    }, []);

    const fetchOffers = async () => {
        try {
            const data = await getRecruiterOffers();
            setOffers(data);
        } catch (error) {
            console.error('Error fetching offers:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchEligibleCandidates = async () => {
        // Fetch all jobs, then all candidates for each job? 
        // This is heavy but necessary if we don't have a global "get all my candidates" endpoint.
        // Optimization: backend could provide this.
        // For now, let's just fetch jobs and loop.
        try {
            const jobs = await getRecruiterJobs();
            let allCandidates = [];
            for (const job of jobs) {
                const candidates = await getJobCandidates(job.id);
                // Filter for those ready for offer (e.g. interviewed)
                // Or just show all? Usually 'interviewed' is best.
                const eligible = candidates.filter(c =>
                    c.status === 'selected' ||
                    c.status === 'interviewed' ||
                    c.status === 'screening' ||
                    c.status === 'offer_released' // to allow re-sending or editing? Or just viewing.
                );
                allCandidates = [...allCandidates, ...eligible.map(c => ({ ...c, job_title: job.job_title }))];
            }
            setEligibleCandidates(allCandidates);
        } catch (error) {
            console.error('Error fetching candidates:', error);
        }
    };

    const openCreateModal = () => {
        fetchEligibleCandidates();
        setShowModal(true);
    };

    const handleCreateOffer = async (e) => {
        e.preventDefault();
        try {
            await createOffer({
                ...newOffer,
                application_id: parseInt(newOffer.application_id),
                joining_date: newOffer.joining_date ? `${newOffer.joining_date}T09:00:00` : null
            });
            setShowModal(false);
            fetchOffers();
            alert('Offer released successfully!');
            setNewOffer({ application_id: '', annual_salary: '', joining_date: '', notes: '' });
        } catch (error) {
            console.error('Error creating offer:', error);
            let errorMessage = error.response?.data?.detail
                || error.message
                || "Unknown error";

            // Handle Pydantic Validation Error Array
            if (Array.isArray(errorMessage)) {
                errorMessage = errorMessage.map(err => {
                    const field = err.loc ? err.loc[err.loc.length - 1] : 'Field';
                    return `${field}: ${err.msg}`;
                }).join('\n');
            } else if (typeof errorMessage === 'object') {
                errorMessage = JSON.stringify(errorMessage, null, 2);
            }

            alert('Failed to create offer:\n' + errorMessage);
        }
    };

    const handleDeleteOffer = async (offerId) => {
        if (!window.confirm("Are you sure you want to revoke this offer?")) return;
        try {
            await deleteRecruiterOffer(offerId);
            setOffers(offers.filter(o => o.id !== offerId));
            alert("Offer revoked successfully");
        } catch (error) {
            console.error("Error deleting offer:", error);
            alert("Failed to delete offer");
        }
    };

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h1 style={{ fontSize: '24px', fontWeight: 'bold' }}>Offer Management</h1>
                <button
                    onClick={openCreateModal}
                    style={{ backgroundColor: '#10b981', color: 'white', padding: '10px 20px', borderRadius: '6px', border: 'none', cursor: 'pointer' }}
                >
                    + Release New Offer
                </button>
            </div>

            {loading ? <p>Loading offers...</p> : (
                <div style={{ display: 'grid', gap: '16px' }}>
                    {offers.length > 0 ? offers.map(offer => (
                        <div key={offer.id} style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <h3 style={{ margin: 0, fontSize: '18px' }}>Offer for {offer.student_name}</h3>
                                <span style={{ backgroundColor: '#ecfdf5', color: '#047857', padding: '4px 8px', borderRadius: '999px', fontSize: '12px' }}>
                                    {offer.status.toUpperCase()}
                                </span>
                            </div>
                            <p style={{ color: '#6b7280', margin: '4px 0' }}>Role: {offer.job_title}</p>
                            <p style={{ fontWeight: '500', marginTop: '8px' }}>Salary: {offer.annual_salary}</p>
                            <p style={{ fontSize: '14px', color: '#6b7280' }}>Joining: {new Date(offer.joining_date).toLocaleDateString()}</p>

                            <div style={{ marginTop: '12px', textAlign: 'right' }}>
                                <button
                                    onClick={() => handleDeleteOffer(offer.id)}
                                    style={{ color: '#ef4444', backgroundColor: '#fee2e2', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px' }}
                                >
                                    Delete / Revoke
                                </button>
                            </div>
                        </div>
                    )) : (
                        <p style={{ color: '#6b7280', textAlign: 'center', padding: '40px' }}>No offers released yet.</p>
                    )}
                </div>
            )}

            {/* Create Offer Modal */}
            {showModal && (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ backgroundColor: 'white', padding: '24px', borderRadius: '12px', width: '500px', maxHeight: '90vh', overflowY: 'auto' }}>
                        <h2 style={{ marginTop: 0 }}>Release Offer</h2>
                        <form onSubmit={handleCreateOffer}>
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '8px' }}>Candidate</label>
                                <select
                                    style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #d1d5db' }}
                                    value={newOffer.application_id}
                                    onChange={e => setNewOffer({ ...newOffer, application_id: e.target.value })}
                                    required
                                >
                                    <option value="">Select Candidate</option>
                                    {eligibleCandidates.map(c => (
                                        <option key={c.application_id} value={c.application_id}>
                                            {c.student_name} - {c.job_title}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '8px' }}>Annual Salary / CTC</label>
                                <input
                                    style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #d1d5db' }}
                                    value={newOffer.annual_salary}
                                    onChange={e => setNewOffer({ ...newOffer, annual_salary: e.target.value })}
                                    required
                                    placeholder="e.g. 12 LPA"
                                />
                            </div>
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '8px' }}>Joining Date</label>
                                <input
                                    type="date"
                                    style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #d1d5db' }}
                                    value={newOffer.joining_date}
                                    onChange={e => setNewOffer({ ...newOffer, joining_date: e.target.value })}
                                    required
                                />
                            </div>
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '8px' }}>Notes</label>
                                <textarea
                                    style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #d1d5db' }}
                                    value={newOffer.notes}
                                    onChange={e => setNewOffer({ ...newOffer, notes: e.target.value })}
                                />
                            </div>
                            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                                <button type="button" onClick={() => setShowModal(false)} style={{ padding: '8px 16px', background: 'none', border: '1px solid #d1d5db', borderRadius: '4px', cursor: 'pointer' }}>Cancel</button>
                                <button type="submit" style={{ padding: '8px 16px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Release Offer</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default OfferManagementPage;
