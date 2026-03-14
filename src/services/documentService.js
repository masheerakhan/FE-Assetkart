import api from './api';

const documentService = {
  // Get all documents visible to the current user (COMMON + PROJECT shared with them)
  getMyDocuments: async () => {
    try {
      const response = await api.get('/documents/');
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to fetch documents' };
    }
  },

  // Download a document by ID
  downloadDocument: async (docId) => {
    try {
      const response = await api.get(`/documents/${docId}/download/`, {
        responseType: 'blob',
      });
      return response;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to download document' };
    }
  },

  // ── eSign (user-facing) ──────────────────────────────────────────────────

  // Get all eSign requests sent to the current user
  getMyESignRequests: async () => {
    try {
      const response = await api.get('/documents/esign/');
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to fetch eSign requests' };
    }
  },

  // Trigger a status refresh (user-side) — polls Surepass and stores signed PDF
  refreshESignStatus: async (requestId) => {
    try {
      const response = await api.post(`/documents/esign/${requestId}/refresh/`);
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to refresh eSign status' };
    }
  },

  // Download the signed PDF for a completed eSign request
  downloadSignedDocument: async (requestId) => {
    try {
      const response = await api.get(`/documents/esign/${requestId}/download/`, {
        responseType: 'blob',
      });
      return response;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to download signed document' };
    }
  },
};

export default documentService;
