import { useState, useRef, useEffect } from 'react';
import toast from 'react-hot-toast';
import kycService from '../services/kycService';

const Step3KYC = ({ onNext, onPrevious, initialSubStep = 1, singleStep = false }) => {
  const [subStep, setSubStep] = useState(initialSubStep); // 1: Aadhaar, 2: PAN
  const [loading, setLoading] = useState(false);

  // Aadhaar — DigiLocker / Digiboost gateway flow
  const [digilockerClientId, setDigilockerClientId] = useState(null);
  const [gatewayOpen, setGatewayOpen] = useState(false);     // gateway popup is open
  const [autoFinalizing, setAutoFinalizing] = useState(false);
  const [gatewayUrl, setGatewayUrl] = useState(null);
  // sessionFailed: old attempt ended in failure/mismatch — must start fresh
  const [sessionFailed, setSessionFailed] = useState(false);
  const [failureMessage, setFailureMessage] = useState('');
  const popupRef = useRef(null);
  const pollRef = useRef(null);
  const msgHandlerRef = useRef(null); // stores active postMessage listener for cleanup

  // PAN
  const [panNumber, setPanNumber] = useState('');

  // Clean up poll interval AND message listener on unmount
  useEffect(() => () => {
    if (pollRef.current) clearInterval(pollRef.current);
    if (msgHandlerRef.current) window.removeEventListener('message', msgHandlerRef.current);
  }, []);

  // ==================== ICONS ====================
  const renderIcon = (iconName) => {
    const icons = {
      document: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M14 2V8H20" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
      lock: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <rect x="3" y="11" width="18" height="11" rx="2" strokeWidth="2"/>
          <path d="M7 11V7C7 5.67392 7.52678 4.40215 8.46447 3.46447C9.40215 2.52678 10.6739 2 12 2C13.3261 2 14.5979 2.52678 15.5355 3.46447C16.4732 4.40215 17 5.67392 17 7V11" strokeWidth="2"/>
        </svg>
      ),
      warning: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path d="M10.29 3.86L1.82 18C1.64537 18.3024 1.55296 18.6453 1.55199 18.9945C1.55101 19.3437 1.64151 19.6871 1.81445 19.9905C1.98738 20.2939 2.23675 20.5467 2.53773 20.7239C2.83871 20.901 3.18082 20.9962 3.53 21H20.47C20.8192 20.9962 21.1613 20.901 21.4623 20.7239C21.7633 20.5467 22.0126 20.2939 22.1856 19.9905C22.3585 19.6871 22.449 19.3437 22.448 18.9945C22.447 18.6453 22.3546 18.3024 22.18 18L13.71 3.86C13.5317 3.56611 13.2807 3.32312 12.9812 3.15448C12.6817 2.98585 12.3437 2.89725 12 2.89725C11.6563 2.89725 11.3183 2.98585 11.0188 3.15448C10.7193 3.32312 10.4683 3.56611 10.29 3.86V3.86Z" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M12 9V13M12 17H12.01" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
      card: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <rect x="1" y="4" width="22" height="16" rx="2" strokeWidth="2"/>
          <path d="M1 10H23" strokeWidth="2"/>
        </svg>
      ),
      check: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path d="M20 6L9 17L4 12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
    };
    return icons[iconName] || null;
  };

  // ==================== AADHAAR (Digiboost gateway) ====================

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const stopMsgListener = () => {
    if (msgHandlerRef.current) {
      window.removeEventListener('message', msgHandlerRef.current);
      msgHandlerRef.current = null;
    }
  };

  /**
   * Fully clears the current Aadhaar session state — call on any finalize failure
   * so the old client_id can never be reused by pressing "Complete Verification" again.
   */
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

  const runFinalize = async (clientId) => {
    setAutoFinalizing(true);
    try {
      const response = await kycService.finalizeDigiLocker(clientId);
      if (response.success) {
        toast.success('Aadhaar verified successfully!');
        if (singleStep) {
          onNext();
        } else {
          setSubStep(2);
        }
        return;
      }

      // Any non-success result: clear session so old client_id cannot be reused
      clearAadhaarSession();

      if (response.needs_review) {
        // Sent to admin review — not an error, but a fresh attempt can still be made
        setFailureMessage(
          response.message ||
          'Your KYC has been sent for admin review. You will be notified once it is confirmed.'
        );
        setSessionFailed(true);
        toast(response.message || 'Sent for admin review.', { icon: 'ℹ️', duration: 8000 });
      } else {
        const msg =
          response.message ||
          'Aadhaar verification failed. Please ensure you completed authorization in the DigiLocker window.';
        setFailureMessage(msg);
        setSessionFailed(true);
        toast.error(msg, { duration: 8000 });
      }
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
    // Always close any stale popup before starting a new attempt
    if (popupRef.current && !popupRef.current.closed) popupRef.current.close();
    popupRef.current = null;
    stopPolling();
    stopMsgListener();
    // Clear failure state so UI transitions back to loading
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

      // Use a unique popup name per attempt so the browser never reuses
      // the previous window/tab context (which may still hold Surepass cookies).
      const popupName = `digilocker_gateway_${client_id}`;

      const popup = window.open(
        redirect_url,
        popupName,
        'width=640,height=720,scrollbars=yes,resizable=yes,left=200,top=80'
      );

      if (!popup || popup.closed) {
        // Popup blocked — fall back gracefully
        toast(
          'Popup was blocked. Please allow popups for this site, then click "Open DigiLocker" to retry.',
          { icon: '⚠️', duration: 6000 }
        );
        setGatewayOpen(true);
        return;
      }

      popupRef.current = popup;
      setGatewayOpen(true);
      toast.success('Complete Aadhaar authorization in the DigiLocker window.');

      // Known Surepass / DigiLocker origins that may postMessage back.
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
        if (popup.closed) {
          cleanup();
          runFinalize(client_id);
        }
      }, 800);

    } catch (error) {
      toast.error(error.message || error.error || 'Failed to initialize DigiLocker.');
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
    setFailureMessage('');
  };

  // ==================== PAN ====================
  const handlePANVerify = async () => {
    if (!panNumber || panNumber.length !== 10) {
      toast.error('Please enter a valid 10-character PAN number');
      return;
    }

    setLoading(true);
    try {
      const response = await kycService.verifyPAN(panNumber);

      if (response.success) {
        toast.success('PAN verified successfully!');

        if (!response.data?.aadhaar_linked) {
          toast('PAN and Aadhaar are not linked. Please link them for full access.', {
            duration: 5000,
            icon: '⚠️',
          });
        }

        onNext();
      }
    } catch (error) {
      toast.error(error.message || 'PAN verification failed');
    } finally {
      setLoading(false);
    }
  };

  // ==================== RENDER ====================
  return (
    <div className="step-form">
      {/* Sub-step Progress */}
      <div className="kyc-substep-progress">
        <div className={`substep-indicator ${subStep >= 1 ? 'active' : ''}`}>
          <span>1</span>
          <label>Aadhaar</label>
        </div>
        <div className="substep-line"></div>
        <div className={`substep-indicator ${subStep >= 2 ? 'active' : ''}`}>
          <span>2</span>
          <label>PAN</label>
        </div>
      </div>

      {/* ==================== SUB-STEP 1: AADHAAR (DigiLocker) ==================== */}
      {subStep === 1 && (
        <div className="kyc-substep">
          <h3>Verify Aadhaar via DigiLocker</h3>
          <p className="form-subtitle">We use Surepass Digiboost to securely fetch your Aadhaar details</p>

          {/* ── Session failed: must start fresh ── */}
          {sessionFailed && (
            <>
              <div className="info-box" style={{ borderColor: '#dc3545', marginBottom: '16px' }}>
                <p className="info-item" style={{ color: '#dc3545' }}>
                  {renderIcon('warning')} This Aadhaar attempt cannot be reused. Please start a fresh DigiLocker verification.
                </p>
                {failureMessage && (
                  <p className="info-item" style={{ color: '#6b7280', fontSize: '13px', marginTop: '8px' }}>
                    {failureMessage}
                  </p>
                )}
              </div>
              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={onPrevious} disabled={loading}>
                  Previous
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleDigiLockerInit}
                  disabled={loading}
                >
                  {loading ? 'Starting...' : 'Start Fresh Aadhaar Attempt'}
                </button>
              </div>
            </>
          )}

          {/* ── No session yet: initial state ── */}
          {!gatewayOpen && !sessionFailed && (
            <>
              <div className="info-box">
                <p className="info-item">
                  {renderIcon('document')} A DigiLocker authorization window will open
                </p>
                <p className="info-item">
                  {renderIcon('lock')} Authorize access to your Aadhaar in DigiLocker
                </p>
                <p className="info-item">
                  {renderIcon('check')} Verification completes automatically when you finish
                </p>
              </div>
              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={onPrevious} disabled={loading}>
                  Previous
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleDigiLockerInit}
                  disabled={loading}
                >
                  {loading ? 'Opening DigiLocker...' : 'Verify Aadhaar via DigiLocker'}
                </button>
              </div>
            </>
          )}

          {/* ── Gateway open: waiting for authorization ── */}
          {gatewayOpen && !sessionFailed && (
            <>
              <div className="info-box" style={{ marginBottom: '16px' }}>
                {autoFinalizing ? (
                  <p className="info-item">
                    {renderIcon('check')} Authorization received — verifying Aadhaar...
                  </p>
                ) : (
                  <p className="info-item">
                    {renderIcon('warning')} Complete the DigiLocker authorization in the popup window.
                    Verification will proceed automatically once you finish.
                  </p>
                )}
              </div>

              {/* Fallback if popup was blocked */}
              {gatewayUrl && (
                <p className="form-subtitle" style={{ marginBottom: '8px' }}>
                  Popup not opening?{' '}
                  <a href={gatewayUrl} target="_blank" rel="noopener noreferrer">
                    Click here to open DigiLocker
                  </a>
                </p>
              )}

              <div className="form-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleRestart}
                  disabled={loading || autoFinalizing}
                >
                  Restart
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleManualFinalize}
                  disabled={loading || autoFinalizing}
                >
                  {autoFinalizing ? 'Verifying...' : 'Complete Verification'}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ==================== SUB-STEP 2: PAN ==================== */}
      {subStep === 2 && (
        <div className="kyc-substep">
          <h3>Verify PAN Card</h3>
          <p className="form-subtitle">Enter your PAN card number</p>

          <div className="form-group">
            <label>PAN Number *</label>
            <input
              type="text"
              placeholder="ABCDE1234F"
              value={panNumber}
              onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
              maxLength="10"
              disabled={loading}
              style={{ textTransform: 'uppercase' }}
            />
          </div>

          <div className="info-box">
            <p className="info-item">
              {renderIcon('card')} Enter 10-character PAN number
            </p>
            <p className="info-item">
              {renderIcon('check')} Will be verified with Income Tax Department
            </p>
          </div>

          <div className="form-actions">
            <button type="button" className="btn-secondary" onClick={() => setSubStep(1)} disabled={loading}>
              Previous
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={handlePANVerify}
              disabled={loading || panNumber.length !== 10}
            >
              {loading ? 'Verifying...' : 'Verify PAN'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Step3KYC;
