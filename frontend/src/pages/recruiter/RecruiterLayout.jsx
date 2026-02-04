import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import RecruiterProfileMenu from '../../components/recruiter/RecruiterProfileMenu';

const RecruiterLayout = () => {
    const navigate = useNavigate();


    const navItems = [
        { path: '/recruiter/dashboard', label: '📊 Dashboard' },
        { path: '/recruiter/jobs', label: '💼 Jobs' },
        { path: '/recruiter/candidates', label: '👥 Candidates' },
        { path: '/recruiter/interviews', label: '📅 Interviews' },
        { path: '/recruiter/question-bank', label: '📖 Question Bank' },
        { path: '/recruiter/offers', label: '📜 Offers' },
    ];

    return (
        <div style={{ display: 'flex', minHeight: 'calc(100vh - 100px)', backgroundColor: '#f3f4f6' }}>
            {/* Sidebar */}
            <div style={{
                width: '250px',
                backgroundColor: '#ffffff',
                borderRight: '1px solid #e5e7eb',
                padding: '24px 0',
                display: 'flex',
                flexDirection: 'column'
            }}>
                <div style={{ padding: '0 24px 24px', borderBottom: '1px solid #e5e7eb', marginBottom: '16px' }}>
                    <h2 style={{ fontSize: '18px', fontWeight: 'bold', color: '#111827', margin: 0 }}>Recruiter Panel</h2>
                    <p style={{ fontSize: '12px', color: '#6b7280', margin: '4px 0 0' }}>Manage hiring pipeline</p>
                </div>

                <nav style={{ flex: 1 }}>
                    {navItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            style={({ isActive }) => ({
                                display: 'block',
                                padding: '12px 24px',
                                color: isActive ? '#2563eb' : '#4b5563',
                                backgroundColor: isActive ? '#eff6ff' : 'transparent',
                                borderRight: isActive ? '3px solid #2563eb' : '3px solid transparent',
                                textDecoration: 'none',
                                fontWeight: isActive ? '600' : '500',
                                transition: 'all 0.2s'
                            })}
                        >
                            {item.label}
                        </NavLink>
                    ))}
                </nav>
            </div>

            {/* Main Content Area */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                {/* Top Header */}
                <div style={{
                    height: '64px',
                    backgroundColor: '#ffffff',
                    borderBottom: '1px solid #e5e7eb',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    padding: '0 32px'
                }}>
                    <RecruiterProfileMenu />
                </div>

                {/* Page Content */}
                <div style={{ flex: 1, padding: '32px', overflowY: 'auto' }}>
                    <Outlet />
                </div>
            </div>
        </div >
    );
};

export default RecruiterLayout;
