import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import authService from '../services/authService';
import kycService from '../services/kycService';
import documentService from '../services/documentService';
import Step2PersonalDetails from '../setup-steps/Step2PersonalDetails';
import Step3KYC from '../setup-steps/Step3KYC';
import '../styles/Dashboard.css';

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState(null);
  const [kycData, setKycData] = useState(null);
  const [pendingESignCount, setPendingESignCount] = useState(0);
  const [activeSection, setActiveSection] = useState(null); // 'profile' | 'aadhaar' | 'pan' | null

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [profileRes, kycRes] = await Promise.allSettled([
        authService.getCurrentUser(),
        kycService.getKYCStatus(),
      ]);
      if (profileRes.status === 'fulfilled') setUserData(profileRes.value);
      if (kycRes.status === 'fulfilled' && kycRes.value?.success) setKycData(kycRes.value.data);

      try {
        const esignRes = await documentService.getMyESignRequests();
        if (esignRes.success) {
          setPendingESignCount(esignRes.data.filter(r => r.status !== 'signed').length);
        }
      } catch { /* non-critical */ }
    } catch (error) {
      console.error('Failed to load dashboard:', error);
      toast.error('Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const handleSectionComplete = async () => {
    setActiveSection(null);
    await fetchAll();
    toast.success('Updated successfully!');
  };

  const profileComplete = userData?.profile_completed || false;
  const aadhaarVerified = kycData?.aadhaar_verified || false;
  const panVerified = kycData?.pan_verified || false;
  const fullyVerified = profileComplete && aadhaarVerified && panVerified;

  const STATUS = {
    completed: { label: 'Completed', color: '#10b981', bg: '#d1fae5', icon: '✓' },
    pending:   { label: 'Pending',   color: '#f59e0b', bg: '#fef3c7', icon: '○' },
    action:    { label: 'Needs Action', color: '#ef4444', bg: '#fee2e2', icon: '!' },
  };

  const cards = [
    {
      id: 'profile',
      title: 'Profile',
      desc: profileComplete ? 'Your profile is complete' : 'Add personal details to get started',
      state: profileComplete ? 'completed' : 'action',
      cta: 'Complete Profile',
      helpText: 'Required to start investing',
      locked: false,
    },
    {
      id: 'aadhaar',
      title: 'Aadhaar',
      desc: aadhaarVerified
        ? 'Identity verified via DigiLocker'
        : profileComplete
          ? 'Verify your Aadhaar via DigiLocker'
          : 'Complete your profile first',
      state: aadhaarVerified ? 'completed' : 'pending',
      cta: 'Verify with DigiLocker',
      helpText: 'Required for KYC compliance',
      locked: !profileComplete,
    },
    {
      id: 'pan',
      title: 'PAN',
      desc: panVerified
        ? 'PAN verified successfully'
        : profileComplete
          ? 'Verify your PAN card'
          : 'Complete your profile first',
      state: panVerified ? 'completed' : 'pending',
      cta: 'Verify PAN',
      helpText: 'Required for investments',
      locked: !profileComplete,
    },
    {
      id: 'documents',
      title: 'Documents',
      desc: pendingESignCount > 0
        ? `${pendingESignCount} document(s) pending your signature`
        : 'No pending signatures',
      state: pendingESignCount > 0 ? 'action' : 'completed',
      cta: pendingESignCount > 0 ? 'Review & Sign' : 'View Documents',
      helpText: null,
      locked: false,
      action: () => navigate('/documents'),
    },
  ];

  return (
    <div className="dashboard-page">
      <div className="dashboard-container">
        <div className="dashboard-hero-single">
          <div className="hero-content-dash">
            <h1>
              Welcome back,{' '}
              <span className="name-highlight">{userData?.username || user?.username || 'User'}</span>
            </h1>
            <p className="hero-subtitle">
              {fullyVerified
                ? 'Your account is fully verified. Start investing today.'
                : 'Complete the steps below to unlock all features and start investing.'}
            </p>

            {loading ? (
              <div className="loading-state-dash">
                <div className="loading-spinner">Loading your profile...</div>
              </div>
            ) : (
              <>
                {/* Readiness Cards */}
                <div className="readiness-grid">
                  {cards.map(card => {
                    const s = STATUS[card.state];
                    const isActive = activeSection === card.id;
                    const isCompleted = card.state === 'completed';
                    return (
                      <div
                        key={card.id}
                        className={`readiness-card${isCompleted ? ' card-completed' : ''}${isActive ? ' card-active' : ''}${card.locked ? ' card-locked' : ''}`}
                      >
                        <div className="rc-status-icon" style={{ color: s.color, background: s.bg }}>
                          {s.icon}
                        </div>
                        <div className="rc-body">
                          <div className="rc-title-row">
                            <h3 className="rc-title">{card.title}</h3>
                            <span className="rc-chip" style={{ color: s.color, background: s.bg }}>
                              {s.label}
                            </span>
                          </div>
                          <p className="rc-desc">{card.desc}</p>
                        </div>
                        {!isCompleted && (
                          <button
                            className="rc-cta"
                            disabled={card.locked}
                            title={card.locked ? 'Complete your profile first' : (card.helpText || '')}
                            onClick={card.action
                              ? card.action
                              : () => setActiveSection(isActive ? null : card.id)
                            }
                          >
                            {isActive ? 'Close ×' : card.cta}
                          </button>
                        )}
                        {isCompleted && card.id === 'documents' && (
                          <button className="rc-cta rc-cta-ghost" onClick={() => navigate('/documents')}>
                            View Documents
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Inline section panel — Profile */}
                {activeSection === 'profile' && (
                  <div className="inline-section-panel">
                    <div className="inline-section-header">
                      <h3>Complete Your Profile</h3>
                      <button className="btn-close-section" onClick={() => setActiveSection(null)}>×</button>
                    </div>
                    <Step2PersonalDetails
                      onNext={handleSectionComplete}
                      onPrevious={() => setActiveSection(null)}
                    />
                  </div>
                )}

                {/* Inline section panel — Aadhaar or PAN */}
                {(activeSection === 'aadhaar' || activeSection === 'pan') && (
                  <div className="inline-section-panel">
                    <div className="inline-section-header">
                      <h3>{activeSection === 'aadhaar' ? 'Verify Aadhaar' : 'Verify PAN'}</h3>
                      <button className="btn-close-section" onClick={() => setActiveSection(null)}>×</button>
                    </div>
                    <Step3KYC
                      key={activeSection}
                      initialSubStep={activeSection === 'pan' ? 2 : 1}
                      singleStep={true}
                      onNext={handleSectionComplete}
                      onPrevious={() => setActiveSection(null)}
                    />
                  </div>
                )}

                {/* Quick action buttons */}
                {profileComplete && (
                  <div className="dashboard-actions">
                    <button className="btn-primary-dash" onClick={() => navigate('/properties')}>
                      Explore Properties
                    </button>
                    <button className="btn-secondary-dash" onClick={() => navigate('/portfolio')}>
                      View Portfolio
                    </button>
                    <button className="btn-secondary-dash" onClick={() => navigate('/wallet')}>
                      My Wallet
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Quick Stats */}
        <div className="quick-stats">
          {[
            { label: 'Total Investments', value: '500+' },
            { label: 'Active Users', value: '10K+' },
            { label: 'Total Investment', value: '₹50 Cr+' },
            { label: 'Avg. Returns', value: '12-15%' },
          ].map(stat => (
            <div key={stat.label} className="stat-item">
              <div className="stat-info">
                <span className="stat-label">{stat.label}</span>
                <span className="stat-value">{stat.value}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
