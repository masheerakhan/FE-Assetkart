import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import adminService, { lockAadhaar, lockPAN } from '../../services/adminService';
import kycService from '../../services/kycService';
import StatusBadge from '../../components/admin/StatusBadge';
import ActionModal from '../../components/admin/ActionModal';
import '../../styles/admin/AdminKYC.css';

const AdminKYCDetail = () => {
  const { kycId } = useParams();
  const navigate = useNavigate();
  const [kyc, setKyc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showRawPayload, setShowRawPayload] = useState(false);
  
  // Modal states
  const [actionModal, setActionModal] = useState({
    isOpen: false,
    action: null,
    title: '',
    message: '',
    requireReason: false
  });
  const [actionLoading, setActionLoading] = useState(false);

  // Aadhaar lock action state
  const [aadhaarNote, setAadhaarNote] = useState('');
  const [aadhaarLockLoading, setAadhaarLockLoading] = useState(false);

  // PAN lock action state
  const [panNote, setPanNote] = useState('');
  const [panLockLoading, setPanLockLoading] = useState(false);

  useEffect(() => {
    fetchKYCDetail();
  }, [kycId]);

const fetchKYCDetail = async () => {
  setLoading(true);
  setError(null);
  
  try {
    const response = await adminService.getKYCDetail(kycId);
    
    console.log('🔍 Full API Response:', response);
    console.log('🔍 KYC Data:', response.data);
    console.log('🔍 Aadhaar Number:', response.data?.aadhaar_number);
    console.log('🔍 Account Number:', response.data?.account_number);
    
    if (response.success) {
      setKyc(response.data);
    } else {
      throw new Error(response.message || 'Failed to fetch KYC');
    }
  } catch (error) {
    console.error('❌ Error fetching KYC detail:', error);
    setError(error.message || 'Failed to load KYC details');
    toast.error('Failed to load KYC details');
  } finally {
    setLoading(false);
  }
};

  const openActionModal = (action) => {
    const modalConfig = {
      approve: {
        title: 'Approve KYC',
        message: `Are you sure you want to approve KYC for ${kyc.user?.username}? This will grant them full access to the platform.`,
        requireReason: false
      },
      reject: {
        title: 'Reject KYC',
        message: `Are you sure you want to reject KYC for ${kyc.user?.username}? Please provide a detailed reason.`,
        requireReason: true
      }
    };

    setActionModal({
      isOpen: true,
      action,
      ...modalConfig[action]
    });
  };

  const handleKYCAction = async (reason) => {
    setActionLoading(true);
    
    try {
      const response = await adminService.kycAction(
        kycId,
        actionModal.action,
        reason
      );

      if (response.success) {
        toast.success(response.message);
        setKyc(response.data); // Update with latest data
        setActionModal({ ...actionModal, isOpen: false });
      }
    } catch (error) {
      toast.error(error.message || 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAadhaarLockAction = async (action) => {
    setAadhaarLockLoading(true);
    try {
      const res = await lockAadhaar(kycId, action, aadhaarNote);
      if (res.data?.success) {
        toast.success(res.data.message || 'Aadhaar action applied.');
        setAadhaarNote('');
        await fetchKYCDetail();
      } else {
        toast.error(res.data?.message || 'Action failed.');
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Aadhaar action failed.');
    } finally {
      setAadhaarLockLoading(false);
    }
  };

  const handlePANLockAction = async (action) => {
    setPanLockLoading(true);
    try {
      const res = await lockPAN(kycId, action, panNote);
      if (res.data?.success) {
        toast.success(res.data.message || 'PAN action applied.');
        setPanNote('');
        await fetchKYCDetail();
      } else {
        toast.error(res.data?.message || 'Action failed.');
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || 'PAN action failed.');
    } finally {
      setPanLockLoading(false);
    }
  };

  const renderIcon = (iconName) => {
    const icons = {
      back: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M19 12H5M5 12L12 19M5 12L12 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
      check: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M9 11L12 14L22 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
      document: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M14 2V8H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
      bank: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M3 21H21M3 10H21M5 6L12 3L19 6M4 10V21M8 10V21M12 10V21M16 10V21M20 10V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      )
    };
    return icons[iconName] || null;
  };

  if (loading) {
    return (
      <div className="admin-loading">
        <div className="admin-loading-spinner">Loading KYC details...</div>
      </div>
    );
  }

  if (error || !kyc) {
    return (
      <div className="admin-error">
        <h3>Failed to Load KYC</h3>
        <p>{error}</p>
        <button className="btn-retry" onClick={fetchKYCDetail}>
          Retry
        </button>
      </div>
    );
  }

  const canApprove = kyc.status === 'pending' || kyc.status === 'under_review';

  return (
    <div className="admin-kyc-detail-page">
      {/* Header */}
      <div className="detail-header">
        <button className="btn-back" onClick={() => navigate('/panel/kyc')}>
          {renderIcon('back')}
          Back to KYC List
        </button>
        
        <div className="detail-actions">
          {canApprove && (
            <>
              <button 
                className="btn-action-detail btn-approve-large" 
                onClick={() => openActionModal('approve')}
              >
                ✓ Approve KYC
              </button>
              <button 
                className="btn-action-detail btn-reject-large" 
                onClick={() => openActionModal('reject')}
              >
                ✗ Reject KYC
              </button>
            </>
          )}
        </div>
      </div>

      {/* User Info Card */}
      <div className="detail-card">
        <div className="card-header">
          <div className="card-header-left">
            <div className="user-avatar-large">
              {kyc.user?.username?.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2>{kyc.user?.username || 'N/A'}</h2>
              <p className="user-id">KYC ID: #{kyc.id}</p>
              <p className="user-email">{kyc.user?.email || 'N/A'}</p>
            </div>
          </div>
          <div className="card-header-right">
            <StatusBadge status={kyc.status} />
          </div>
        </div>

        <div className="card-content">
          {/* KYC Status Overview */}
          <div className="info-section">
            <h3>
              <span className="section-icon">{renderIcon('check')}</span>
              KYC Status Overview
            </h3>
            <div className="kyc-checklist-detail">
              {/* Aadhaar — review-lock state */}
              {(() => {
                const s = kyc.aadhaar_review_status || 'not_started';
                const locked = kyc.aadhaar_locked;
                const cls = locked ? 'verified' : s === 'submitted' ? 'pending' : s === 'rejected' ? 'rejected' : s === 'needs_retry' ? 'warning' : 'pending';
                const icon = locked ? '✓' : s === 'rejected' ? '✗' : s === 'needs_retry' ? '⚠' : '○';
                const label = locked ? 'Approved & Locked' : s === 'submitted' ? 'Submitted — pending review' : s === 'rejected' ? 'Rejected' : s === 'needs_retry' ? 'Needs Retry' : s === 'verified_unlocked' ? 'Verified (unlocked)' : 'Not Started';
                return (
                  <div className={`kyc-check-item-detail ${cls}`}>
                    <span className="check-icon-detail">{icon}</span>
                    <div className="check-content">
                      <span className="check-label-detail">Aadhaar</span>
                      <span className="check-status">{label}</span>
                    </div>
                  </div>
                );
              })()}

              {/* PAN — review-lock state */}
              {(() => {
                const s = kyc.pan_review_status || 'not_started';
                const locked = kyc.pan_locked;
                const cls = locked ? 'verified' : s === 'submitted' ? 'pending' : s === 'rejected' ? 'rejected' : s === 'needs_retry' ? 'warning' : 'pending';
                const icon = locked ? '✓' : s === 'rejected' ? '✗' : s === 'needs_retry' ? '⚠' : '○';
                const label = locked ? 'Approved & Locked' : s === 'submitted' ? 'Submitted — pending review' : s === 'rejected' ? 'Rejected' : s === 'needs_retry' ? 'Needs Retry' : s === 'verified_unlocked' ? 'Verified (unlocked)' : 'Not Started';
                return (
                  <div className={`kyc-check-item-detail ${cls}`}>
                    <span className="check-icon-detail">{icon}</span>
                    <div className="check-content">
                      <span className="check-label-detail">PAN</span>
                      <span className="check-status">{label}</span>
                    </div>
                  </div>
                );
              })()}

              {/* Bank — boolean is fine, it's not a review-lock field */}
              <div className={`kyc-check-item-detail ${kyc.bank_verified ? 'verified' : 'optional'}`}>
                <span className="check-icon-detail">
                  {kyc.bank_verified ? '✓' : '○'}
                </span>
                <div className="check-content">
                  <span className="check-label-detail">Bank</span>
                  <span className="check-status">
                    {kyc.bank_verified ? 'Verified' : 'Optional'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* A. Profile Identity (declared by user) */}
          {kyc.profile_identity && (
            <div className="info-section">
              <h3>
                <span className="section-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><circle cx="12" cy="7" r="4" stroke="currentColor" strokeWidth="2"/></svg>
                </span>
                Profile Identity (Declared)
              </h3>
              <div className="info-grid-detail">
                <div className="info-item-detail">
                  <span className="info-label-detail">Legal Full Name</span>
                  <span className="info-value-detail">{kyc.profile_identity.legal_full_name || <em style={{color:'#f59e0b'}}>Not set</em>}</span>
                </div>
                <div className="info-item-detail">
                  <span className="info-label-detail">Date of Birth</span>
                  <span className="info-value-detail">
                    {kyc.profile_identity.date_of_birth
                      ? new Date(kyc.profile_identity.date_of_birth).toLocaleDateString('en-IN')
                      : <em style={{color:'#f59e0b'}}>Not set</em>}
                  </span>
                </div>
                {kyc.profile_identity.first_name && (
                  <div className="info-item-detail">
                    <span className="info-label-detail">First Name</span>
                    <span className="info-value-detail">{kyc.profile_identity.first_name}</span>
                  </div>
                )}
                {kyc.profile_identity.middle_name && (
                  <div className="info-item-detail">
                    <span className="info-label-detail">Middle Name</span>
                    <span className="info-value-detail">{kyc.profile_identity.middle_name}</span>
                  </div>
                )}
                {kyc.profile_identity.last_name && (
                  <div className="info-item-detail">
                    <span className="info-label-detail">Last Name</span>
                    <span className="info-value-detail">{kyc.profile_identity.last_name}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* B. Aadhaar Returned Identity */}
          {(kyc.aadhaar_verified || kyc.aadhaar_name) && (
            <div className="info-section">
              <h3>
                <span className="section-icon">{renderIcon('document')}</span>
                Aadhaar Returned Identity
              </h3>
              <div className="info-grid-detail">
                <div className="info-item-detail">
                  <span className="info-label-detail">Name (from Aadhaar)</span>
                  <span className="info-value-detail">{kyc.aadhaar_name || 'N/A'}</span>
                </div>
                <div className="info-item-detail">
                  <span className="info-label-detail">Date of Birth</span>
                  <span className="info-value-detail">
                    {kyc.aadhaar_dob
                      ? new Date(kyc.aadhaar_dob).toLocaleDateString('en-IN')
                      : 'N/A'}
                  </span>
                </div>
                <div className="info-item-detail">
                  <span className="info-label-detail">Gender</span>
                  <span className="info-value-detail">{kyc.aadhaar_gender || 'N/A'}</span>
                </div>
                <div className="info-item-detail">
                  <span className="info-label-detail">Aadhaar Last 4</span>
                  <span className="info-value-detail">
                    {kyc.aadhaar_number ? `XXXX XXXX ${kyc.aadhaar_number}` : 'N/A'}
                  </span>
                </div>
                <div className="info-item-detail full-width">
                  <span className="info-label-detail">Address</span>
                  <span className="info-value-detail">{kyc.aadhaar_address || 'N/A'}</span>
                </div>
              </div>
            </div>
          )}

          {/* C. Identity Match Results */}
          {(kyc.name_validation_status || kyc.dob_validation_status || kyc.name_match_score !== undefined) && (
            <div className="info-section">
              <h3>
                <span className="section-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M9 11l3 3L22 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                </span>
                Identity Match Results
              </h3>
              <div className="info-grid-detail">
                <div className="info-item-detail">
                  <span className="info-label-detail">Name Match</span>
                  <span className="info-value-detail">
                    <span style={{
                      padding: '2px 10px', borderRadius: 12, fontSize: '0.82rem', fontWeight: 600,
                      background: kyc.name_validation_status === 'passed' ? '#d1fae5' : kyc.name_validation_status === 'failed' ? '#fee2e2' : '#fef3c7',
                      color:      kyc.name_validation_status === 'passed' ? '#065f46' : kyc.name_validation_status === 'failed' ? '#991b1b' : '#92400e',
                    }}>
                      {kyc.name_validation_status === 'passed' ? '✓ Passed' : kyc.name_validation_status === 'failed' ? '✗ Failed' : kyc.name_validation_status || '—'}
                    </span>
                  </span>
                </div>
                <div className="info-item-detail">
                  <span className="info-label-detail">DOB Match</span>
                  <span className="info-value-detail">
                    <span style={{
                      padding: '2px 10px', borderRadius: 12, fontSize: '0.82rem', fontWeight: 600,
                      background: kyc.dob_validation_status === 'passed' ? '#d1fae5' : kyc.dob_validation_status === 'failed' ? '#fee2e2' : '#fef3c7',
                      color:      kyc.dob_validation_status === 'passed' ? '#065f46' : kyc.dob_validation_status === 'failed' ? '#991b1b' : '#92400e',
                    }}>
                      {kyc.dob_validation_status === 'passed' ? '✓ Passed' : kyc.dob_validation_status === 'failed' ? '✗ Failed' : kyc.dob_validation_status || '—'}
                    </span>
                  </span>
                </div>
                {kyc.name_match_score !== null && kyc.name_match_score !== undefined && (
                  <div className="info-item-detail">
                    <span className="info-label-detail">Name Match Score</span>
                    <span className="info-value-detail" style={{fontWeight:600}}>
                      {kyc.name_match_score}%
                    </span>
                  </div>
                )}
              </div>

              {kyc.validation_errors && Object.keys(kyc.validation_errors).length > 0 && (
                <div className="warning-section rejected" style={{marginTop:'0.75rem'}}>
                  <h4>⚠ Mismatch Details</h4>
                  {kyc.validation_errors.name_mismatch && (
                    <p>
                      <strong>Name:</strong> Profile <em>"{kyc.validation_errors.name_mismatch.profile_name}"</em> vs Aadhaar <em>"{kyc.validation_errors.name_mismatch.aadhaar_name}"</em>
                      {' '}(score: {(kyc.validation_errors.name_mismatch.score * 100).toFixed(0)}%)
                    </p>
                  )}
                  {kyc.validation_errors.dob_mismatch && (
                    <p>
                      <strong>DOB:</strong> Profile <em>{kyc.validation_errors.dob_mismatch.profile_dob}</em> vs Aadhaar <em>{kyc.validation_errors.dob_mismatch.aadhaar_dob}</em>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* D. Raw Provider Payload (collapsible) */}
          {kyc.sanitized_aadhaar_response && (
            <div className="info-section">
              <h3
                style={{cursor:'pointer', userSelect:'none'}}
                onClick={() => setShowRawPayload(v => !v)}
              >
                <span className="section-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><polyline points="16 18 22 12 16 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><polyline points="8 6 2 12 8 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                </span>
                Raw Provider Payload {showRawPayload ? '▲' : '▼'}
              </h3>
              {showRawPayload && (
                <pre style={{
                  background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8,
                  padding:'1rem', fontSize:'0.78rem', overflowX:'auto',
                  maxHeight:320, color:'#334155'
                }}>
                  {JSON.stringify(kyc.sanitized_aadhaar_response, null, 2)}
                </pre>
              )}
            </div>
          )}

          {/* PAN Details */}
          {(kyc.pan_name || kyc.pan_number || (kyc.pan_review_status && kyc.pan_review_status !== 'not_started')) && (
            <div className="info-section">
              <h3>
                <span className="section-icon">{renderIcon('document')}</span>
                PAN Details
              </h3>
              <div className="info-grid-detail">
                <div className="info-item-detail">
                  <span className="info-label-detail">PAN Number</span>
                  <span className="info-value-detail">{kyc.pan_number || 'N/A'}</span>
                </div>
                <div className="info-item-detail">
                  <span className="info-label-detail">Returned Name</span>
                  <span className="info-value-detail">{kyc.pan_name || 'N/A'}</span>
                </div>
                <div className="info-item-detail">
                  <span className="info-label-detail">Returned DOB</span>
                  <span className="info-value-detail">
                    {kyc.pan_dob
                      ? new Date(kyc.pan_dob).toLocaleDateString('en-IN')
                      : 'N/A'}
                  </span>
                </div>
                <div className="info-item-detail">
                  <span className="info-label-detail">Review Status</span>
                  <span className="info-value-detail">{kyc.pan_review_status || 'N/A'}</span>
                </div>
                <div className="info-item-detail">
                  <span className="info-label-detail">Locked State</span>
                  <span className="info-value-detail">{kyc.pan_locked ? 'Approved & Locked' : 'Unlocked'}</span>
                </div>
                <div className="info-item-detail full-width">
                  <span className="info-label-detail">Review Note</span>
                  <span className="info-value-detail">{kyc.pan_review_note || 'N/A'}</span>
                </div>
                {kyc.pan_aadhaar_linked !== null && kyc.pan_aadhaar_linked !== undefined && (
                  <div className="info-item-detail">
                    <span className="info-label-detail" style={{ color: '#9ca3af' }}>
                      Aadhaar Seeding
                      <span style={{ fontSize: '0.7rem', marginLeft: 4, fontWeight: 400 }}>(info only)</span>
                    </span>
                    <span className="info-value-detail" style={{ color: '#6b7280', fontSize: '0.82rem' }}>
                      {kyc.pan_aadhaar_linked ? 'Linked' : 'Not linked'}
                    </span>
                  </div>
                )}
              </div>

              {/* PAN Provider Match Evidence */}
              {kyc.pan_review_evidence && (
                <div style={{ marginTop: '0.75rem', padding: '10px 12px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                  <p style={{ fontSize: '0.75rem', fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 8px' }}>
                    PAN Verification Evidence
                  </p>
                  <div className="info-grid-detail">
                    {kyc.pan_review_evidence.pan_provider_status && (
                      <div className="info-item-detail">
                        <span className="info-label-detail">PAN Record Status</span>
                        <span className="info-value-detail">{kyc.pan_review_evidence.pan_provider_status}</span>
                      </div>
                    )}
                    {kyc.pan_review_evidence.name_status && (
                      <div className="info-item-detail">
                        <span className="info-label-detail">Name Match Result</span>
                        <span className="info-value-detail">
                          <span style={{
                            padding: '2px 10px', borderRadius: 12, fontSize: '0.82rem', fontWeight: 600,
                            background: kyc.pan_review_evidence.name_status === 'MATCHING' ? '#d1fae5' : '#fee2e2',
                            color:      kyc.pan_review_evidence.name_status === 'MATCHING' ? '#065f46' : '#991b1b',
                          }}>
                            {kyc.pan_review_evidence.name_status}
                          </span>
                        </span>
                      </div>
                    )}
                    {kyc.pan_review_evidence.dob_status && (
                      <div className="info-item-detail">
                        <span className="info-label-detail">DOB Match Result</span>
                        <span className="info-value-detail">
                          <span style={{
                            padding: '2px 10px', borderRadius: 12, fontSize: '0.82rem', fontWeight: 600,
                            background: kyc.pan_review_evidence.dob_status === 'MATCHING' ? '#d1fae5' : '#fee2e2',
                            color:      kyc.pan_review_evidence.dob_status === 'MATCHING' ? '#065f46' : '#991b1b',
                          }}>
                            {kyc.pan_review_evidence.dob_status}
                          </span>
                        </span>
                      </div>
                    )}
                    {kyc.pan_review_evidence.pan_type && (
                      <div className="info-item-detail">
                        <span className="info-label-detail">PAN Type</span>
                        <span className="info-value-detail">{kyc.pan_review_evidence.pan_type}</span>
                      </div>
                    )}
                    {kyc.pan_review_evidence.pan_name && (
                      <div className="info-item-detail">
                        <span className="info-label-detail">Returned Name</span>
                        <span className="info-value-detail">{kyc.pan_review_evidence.pan_name}</span>
                      </div>
                    )}
                    {kyc.pan_review_evidence.pan_dob && (
                      <div className="info-item-detail">
                        <span className="info-label-detail">Returned DOB</span>
                        <span className="info-value-detail">{kyc.pan_review_evidence.pan_dob}</span>
                      </div>
                    )}
                    {kyc.pan_review_evidence.aadhaar_seeding_status && (
                      <div className="info-item-detail">
                        <span className="info-label-detail" style={{ color: '#9ca3af' }}>
                          Aadhaar Seeding
                          <span style={{ fontSize: '0.7rem', marginLeft: 4, fontWeight: 400 }}>(info only)</span>
                        </span>
                        <span className="info-value-detail" style={{ color: '#6b7280', fontSize: '0.82rem' }}>{kyc.pan_review_evidence.aadhaar_seeding_status}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Bank Details */}
{kyc.bank_verified && (
  <div className="info-section">
    <h3>
      <span className="section-icon">{renderIcon('bank')}</span>
      Bank Details
    </h3>
    <div className="info-grid-detail">
      <div className="info-item-detail">
        <span className="info-label-detail">Account Holder Name</span>
        <span className="info-value-detail">{kyc.account_holder_name || 'N/A'}</span>
      </div>
      <div className="info-item-detail">
        <span className="info-label-detail">Account Number</span>
        <span className="info-value-detail">
          {kyc.account_number || 'N/A'}
        </span>
      </div>
      <div className="info-item-detail">
        <span className="info-label-detail">IFSC Code</span>
        <span className="info-value-detail">{kyc.ifsc_code || 'N/A'}</span>
      </div>
      <div className="info-item-detail">
        <span className="info-label-detail">Bank Name</span>
        <span className="info-value-detail">{kyc.bank_name || 'N/A'}</span>
      </div>
      <div className="info-item-detail">
        <span className="info-label-detail">Account Type</span>
        <span className="info-value-detail">{kyc.account_type || 'N/A'}</span>
      </div>
    </div>
  </div>
)}

          {/* Submission Details */}
          <div className="info-section">
            <h3>Submission Details</h3>
            <div className="info-grid-detail">
              <div className="info-item-detail">
                <span className="info-label-detail">Submitted On</span>
                <span className="info-value-detail">
                  {new Date(kyc.created_at).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="info-item-detail">
                <span className="info-label-detail">Last Updated</span>
                <span className="info-value-detail">
                  {new Date(kyc.updated_at).toLocaleString('en-IN')}
                </span>
              </div>
              {kyc.verified_at && (
                <div className="info-item-detail">
                  <span className="info-label-detail">Verified On</span>
                  <span className="info-value-detail">
                    {new Date(kyc.verified_at).toLocaleString('en-IN')}
                  </span>
                </div>
              )}
              {kyc.verified_by && (
                <div className="info-item-detail">
                  <span className="info-label-detail">Verified By</span>
                  <span className="info-value-detail">
                    {kyc.verified_by.username || 'N/A'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* ── AADHAAR ADMIN ACTIONS ── */}
          <div className="info-section">
            <h3>
              <span className="section-icon">{renderIcon('document')}</span>
              Aadhaar Admin Actions
            </h3>
            <div className="info-grid-detail" style={{ marginBottom: '0.75rem' }}>
              <div className="info-item-detail">
                <span className="info-label-detail">Review Status</span>
                <span className="info-value-detail" style={{ fontWeight: 600 }}>
                  {kyc.aadhaar_review_status || 'not_started'}
                </span>
              </div>
              <div className="info-item-detail">
                <span className="info-label-detail">Locked</span>
                <span className="info-value-detail">
                  {kyc.aadhaar_locked ? (
                    <span style={{ color: '#16a34a', fontWeight: 600 }}>Yes</span>
                  ) : (
                    <span style={{ color: '#6b7280' }}>No</span>
                  )}
                </span>
              </div>
              {kyc.aadhaar_locked_at && (
                <div className="info-item-detail">
                  <span className="info-label-detail">Locked At</span>
                  <span className="info-value-detail">
                    {new Date(kyc.aadhaar_locked_at).toLocaleString('en-IN')}
                  </span>
                </div>
              )}
              {kyc.aadhaar_locked_by_name && (
                <div className="info-item-detail">
                  <span className="info-label-detail">Locked By</span>
                  <span className="info-value-detail">{kyc.aadhaar_locked_by_name}</span>
                </div>
              )}
              {kyc.aadhaar_review_note && (
                <div className="info-item-detail full-width">
                  <span className="info-label-detail">Admin Note</span>
                  <span className="info-value-detail">{kyc.aadhaar_review_note}</span>
                </div>
              )}
            </div>
            <div className="form-group" style={{ marginBottom: '0.75rem' }}>
              <label style={{ fontWeight: 500, fontSize: '0.875rem' }}>Note (optional)</label>
              <textarea
                rows={2}
                placeholder="Add a note for this action..."
                value={aadhaarNote}
                onChange={(e) => setAadhaarNote(e.target.value)}
                style={{
                  width: '100%', padding: '8px', borderRadius: 6,
                  border: '1px solid #e2e8f0', fontSize: '0.875rem', resize: 'vertical',
                }}
                disabled={aadhaarLockLoading}
              />
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                className="btn-action-detail btn-approve-large"
                onClick={() => handleAadhaarLockAction('approve_lock')}
                disabled={aadhaarLockLoading || kyc.aadhaar_review_status === 'approved_locked'}
                title="Approve and permanently lock Aadhaar"
              >
                {aadhaarLockLoading ? '...' : 'Approve & Lock'}
              </button>
              <button
                className="btn-action-detail btn-reject-large"
                onClick={() => handleAadhaarLockAction('reject')}
                disabled={aadhaarLockLoading}
              >
                Reject
              </button>
              <button
                className="btn-action-detail"
                style={{ background: '#ea580c', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}
                onClick={() => handleAadhaarLockAction('needs_retry')}
                disabled={aadhaarLockLoading}
              >
                Needs Retry
              </button>
              {kyc.aadhaar_locked && (
                <button
                  className="btn-action-detail"
                  style={{ background: '#6b7280', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}
                  onClick={() => handleAadhaarLockAction('unlock')}
                  disabled={aadhaarLockLoading}
                >
                  Unlock
                </button>
              )}
            </div>
          </div>

          {/* ── PAN ADMIN ACTIONS ── */}
          <div className="info-section">
            <h3>
              <span className="section-icon">{renderIcon('document')}</span>
              PAN Admin Actions
            </h3>
            <div className="info-grid-detail" style={{ marginBottom: '0.75rem' }}>
              <div className="info-item-detail">
                <span className="info-label-detail">Review Status</span>
                <span className="info-value-detail" style={{ fontWeight: 600 }}>
                  {kyc.pan_review_status || 'not_started'}
                </span>
              </div>
              <div className="info-item-detail">
                <span className="info-label-detail">Locked</span>
                <span className="info-value-detail">
                  {kyc.pan_locked ? (
                    <span style={{ color: '#16a34a', fontWeight: 600 }}>Yes</span>
                  ) : (
                    <span style={{ color: '#6b7280' }}>No</span>
                  )}
                </span>
              </div>
              {kyc.pan_locked_at && (
                <div className="info-item-detail">
                  <span className="info-label-detail">Locked At</span>
                  <span className="info-value-detail">
                    {new Date(kyc.pan_locked_at).toLocaleString('en-IN')}
                  </span>
                </div>
              )}
              {kyc.pan_locked_by_name && (
                <div className="info-item-detail">
                  <span className="info-label-detail">Locked By</span>
                  <span className="info-value-detail">{kyc.pan_locked_by_name}</span>
                </div>
              )}
              {kyc.pan_review_note && (
                <div className="info-item-detail full-width">
                  <span className="info-label-detail">Admin Note</span>
                  <span className="info-value-detail">{kyc.pan_review_note}</span>
                </div>
              )}
            </div>
            <div className="form-group" style={{ marginBottom: '0.75rem' }}>
              <label style={{ fontWeight: 500, fontSize: '0.875rem' }}>Note (optional)</label>
              <textarea
                rows={2}
                placeholder="Add a note for this action..."
                value={panNote}
                onChange={(e) => setPanNote(e.target.value)}
                style={{
                  width: '100%', padding: '8px', borderRadius: 6,
                  border: '1px solid #e2e8f0', fontSize: '0.875rem', resize: 'vertical',
                }}
                disabled={panLockLoading}
              />
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                className="btn-action-detail btn-approve-large"
                onClick={() => handlePANLockAction('approve_lock')}
                disabled={panLockLoading || kyc.pan_review_status === 'approved_locked'}
                title="Approve and permanently lock PAN"
              >
                {panLockLoading ? '...' : 'Approve & Lock'}
              </button>
              <button
                className="btn-action-detail btn-reject-large"
                onClick={() => handlePANLockAction('reject')}
                disabled={panLockLoading}
              >
                Reject
              </button>
              <button
                className="btn-action-detail"
                style={{ background: '#ea580c', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}
                onClick={() => handlePANLockAction('needs_retry')}
                disabled={panLockLoading}
              >
                Needs Retry
              </button>
              {kyc.pan_locked && (
                <button
                  className="btn-action-detail"
                  style={{ background: '#6b7280', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}
                  onClick={() => handlePANLockAction('unlock')}
                  disabled={panLockLoading}
                >
                  Unlock
                </button>
              )}
            </div>
          </div>

          {/* Rejection Info */}
          {kyc.status === 'rejected' && kyc.rejection_reason && (
            <div className="warning-section rejected">
              <h4>⚠ KYC Rejected</h4>
              <p><strong>Reason:</strong> {kyc.rejection_reason}</p>
            </div>
          )}
        </div>
      </div>

      {/* Action Modal */}
      <ActionModal
        isOpen={actionModal.isOpen}
        onClose={() => setActionModal({ ...actionModal, isOpen: false })}
        onConfirm={handleKYCAction}
        title={actionModal.title}
        message={actionModal.message}
        requireReason={actionModal.requireReason}
        loading={actionLoading}
        confirmText={actionModal.action === 'approve' ? 'Approve' : 'Reject'}
        confirmColor={actionModal.action === 'approve' ? '#28a745' : '#dc3545'}
      />
    </div>
  );
};

export default AdminKYCDetail;
