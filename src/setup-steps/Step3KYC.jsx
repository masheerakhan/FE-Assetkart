import { useState, useRef, useEffect } from 'react';
import toast from 'react-hot-toast';
import kycService from '../services/kycService';

const Step3KYC = ({ onNext, onPrevious, initialSubStep = 1, singleStep = false }) => {
  const [subStep, setSubStep]             = useState(initialSubStep);
  const [loading, setLoading]             = useState(false);
  const [kycStatus, setKycStatus]         = useState(null);

  // Aadhaar DigiLocker state
  const [digilockerClientId, setDigilockerClientId] = useState(null);
  const [gatewayOpen, setGatewayOpen]               = useState(false);
  const [autoFinalizing, setAutoFinalizing]         = useState(false);
  const [gatewayUrl, setGatewayUrl]                 = useState(null);
  const [sessionFailed, setSessionFailed]           = useState(false);
  const [failureMessage, setFailureMessage]         = useState('');
  const [aadhaarNeedsReview, setAadhaarNeedsReview] = useState(false);
  const popupRef    = useRef(null);
  const pollRef     = useRef(null);
  const msgHandlerRef = useRef(null);

  // PAN state
  const [panNumber, setPanNumber] = useState('');

  useEffect(() => {
    kycService.getKYCStatus().then((res) => {
      if (res?.success && res?.data) setKycStatus(res.data);
    }).catch(() => {});
  }, []);

  useEffect(() => () => {
    if (pollRef.current) clearInterval(pollRef.current);
    if (msgHandlerRef.current) window.removeEventListener('message', msgHandlerRef.current);
  }, []);

  // ── Helpers ───────────────────────────────────────────────
  const stopPolling = () => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
  };
  const stopMsgListener = () => {
    if (msgHandlerRef.current) { window.removeEventListener('message', msgHandlerRef.current); msgHandlerRef.current = null; }
  };
  const clearAadhaarSession = () => {
    stopPolling();
    stopMsgListener();
    if (popupRef.current && !popupRef.current.closed) popupRef.current.close();
    popupRef.current = null;
    setGatewayOpen(false);
    setDigilockerClientId(null);
    setGatewayUrl(null);
    setAutoFinalizing(false);
  };

  // ── Aadhaar finalize ──────────────────────────────────────
  const runFinalize = async (clientId) => {
    setAutoFinalizing(true);
    try {
      const response = await kycService.finalizeDigiLocker(clientId);
      if (response.success) {
        kycService.getKYCStatus().then((res) => {
          if (res?.success && res?.data) setKycStatus(res.data);
        }).catch(() => {});

        if (response.needs_review) {
          clearAadhaarSession();
          setAadhaarNeedsReview(true);
          setFailureMessage(response.message || 'Your Aadhaar has been submitted for admin review.');
          toast(response.message || 'Submitted for admin review.', { icon: 'ℹ️', duration: 8000 });
        } else {
          toast.success('Aadhaar submitted successfully.');
          if (singleStep) { onNext(); } else { setSubStep(2); }
        }
        return;
      }

      clearAadhaarSession();
      const msg = response.message || 'Aadhaar verification failed. Please try again.';
      setFailureMessage(msg);
      setSessionFailed(true);
      toast.error(msg, { duration: 8000 });
    } catch (error) {
      clearAadhaarSession();
      const msg = error.message || error.error || 'Aadhaar verification failed.';
      setFailureMessage(msg);
      setSessionFailed(true);
      toast.error(msg, { duration: 8000 });
    } finally {
      setAutoFinalizing(false);
    }
  };

  const handleDigiLockerInit = async () => {
    if (popupRef.current && !popupRef.current.closed) popupRef.current.close();
    popupRef.current = null;
    stopPolling();
    stopMsgListener();
    setSessionFailed(false);
    setFailureMessage('');

    setLoading(true);
    try {
      const response = await kycService.initDigiLocker();
      if (!response.success) {
        toast.error(response.message || 'Failed to start DigiLocker.');
        return;
      }

      const { client_id, redirect_url } = response;
      setDigilockerClientId(client_id);
      setGatewayUrl(redirect_url);

      const popup = window.open(
        redirect_url,
        `digilocker_gateway_${client_id}`,
        'width=640,height=720,scrollbars=yes,resizable=yes,left=200,top=80'
      );

      if (!popup || popup.closed) {
        toast('Popup was blocked. Allow popups for this site, then click "Open DigiLocker" to retry.', {
          icon: '⚠️', duration: 6000,
        });
        setGatewayOpen(true);
        return;
      }

      popupRef.current = popup;
      setGatewayOpen(true);
      toast.success('Complete Aadhaar authorisation in the DigiLocker window.');

      const TRUSTED_ORIGINS = [
        'https://sandbox.surepass.io',
        'https://kyc-api.surepass.io',
        'https://app.surepass.io',
        'https://surepass.io',
        'https://digilocker.gov.in',
      ];

      const cleanup = () => {
        stopPolling();
        stopMsgListener();
        popupRef.current = null;
        setGatewayOpen(false);
      };

      const handleMessage = (event) => {
        if (!TRUSTED_ORIGINS.includes(event.origin)) return;
        const d = event.data || {};
        if (
          (d.type === 'DIGILOCKER_SUCCESS' ||
           d.type === 'SUREPASS_DIGILOCKER_SUCCESS' ||
           d.event === 'success') &&
          (!d.client_id || d.client_id === client_id)
        ) {
          cleanup();
          runFinalize(client_id);
        }
      };
      msgHandlerRef.current = handleMessage;
      window.addEventListener('message', handleMessage);

      pollRef.current = setInterval(() => {
        if (popup.closed) { cleanup(); runFinalize(client_id); }
      }, 800);

    } catch (error) {
      toast.error(error.message || error.error || 'Failed to initialise DigiLocker.');
    } finally {
      setLoading(false);
    }
  };

  const handleManualFinalize = async () => {
    if (!digilockerClientId) {
      toast.error('No active DigiLocker session. Please start a fresh attempt.');
      return;
    }
    stopPolling();
    stopMsgListener();
    await runFinalize(digilockerClientId);
  };

  const handleRestart = () => {
    clearAadhaarSession();
    setSessionFailed(false);
    setAadhaarNeedsReview(false);
    setFailureMessage('');
  };

  // ── PAN verify ────────────────────────────────────────────
  const handlePANVerify = async () => {
    if (!panNumber || panNumber.length !== 10) {
      toast.error('Please enter a valid 10-character PAN number');
      return;
    }
    setLoading(true);
    try {
      const response = await kycService.verifyPAN(panNumber);
      if (response.success) {
        toast.success('PAN submitted for review.');
        onNext();
      }
    } catch (error) {
      toast.error(error.message || 'PAN verification failed');
    } finally {
      setLoading(false);
    }
  };

  // ── Render helpers ────────────────────────────────────────

  // Compact status callout bar
  const StatusCallout = ({ variant, message, note }) => {
    const cfg = {
      submitted:  { bg: '#fffbeb', border: '#fde68a', color: '#92400e', icon: '○' },
      verified:   { bg: '#eff6ff', border: '#bfdbfe', color: '#1e40af', icon: '○' },
      rejected:   { bg: '#fff1f2', border: '#fecaca', color: '#991b1b', icon: '!' },
      needs_retry:{ bg: '#fff7ed', border: '#fed7aa', color: '#9a3412', icon: '!' },
      locked:     { bg: '#f0fdf4', border: '#a7f3d0', color: '#065f46', icon: '✓' },
      info:       { bg: '#fffbeb', border: '#fde68a', color: '#92400e', icon: 'ℹ' },
      error:      { bg: '#fff1f2', border: '#fecaca', color: '#991b1b', icon: '!' },
    };
    const c = cfg[variant] || cfg.info;
    return (
      <div className="kyc-callout" style={{ background: c.bg, borderColor: c.border, color: c.color }}>
        <span className="kyc-callout-icon">{c.icon}</span>
        <div className="kyc-callout-body">
          <span className="kyc-callout-msg">{message}</span>
          {note && <span className="kyc-callout-note">{note}</span>}
        </div>
      </div>
    );
  };

  // Read-only data row grid
  const DataGrid = ({ rows }) => (
    <div className="kyc-data-grid">
      {rows.filter(r => r.value).map(r => (
        <div key={r.label} className={`kyc-data-row${r.wide ? ' kyc-data-wide' : ''}`}>
          <span className="kyc-data-label">{r.label}</span>
          <span className="kyc-data-value">{r.value}</span>
        </div>
      ))}
    </div>
  );

  // ── RENDER ────────────────────────────────────────────────
  return (
    <div className="step-form kyc-module-form">

      {/* Section tab navigation (only shown in multi-step flow) */}
      {!singleStep && (
        <div className="kyc-nav-tabs">
          <button
            className={`kyc-nav-tab${subStep === 1 ? ' active' : ''}`}
            onClick={() => setSubStep(1)}
          >
            Aadhaar
            {kycStatus?.aadhaar_locked && <span className="kyc-tab-check">✓</span>}
          </button>
          <button
            className={`kyc-nav-tab${subStep === 2 ? ' active' : ''}`}
            onClick={() => setSubStep(2)}
          >
            PAN
            {kycStatus?.pan_locked && <span className="kyc-tab-check">✓</span>}
          </button>
        </div>
      )}

      {/* ══════════════ AADHAAR ══════════════ */}
      {subStep === 1 && (
        <div className="kyc-module">
          <div className="kyc-module-header">
            <h4 className="kyc-module-title">Aadhaar Verification</h4>
            <p className="kyc-module-sub">Identity verification via DigiLocker (Surepass)</p>
          </div>

          {/* ── LOCKED ── */}
          {kycStatus?.aadhaar_locked && (
            <>
              <StatusCallout
                variant="locked"
                message="Approved and locked by admin"
                note={kycStatus.aadhaar_review_note || null}
              />
              {kycStatus?.aadhaar_name && (
                <DataGrid rows={[
                  { label: 'Name',           value: kycStatus.aadhaar_name },
                  { label: 'Date of Birth',  value: kycStatus.aadhaar_dob },
                  { label: 'Gender',         value: kycStatus.aadhaar_gender },
                  { label: 'Aadhaar Last 4', value: kycStatus.aadhaar_number ? `XXXX XXXX ${kycStatus.aadhaar_number}` : null },
                  { label: 'Address',        value: kycStatus.aadhaar_address, wide: true },
                ]} />
              )}
              <div className="kyc-actions">
                <button type="button" className="btn-kyc-secondary" onClick={onPrevious}>Close</button>
                <button type="button" className="btn-kyc-primary" onClick={() => setSubStep(2)}>
                  Continue to PAN
                </button>
              </div>
            </>
          )}

          {/* ── STATUS CALLOUTS (unlocked) ── */}
          {!kycStatus?.aadhaar_locked && kycStatus?.aadhaar_review_status && kycStatus.aadhaar_review_status !== 'not_started' && (
            <>
              {kycStatus.aadhaar_review_status === 'submitted' && (
                <StatusCallout variant="submitted" message="Submitted — awaiting admin review" note="You may reverify if needed, or wait for approval." />
              )}
              {kycStatus.aadhaar_review_status === 'verified_unlocked' && (
                <StatusCallout variant="verified" message="Verified — pending admin approval" />
              )}
              {kycStatus.aadhaar_review_status === 'rejected' && (
                <StatusCallout variant="rejected" message="Rejected by admin" note={kycStatus.aadhaar_review_note || null} />
              )}
              {kycStatus.aadhaar_review_status === 'needs_retry' && (
                <StatusCallout variant="needs_retry" message="Retry required" note={kycStatus.aadhaar_review_note || null} />
              )}
            </>
          )}

          {/* ── PROVIDER DATA (once submitted) ── */}
          {!kycStatus?.aadhaar_locked && kycStatus?.aadhaar_name && (
            <div className="kyc-data-section">
              <p className="kyc-data-section-title">Details returned by DigiLocker</p>
              <DataGrid rows={[
                { label: 'Name',           value: kycStatus.aadhaar_name },
                { label: 'Date of Birth',  value: kycStatus.aadhaar_dob },
                { label: 'Gender',         value: kycStatus.aadhaar_gender },
                { label: 'Aadhaar Last 4', value: kycStatus.aadhaar_number ? `XXXX XXXX ${kycStatus.aadhaar_number}` : null },
                { label: 'Address',        value: kycStatus.aadhaar_address, wide: true },
              ]} />
            </div>
          )}

          {/* ── NEEDS REVIEW (this session) ── */}
          {!kycStatus?.aadhaar_locked && aadhaarNeedsReview && !sessionFailed && !gatewayOpen && (
            <>
              <StatusCallout variant="info" message="Submitted for admin review" note={failureMessage} />
              <div className="kyc-actions">
                <button type="button" className="btn-kyc-secondary" onClick={onPrevious}>Close</button>
                <button type="button" className="btn-kyc-primary" onClick={() => setSubStep(2)}>Continue to PAN</button>
              </div>
            </>
          )}

          {/* ── SESSION FAILED ── */}
          {!kycStatus?.aadhaar_locked && sessionFailed && (
            <>
              <StatusCallout variant="error" message="This attempt cannot be reused — please start a fresh verification." note={failureMessage} />
              <p className="kyc-session-note">
                If the same DigiLocker account keeps opening in your browser, try another browser or an incognito/private window to start with a clean DigiLocker session.
              </p>
              <div className="kyc-actions">
                <button type="button" className="btn-kyc-secondary" onClick={onPrevious} disabled={loading}>Close</button>
                <button type="button" className="btn-kyc-primary" onClick={handleDigiLockerInit} disabled={loading}>
                  {loading ? 'Starting…' : 'Start Fresh Aadhaar Verification'}
                </button>
              </div>
            </>
          )}

          {/* ── INITIAL / REVERIFY ── */}
          {!kycStatus?.aadhaar_locked && !gatewayOpen && !sessionFailed && !aadhaarNeedsReview && (
            <>
              <ul className="kyc-steps-list">
                <li>A DigiLocker authorisation window will open in a new tab</li>
                <li>Authorise access to your Aadhaar in DigiLocker</li>
                <li>Verification completes automatically once you authorise</li>
              </ul>
              <p className="kyc-session-note">
                <strong>Note:</strong> A fresh attempt creates a new verification session in this app, but DigiLocker may reopen the same logged-in account in your browser. If the wrong DigiLocker account opens again, try another browser or an incognito/private window.
              </p>
              <div className="kyc-actions">
                <button type="button" className="btn-kyc-secondary" onClick={onPrevious} disabled={loading}>Close</button>
                <button type="button" className="btn-kyc-primary" onClick={handleDigiLockerInit} disabled={loading}>
                  {loading ? 'Opening DigiLocker…' : 'Start Aadhaar Verification'}
                </button>
              </div>
            </>
          )}

          {/* ── GATEWAY OPEN ── */}
          {!kycStatus?.aadhaar_locked && gatewayOpen && !sessionFailed && (
            <>
              <StatusCallout
                variant={autoFinalizing ? 'verified' : 'submitted'}
                message={autoFinalizing
                  ? 'Authorisation received — verifying…'
                  : 'Complete authorisation in the DigiLocker popup window.'}
              />
              {gatewayUrl && (
                <p className="kyc-popup-fallback">
                  Popup not opening?{' '}
                  <a href={gatewayUrl} target="_blank" rel="noopener noreferrer">Open DigiLocker manually</a>
                </p>
              )}
              <div className="kyc-actions">
                <button type="button" className="btn-kyc-secondary" onClick={handleRestart} disabled={loading || autoFinalizing}>
                  Restart
                </button>
                <button type="button" className="btn-kyc-primary" onClick={handleManualFinalize} disabled={loading || autoFinalizing}>
                  {autoFinalizing ? 'Verifying…' : 'Complete Verification'}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ══════════════ PAN ══════════════ */}
      {subStep === 2 && (
        <div className="kyc-module">
          <div className="kyc-module-header">
            <h4 className="kyc-module-title">PAN Verification</h4>
            <p className="kyc-module-sub">Verify your PAN details for investment and tax compliance</p>
          </div>

          {/* ── LOCKED ── */}
          {kycStatus?.pan_locked && (
            <>
              <StatusCallout variant="locked" message="PAN approved and locked by admin" note={kycStatus.pan_review_note || null} />
              {kycStatus?.pan_name && (
                <DataGrid rows={[
                  { label: 'Name',         value: kycStatus.pan_name },
                  { label: 'Date of Birth',value: kycStatus.pan_dob },
                  { label: 'PAN Number',   value: kycStatus.pan_number },
                ]} />
              )}
              <div className="kyc-actions">
                <button type="button" className="btn-kyc-secondary" onClick={() => setSubStep(1)}>Back</button>
                <button type="button" className="btn-kyc-primary" onClick={onNext}>Continue</button>
              </div>
            </>
          )}

          {/* ── STATUS CALLOUTS (unlocked) ── */}
          {!kycStatus?.pan_locked && kycStatus?.pan_review_status && kycStatus.pan_review_status !== 'not_started' && (
            <>
              {kycStatus.pan_review_status === 'submitted' && (
                <StatusCallout variant="submitted" message="PAN submitted — awaiting admin review" note="You may reverify if needed, or wait for approval." />
              )}
              {kycStatus.pan_review_status === 'verified_unlocked' && (
                <StatusCallout variant="verified" message="PAN verified — pending admin approval" />
              )}
              {kycStatus.pan_review_status === 'rejected' && (
                <StatusCallout variant="rejected" message="PAN rejected by admin" note={kycStatus.pan_review_note || null} />
              )}
              {kycStatus.pan_review_status === 'needs_retry' && (
                <StatusCallout variant="needs_retry" message="PAN retry required" note={kycStatus.pan_review_note || null} />
              )}
            </>
          )}

          {/* ── PROVIDER DATA (once submitted) ── */}
          {!kycStatus?.pan_locked && kycStatus?.pan_name && (
            <div className="kyc-data-section">
              <p className="kyc-data-section-title">PAN verification result</p>
              <p style={{ fontSize: '0.78rem', color: '#6b7280', margin: '0 0 0.75rem', lineHeight: 1.5 }}>
                These results show how the submitted identity details matched the PAN verification records.
              </p>

              {/* Mismatch callout */}
              {((kycStatus.pan_name_status && kycStatus.pan_name_status !== 'MATCHING') ||
                (kycStatus.pan_dob_status  && kycStatus.pan_dob_status  !== 'MATCHING')) && (
                <div style={{
                  background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 7,
                  padding: '8px 12px', marginBottom: '0.75rem',
                  fontSize: '0.8rem', color: '#92400e', lineHeight: 1.5,
                }}>
                  The submitted name or date of birth does not match this PAN verification result.
                  {' '}You can reverify with the correct PAN details or wait for admin review.
                </div>
              )}

              {/* Submitted PAN */}
              <DataGrid rows={[
                { label: 'Submitted PAN', value: kycStatus.pan_number },
              ]} />

              {/* Match results */}
              {(kycStatus.pan_provider_status || kycStatus.pan_name_status || kycStatus.pan_dob_status || kycStatus.pan_aadhaar_seeding_status) && (
                <DataGrid rows={[
                  ...(kycStatus.pan_provider_status ? [{ label: 'PAN record status', value: kycStatus.pan_provider_status }] : []),
                  ...(kycStatus.pan_name_status     ? [{ label: 'Name match result',  value: kycStatus.pan_name_status }] : []),
                  ...(kycStatus.pan_dob_status      ? [{ label: 'DOB match result',   value: kycStatus.pan_dob_status }] : []),
                  ...(kycStatus.pan_aadhaar_seeding_status ? [{ label: 'Aadhaar seeding (info only)', value: kycStatus.pan_aadhaar_seeding_status }] : []),
                ]} />
              )}

              {/* Provider-returned values — de-emphasised on mismatch */}
              {(() => {
                const allMatching = kycStatus.pan_name_status === 'MATCHING' && kycStatus.pan_dob_status === 'MATCHING';
                const hasMismatch = (kycStatus.pan_name_status && kycStatus.pan_name_status !== 'MATCHING') ||
                                    (kycStatus.pan_dob_status  && kycStatus.pan_dob_status  !== 'MATCHING');
                return (
                  <div style={{ opacity: hasMismatch ? 0.6 : 1 }}>
                    <DataGrid rows={[
                      { label: allMatching ? 'Verified name'          : 'Returned name',          value: kycStatus.pan_name },
                      ...(kycStatus.pan_dob ? [{ label: allMatching ? 'Verified date of birth' : 'Returned date of birth', value: kycStatus.pan_dob }] : []),
                    ]} />
                  </div>
                );
              })()}
            </div>
          )}

          {/* ── PAN INPUT FORM ── */}
          {!kycStatus?.pan_locked && (
            <>
              <div className="kyc-input-row">
                <label className="kyc-input-label">PAN Number *</label>
                <input
                  className="kyc-input"
                  type="text"
                  placeholder="ABCDE1234F"
                  value={panNumber}
                  onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                  maxLength="10"
                  disabled={loading}
                  style={{ textTransform: 'uppercase' }}
                />
                <p className="kyc-input-hint">10-character alphanumeric PAN, as issued by Income Tax Department</p>
              </div>
              <div className="kyc-actions">
                <button type="button" className="btn-kyc-secondary" onClick={() => setSubStep(1)} disabled={loading}>
                  Back to Aadhaar
                </button>
                <button
                  type="button"
                  className="btn-kyc-primary"
                  onClick={handlePANVerify}
                  disabled={loading || panNumber.length !== 10}
                >
                  {loading ? 'Verifying…' : 'Submit PAN'}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default Step3KYC;
