import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import authService from '../services/authService';
import kycService from '../services/kycService';
import documentService from '../services/documentService';
import Step2PersonalDetails from '../setup-steps/Step2PersonalDetails';
import Step3KYC from '../setup-steps/Step3KYC';
import '../styles/Dashboard.css';

// Returns a human-friendly first name — avoids showing phone numbers or auto-generated handles
const getDisplayName = (userData, user) => {
  if (userData?.first_name) return userData.first_name;
  const u = userData?.username || user?.username || '';
  // Skip phone numbers (+91xxxxxxxxxx or 10-digit) and auto-generated handles (user_xxxxx)
  if (u && !/^(\+?\d{6,}|user_\w+)$/.test(u)) return u;
  return 'Investor';
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState(null);
  const [kycData, setKycData] = useState(null);
  const [pendingESignCount, setPendingESignCount] = useState(0);
  const [activeSection, setActiveSection] = useState(null);

  useEffect(() => { fetchAll(); }, []);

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
        if (esignRes.success) setPendingESignCount(esignRes.data.filter(r => r.status !== 'signed').length);
      } catch { /* non-critical */ }
    } catch {
      toast.error('Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const handleSectionComplete = async () => {
    setActiveSection(null);
    await fetchAll();
    toast.success('Updated successfully.');
  };

  // ── Derived state ─────────────────────────────────────────────
  const profileComplete    = userData?.profile_completed || false;
  const aadhaarLocked      = kycData?.aadhaar_locked || false;
  const aadhaarSubmitted   = !!(kycData?.aadhaar_review_status && kycData.aadhaar_review_status !== 'not_started');
  const panLocked          = kycData?.pan_locked || false;
  const panSubmitted       = !!(kycData?.pan_review_status && kycData.pan_review_status !== 'not_started');
  const fullyVerified      = profileComplete && aadhaarLocked && panLocked;

  const displayName = getDisplayName(userData, user);

  // Legal full name or assembled first + last
  const legalName = userData?.legal_full_name ||
    [userData?.first_name, userData?.middle_name, userData?.last_name].filter(Boolean).join(' ') || '';

  // Per-module status config
  const aadhaarStatus = (() => {
    if (aadhaarLocked) return { label: 'Approved', variant: 'done' };
    const s = kycData?.aadhaar_review_status;
    if (s === 'submitted' || s === 'verified_unlocked') return { label: 'Under Review', variant: 'review' };
    if (s === 'rejected')    return { label: 'Rejected',    variant: 'rejected' };
    if (s === 'needs_retry') return { label: 'Retry Required', variant: 'retry' };
    return null;
  })();

  const panStatus = (() => {
    if (panLocked) return { label: 'Approved', variant: 'done' };
    const s = kycData?.pan_review_status;
    if (s === 'submitted' || s === 'verified_unlocked') return { label: 'Under Review', variant: 'review' };
    if (s === 'rejected')    return { label: 'Rejected',    variant: 'rejected' };
    if (s === 'needs_retry') return { label: 'Retry Required', variant: 'retry' };
    return null;
  })();

  // Module definitions
  const modules = [
    {
      id: 'profile',
      title: 'Identity & Profile',
      state: profileComplete ? 'done' : 'action',
      desc: profileComplete
        ? legalName || userData?.email || 'Profile complete'
        : 'Legal name, date of birth, and contact details',
      sub: profileComplete ? userData?.email : null,
      cta: profileComplete ? 'View / Edit' : 'Complete Profile',
      locked: false,
    },
    {
      id: 'aadhaar',
      title: 'Aadhaar Verification',
      state: aadhaarLocked ? 'done' : aadhaarSubmitted ? (kycData?.aadhaar_review_status === 'rejected' ? 'rejected' : kycData?.aadhaar_review_status === 'needs_retry' ? 'retry' : 'review') : 'pending',
      desc: aadhaarLocked
        ? kycData?.aadhaar_name || 'Identity confirmed via DigiLocker'
        : aadhaarSubmitted
          ? kycData?.aadhaar_name ? `${kycData.aadhaar_name} · submitted` : 'Submitted for admin review'
          : profileComplete
            ? 'Verify your identity via Aadhaar DigiLocker'
            : 'Complete your profile to unlock this step',
      statusBadge: aadhaarStatus,
      cta: aadhaarLocked
        ? 'View Details'
        : aadhaarSubmitted
          ? 'Reverify Aadhaar'
          : 'Start Aadhaar Verification',
      locked: !profileComplete,
    },
    {
      id: 'pan',
      title: 'PAN Verification',
      state: panLocked ? 'done' : panSubmitted ? (kycData?.pan_review_status === 'rejected' ? 'rejected' : kycData?.pan_review_status === 'needs_retry' ? 'retry' : 'review') : 'pending',
      desc: panLocked
        ? kycData?.pan_number ? `PAN ···${kycData.pan_number.slice(-4)} confirmed` : 'PAN confirmed'
        : panSubmitted
          ? kycData?.pan_name ? `${kycData.pan_name} · submitted` : 'Submitted for admin review'
          : profileComplete
            ? 'Link your PAN for investment and tax compliance'
            : 'Complete your profile to unlock this step',
      statusBadge: panStatus,
      cta: panLocked
        ? 'View Details'
        : panSubmitted
          ? 'Reverify PAN'
          : 'Submit PAN',
      locked: !profileComplete,
    },
    {
      id: 'documents',
      title: 'Documents',
      state: pendingESignCount > 0 ? 'action' : 'done',
      desc: pendingESignCount > 0
        ? `${pendingESignCount} document${pendingESignCount > 1 ? 's' : ''} awaiting your signature`
        : 'No pending signatures',
      cta: pendingESignCount > 0 ? 'Review & Sign' : 'View Documents',
      locked: false,
      action: () => navigate('/documents'),
    },
  ];

  const stateCfg = {
    done:     { dot: '#10b981', chipLabel: 'Complete',      chipClass: 'chip-done' },
    review:   { dot: '#f59e0b', chipLabel: 'Under Review',  chipClass: 'chip-review' },
    pending:  { dot: '#9ca3af', chipLabel: 'Pending',       chipClass: 'chip-pending' },
    action:   { dot: '#ef4444', chipLabel: 'Needs Action',  chipClass: 'chip-action' },
    rejected: { dot: '#dc2626', chipLabel: 'Rejected',      chipClass: 'chip-rejected' },
    retry:    { dot: '#ea580c', chipLabel: 'Retry Required',chipClass: 'chip-retry' },
  };

  return (
    <div className="dashboard-page">
      <div className="dashboard-container">

        {/* ── Account Header ── */}
        <div className="dash-account-header">
          <div className="dash-header-text">
            <p className="dash-eyebrow">Account Overview</p>
            <h1 className="dash-name">
              {loading ? <span className="dash-name-placeholder" /> : displayName}
            </h1>
            {!loading && (
              <p className="dash-subtitle">
                {fullyVerified
                  ? 'Your account is fully verified and active.'
                  : 'Review and complete your account details to activate investment access.'}
              </p>
            )}
          </div>
          {!loading && profileComplete && (
            <div className="dash-header-actions">
              <button className="btn-dash-outline" onClick={() => navigate('/properties')}>
                Explore Properties
              </button>
              <button className="btn-dash-primary" onClick={() => navigate('/portfolio')}>
                Portfolio
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="dash-loading">
            <div className="dash-loading-track">
              <div className="dash-loading-bar" />
            </div>
            <p>Loading your account…</p>
          </div>
        ) : (
          <>
            {/* ── Account Widget Cards ── */}
            <div className="account-widgets">
              {modules.map(mod => {
                const cfg = stateCfg[mod.state] || stateCfg.pending;
                const isActive = activeSection === mod.id;
                const chip = mod.statusBadge
                  ? { label: mod.statusBadge.label, cls: `chip-${mod.statusBadge.variant}` }
                  : { label: cfg.chipLabel, cls: cfg.chipClass };
                return (
                  <div
                    key={mod.id}
                    className={`account-widget${mod.locked ? ' widget-locked' : ''}${isActive ? ' widget-active' : ''} widget-state-${mod.state}`}
                  >
                    {/* Top row: title + chip */}
                    <div className="widget-top">
                      <span className="widget-title">{mod.title}</span>
                      <span className={`module-chip ${chip.cls}`}>{chip.label}</span>
                    </div>

                    {/* Body: description + sub */}
                    <div className="widget-body">
                      <p className="widget-desc">{mod.desc}</p>
                      {mod.sub && <p className="widget-sub">{mod.sub}</p>}
                    </div>

                    {/* Bottom: status dot line + action */}
                    <div className="widget-footer">
                      <span className="widget-dot" style={{ background: cfg.dot }} />
                      {mod.locked ? (
                        <span className="widget-locked-hint">Complete profile first</span>
                      ) : (
                        <button
                          className={`btn-widget${isActive ? ' btn-widget-close' : ''}`}
                          onClick={mod.action
                            ? mod.action
                            : () => setActiveSection(isActive ? null : mod.id)
                          }
                        >
                          {isActive ? 'Close' : mod.cta}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ── Inline Panel — Profile ── */}
            {activeSection === 'profile' && (
              <div className="inline-section-panel">
                <div className="inline-section-header">
                  <div>
                    <h3>Profile Details</h3>
                    <p className="inline-section-sub">Legal identity and contact information</p>
                  </div>
                  <button className="btn-close-section" onClick={() => setActiveSection(null)} aria-label="Close">×</button>
                </div>
                <Step2PersonalDetails
                  onNext={handleSectionComplete}
                  onPrevious={() => setActiveSection(null)}
                />
              </div>
            )}

            {/* ── Inline Panel — Aadhaar / PAN ── */}
            {(activeSection === 'aadhaar' || activeSection === 'pan') && (
              <div className="inline-section-panel">
                <div className="inline-section-header">
                  <div>
                    <h3>{activeSection === 'aadhaar' ? 'Aadhaar Verification' : 'PAN Verification'}</h3>
                    <p className="inline-section-sub">
                      {activeSection === 'aadhaar'
                        ? 'Identity verification via DigiLocker (Surepass)'
                        : 'PAN linkage for regulatory compliance'}
                    </p>
                  </div>
                  <button className="btn-close-section" onClick={() => setActiveSection(null)} aria-label="Close">×</button>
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
          </>
        )}

        {/* ── Platform Stats ── */}
        <div className="dash-stats-row">
          {[
            { label: 'Investments Completed', value: '500+' },
            { label: 'Active Investors',       value: '10K+' },
            { label: 'Capital Deployed',       value: '₹50 Cr+' },
            { label: 'Target Returns',         value: '12–15% p.a.' },
          ].map(stat => (
            <div key={stat.label} className="dash-stat">
              <span className="dash-stat-value">{stat.value}</span>
              <span className="dash-stat-label">{stat.label}</span>
            </div>
          ))}
        </div>

      </div>
    </div>
  );
};

export default Dashboard;
