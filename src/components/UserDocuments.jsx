import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import documentService from '../services/documentService';
import '../styles/MyInvestments.css';
import '../styles/UserDocuments.css';

const TABS = [
  { id: 'COMMON', label: 'Common Documents' },
  { id: 'INDIVIDUAL', label: 'Individual Documents' },
  { id: 'PROPERTY', label: 'Property Documents' },
  { id: 'ESIGN', label: 'Pending Signatures' },
];

const ESIGN_STATUS_LABELS = {
  pending:            { label: 'Pending',              color: '#f59e0b' },
  initiated:          { label: 'Awaiting Signature',   color: '#3b82f6' },
  signed:             { label: 'Signed',               color: '#10b981' },
  failed:             { label: 'Failed',               color: '#ef4444' },
  expired:            { label: 'Expired',              color: '#6b7280' },
  needs_review:       { label: 'Under Admin Review',   color: '#8b5cf6' },
  identity_mismatch:  { label: 'Identity Review',      color: '#f97316' },
};

const ESIGN_REVIEW_NOTES = {
  needs_review: 'Your signed document was received and is awaiting admin identity review.',
  identity_mismatch: 'Your signed document was received, but the signer identity could not be confirmed. Admin review is required.',
};

const UserDocuments = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('COMMON');
  const [allDocuments, setAllDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // eSign state
  const [esignRequests, setEsignRequests] = useState([]);
  const [esignLoading, setEsignLoading] = useState(false);
  const [refreshingId, setRefreshingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  // Fetch both on mount so all tab counts show immediately
  useEffect(() => {
    fetchDocuments();
    fetchESignRequests();
  }, []);

  useEffect(() => {
    if (activeTab !== 'ESIGN') {
      fetchDocuments();
    } else {
      fetchESignRequests();
    }
  }, [activeTab]);

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const res = await documentService.getMyDocuments();
      if (res.success) setAllDocuments(res.data);
    } catch {
      toast.error('Failed to load documents');
    } finally {
      setLoading(false);
    }
  };

  const fetchESignRequests = async () => {
    setEsignLoading(true);
    try {
      const res = await documentService.getMyESignRequests();
      if (res.success) setEsignRequests(res.data);
    } catch {
      toast.error('Failed to load eSign requests');
    } finally {
      setEsignLoading(false);
    }
  };

  const handleRefreshESign = async (requestId) => {
    setRefreshingId(requestId);
    try {
      const res = await documentService.refreshESignStatus(requestId);
      toast.success(res.message || 'Status refreshed');
      fetchESignRequests();
    } catch (err) {
      toast.error(err?.message || 'Refresh failed');
    } finally {
      setRefreshingId(null);
    }
  };

  const handleDownloadSigned = async (req) => {
    setDownloadingId(req.id);
    try {
      toast.loading('Downloading...', { id: `dl-signed-${req.id}` });
      const response = await documentService.downloadSignedDocument(req.id);
      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `signed-${req.document_title || req.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Downloaded!', { id: `dl-signed-${req.id}` });
    } catch {
      toast.error('Download failed', { id: `dl-signed-${req.id}` });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownload = async (doc) => {
    try {
      toast.loading('Downloading...', { id: `dl-doc-${doc.id}` });
      const response = await documentService.downloadDocument(doc.id);
      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.file_name || `document-${doc.id}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Downloaded!', { id: `dl-doc-${doc.id}` });
    } catch {
      toast.error('Download failed', { id: `dl-doc-${doc.id}` });
    }
  };

  const formatDate = (dateStr) =>
    new Date(dateStr).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });

  const getFileLabel = (fileName) => {
    if (!fileName) return 'Document';
    const ext = fileName.split('.').pop()?.toUpperCase();
    if (ext && ext.length <= 4) return ext;
    return 'File';
  };

  const byType = allDocuments.filter(d => d.document_type === activeTab);
  const filtered = searchQuery.trim()
    ? byType.filter(d =>
        d.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.description?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : byType;

  const pendingCount = esignRequests.filter(r => r.status !== 'signed').length;

  return (
    <div className="documents-page">
      <div className="documents-container">

        <button className="back-button" onClick={() => navigate(-1)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M19 12H5M5 12L12 19M5 12L12 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Back
        </button>

        <div className="page-header">
          <div>
            <h1 className="page-title">Documents</h1>
            <p className="page-subtitle">View and download documents shared with you</p>
          </div>
        </div>

        <div className="investment-tabs">
          {TABS.map(tab => (
            <button
              key={tab.id}
              className={`investment-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => { setActiveTab(tab.id); setSearchQuery(''); }}
            >
              {tab.label}
              <span className="tab-count">
                {tab.id === 'ESIGN'
                  ? (pendingCount > 0 ? pendingCount : esignRequests.length)
                  : allDocuments.filter(d => d.document_type === tab.id).length}
              </span>
            </button>
          ))}
        </div>

        {/* Search bar — only for document tabs */}
        {activeTab !== 'ESIGN' && (
          <div className="search-section">
            <div className="search-input-wrapper">
              <svg className="search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2" />
                <path d="M21 21L16.65 16.65" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                placeholder="Search by title or description..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input"
              />
            </div>
          </div>
        )}

        <div className="investments-content">

          {/* eSign Requests Tab */}
          {activeTab === 'ESIGN' && (
            esignLoading ? (
              <div className="loading-state">
                <div className="loading-spinner">Loading signature requests...</div>
              </div>
            ) : esignRequests.length === 0 ? (
              <div className="empty-state">
                <svg className="empty-icon" width="80" height="80" viewBox="0 0 24 24" fill="none">
                  <path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" stroke="currentColor" strokeWidth="1.5"/>
                  <path d="M8 12L11 15L16 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                <h3>No signature requests</h3>
                <p>Documents sent to you for signing will appear here</p>
              </div>
            ) : (
              <div className="investments-grid documents-grid">
                {esignRequests.map(req => {
                  const badge = ESIGN_STATUS_LABELS[req.status] || { label: req.status, color: '#6b7280' };
                  return (
                    <div key={req.id} className="investment-card document-card esign-card">
                      <div className="document-card-inner">
                        <div className="document-card-icon esign-icon">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                            <path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" stroke="currentColor" strokeWidth="2"/>
                            <path d="M15.5 9L10.5 14L8.5 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </div>
                        <div className="document-card-body">
                          <h4 className="document-card-title">{req.document_title}</h4>
                          <div className="document-card-meta">
                            <span className="document-file-type" style={{ color: badge.color, borderColor: badge.color }}>
                              {badge.label}
                            </span>
                            <span className="document-date">{formatDate(req.created_at)}</span>
                          </div>
                          {req.completed_at && (
                            <p className="document-card-desc">Signed on {formatDate(req.completed_at)}</p>
                          )}
                          {ESIGN_REVIEW_NOTES[req.status] && (
                            <p className="document-card-desc" style={{ color: badge.color, marginTop: 4 }}>
                              {ESIGN_REVIEW_NOTES[req.status]}
                            </p>
                          )}
                          {req.identity_mismatch_reason && (
                            <p className="document-card-desc" style={{ color: '#6b7280', fontSize: '0.8rem', marginTop: 2 }}>
                              Detail: {req.identity_mismatch_reason}
                            </p>
                          )}
                        </div>
                        <div className="esign-actions">
                          {req.status !== 'signed' && req.sign_url && (
                            <a
                              href={req.sign_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-explore document-download-btn esign-sign-btn"
                            >
                              Open &amp; Sign ✍️
                            </a>
                          )}
                          {req.status !== 'signed' && (
                            <button
                              type="button"
                              className="btn-doc-refresh"
                              onClick={() => handleRefreshESign(req.id)}
                              disabled={refreshingId === req.id}
                              title="Check signing status"
                            >
                              {refreshingId === req.id ? '…' : '↻ Check Status'}
                            </button>
                          )}
                          {req.status === 'signed' && (
                            <button
                              type="button"
                              className="btn-explore document-download-btn"
                              onClick={() => handleDownloadSigned(req)}
                              disabled={downloadingId === req.id}
                            >
                              {downloadingId === req.id ? 'Downloading…' : (
                                <>
                                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                    <path d="M21 15V19C21 19.5304 20.7893 21.0391 20.4142 21.4142C20.0391 21.7893 19.5304 22 19 22H5C4.46957 22 3.96086 21.7893 3.58579 21.4142C3.21071 21.0391 3 20.5304 3 20V16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    <path d="M7 10L12 15L17 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    <path d="M12 15V3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                  </svg>
                                  Download Signed
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}

          {/* Document tabs */}
          {activeTab !== 'ESIGN' && (
            loading ? (
              <div className="loading-state">
                <div className="loading-spinner">Loading documents...</div>
              </div>
            ) : filtered.length === 0 ? (
              <div className="empty-state">
                <svg className="empty-icon" width="80" height="80" viewBox="0 0 24 24" fill="none">
                  <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M14 2V8H20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                <h3>{searchQuery ? 'No documents found' : `No ${activeTab === 'COMMON' ? 'common' : activeTab === 'INDIVIDUAL' ? 'individual' : 'property'} documents yet`}</h3>
                <p>{searchQuery ? 'Try adjusting your search' : 'Documents shared with you will appear here'}</p>
              </div>
            ) : (
              <div className="investments-grid documents-grid">
                {filtered.map(doc => (
                  <div key={doc.id} className="investment-card document-card">
                    <div className="document-card-inner">
                      <div className="document-card-icon">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                          <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M14 2V8H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M16 13H8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                          <path d="M16 17H8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                          <path d="M10 9H9H8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                        </svg>
                      </div>
                      <div className="document-card-body">
                        <h4 className="document-card-title">{doc.title}</h4>
                        {doc.description && (
                          <p className="document-card-desc">{doc.description}</p>
                        )}
                        <div className="document-card-meta">
                          <span className="document-file-type">{getFileLabel(doc.file_name)}</span>
                          <span className="document-filename" title={doc.file_name}>{doc.file_name}</span>
                          <span className="document-date">{formatDate(doc.created_at)}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn-explore document-download-btn"
                        onClick={() => handleDownload(doc)}
                        title="Download"
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                          <path d="M21 15V19C21 19.5304 20.7893 21.0391 20.4142 21.4142C20.0391 21.7893 19.5304 22 19 22H5C4.46957 22 3.96086 21.7893 3.58579 21.4142C3.21071 21.0391 3 20.5304 3 20V16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M7 10L12 15L17 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M12 15V3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                        Download
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

        </div>

      </div>
    </div>
  );
};

export default UserDocuments;
