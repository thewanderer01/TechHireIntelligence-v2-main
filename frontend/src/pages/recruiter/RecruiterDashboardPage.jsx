import React, { useState, useEffect } from 'react';
import { getRecruiterDashboard } from '../../api';

const RecruiterDashboardPage = () => {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        fetchStats();
    }, []);

    const fetchStats = async () => {
        try {
            const data = await getRecruiterDashboard();
            setStats(data);
        } catch (err) {
            console.error('Error fetching dashboard stats:', err);
            setError('Failed to load dashboard statistics.');
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <div style={{ padding: '20px' }}>Loading dashboard...</div>;
    if (error) return <div style={{ padding: '20px', color: 'red' }}>{error}</div>;

    const cards = [
        { title: 'Active Jobs', value: stats?.active_jobs || 0, color: '#3b82f6', icon: '💼' },
        { title: 'Total Candidates', value: stats?.total_candidates || 0, color: '#8b5cf6', icon: '👥' },
        { title: 'Upcoming Interviews', value: stats?.upcoming_interviews || 0, color: '#f59e0b', icon: '📅' },
        { title: 'Offers Released', value: stats?.offers_released || 0, color: '#10b981', icon: '📜' },
    ];

    return (
        <div>
            <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '24px', color: '#111827' }}>
                Recruiter Dashboard
            </h1>

            {/* Stats Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '24px', marginBottom: '32px' }}>
                {cards.map((card, index) => (
                    <div key={index} style={{
                        backgroundColor: 'white',
                        padding: '24px',
                        borderRadius: '12px',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                        borderLeft: `5px solid ${card.color}`,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                    }}>
                        <div>
                            <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '4px' }}>{card.title}</p>
                            <h3 style={{ fontSize: '28px', fontWeight: 'bold', margin: '0', color: '#111827' }}>{card.value}</h3>
                        </div>
                        <div style={{ fontSize: '32px', opacity: 0.8 }}>{card.icon}</div>
                    </div>
                ))}
            </div>

            {/* Recent Activity */}
            <div style={{ backgroundColor: 'white', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '16px', color: '#111827' }}>Recent Activity</h2>

                {stats?.recent_activity?.length > 0 ? (
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ borderBottom: '1px solid #e5e7eb', textAlign: 'left' }}>
                                <th style={{ padding: '12px', color: '#4b5563', fontSize: '14px' }}>Candidate</th>
                                <th style={{ padding: '12px', color: '#4b5563', fontSize: '14px' }}>Job</th>
                                <th style={{ padding: '12px', color: '#4b5563', fontSize: '14px' }}>Status</th>
                                <th style={{ padding: '12px', color: '#4b5563', fontSize: '14px' }}>Date</th>
                            </tr>
                        </thead>
                        <tbody>
                            {stats.recent_activity.map((activity) => (
                                <tr key={activity.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                                    <td style={{ padding: '12px', fontWeight: '500' }}>{activity.student_name}</td>
                                    <td style={{ padding: '12px' }}>{activity.job_title}</td>
                                    <td style={{ padding: '12px' }}>
                                        <span style={{
                                            padding: '4px 8px',
                                            borderRadius: '999px',
                                            fontSize: '12px',
                                            fontWeight: '500',
                                            backgroundColor: activity.status === 'hired' ? '#d1fae5' : '#e0f2fe',
                                            color: activity.status === 'hired' ? '#065f46' : '#075985'
                                        }}>
                                            {activity.status.replace('_', ' ')}
                                        </span>
                                    </td>
                                    <td style={{ padding: '12px', color: '#6b7280', fontSize: '14px' }}>
                                        {new Date(activity.applied_at).toLocaleDateString()}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <p style={{ color: '#6b7280', textAlign: 'center', padding: '20px' }}>No recent activity found.</p>
                )}
            </div>
        </div>
    );
};

export default RecruiterDashboardPage;
