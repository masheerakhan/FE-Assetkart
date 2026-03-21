import api from './api';

const kycService = {
  // ── DigiLocker Aadhaar ──────────────────────────────────────────────────────

  initDigiLocker: async () => {
    try {
      const response = await api.post('/kyc/aadhaar/digilocker/init/');
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to initialize DigiLocker' };
    }
  },

  getDigiLockerStatus: async (clientId) => {
    try {
      const response = await api.get('/kyc/aadhaar/digilocker/status/', {
        params: { client_id: clientId },
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to fetch DigiLocker status' };
    }
  },

  finalizeDigiLocker: async (clientId) => {
    try {
      const response = await api.post('/kyc/aadhaar/digilocker/finalize/', {
        client_id: clientId,
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to finalize DigiLocker verification' };
    }
  },

  // Verify PAN
  verifyPAN: async (panNumber) => {
    try {
      const response = await api.post('/kyc/pan/verify/', {
        pan_number: panNumber,
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to verify PAN' };
    }
  },

 // Verify Bank Account
  verifyBank: async (accountNumber, ifscCode) => {
    try {
      const response = await api.post('/kyc/bank/verify/', {
        id_number: accountNumber,  // Changed from account_number
        ifsc: ifscCode,            // Changed from ifsc_code
        ifsc_details: true
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to verify bank account' };
    }
  },

  // Skip Bank Verification
  skipBank: async () => {
    return { success: true, message: 'Bank verification skipped' };
  },

  // Get KYC Status
  getKYCStatus: async () => {
    try {
      const response = await api.get('/kyc/status/');
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to fetch KYC status' };
    }
  },

  // Get Full KYC Details
  getKYCDetails: async () => {
    try {
      const response = await api.get('/kyc/me/');
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to fetch KYC details' };
    }
  },
};

export default kycService;