import { useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import adminService from '../../services/adminService';
import ESignPlacementModal from '../../components/admin/ESignPlacementModal';
import '../../styles/admin/AdminDocuments.css';

const TABS = [
  { id: 'COMMON', label: 'Common Documents' },
  { id: 'INDIVIDUAL', label: 'Individual Documents' },
  { id: 'PROPERTY', label: 'Property Documents' },
  { id: 'ESIGN', label: 'eSign Requests' },
  { id: 'SIGNED', label: 'Signed Documents' },
];

const ESIGN_STATUS_LABELS = {
  pending: { label: 'Pending', color: '#f59e0b' },
  initiated: { label: 'Awaiting Signature', color: '#3b82f6' },
  signed: { label: 'Signed', color: '#10b981' },
  failed: { label: 'Failed', color: '#ef4444' },
  expired: { label: 'Expired', color: '#6b7280' },
  needs_review: { label: 'Needs Review', color: '#f97316' },
  identity_mismatch: { label: 'Identity Mismatch', color: '#dc2626' },
};

const IDENTITY_CHECK_LABELS = {
  not_checked: { label: '—', color: '#9ca3af' },
  verified: { label: 'Verified', color: '#10b981' },
  unverified: { label: 'Unverified', color: '#f59e0b' },
  mismatch: { label: 'Mismatch', color: '#dc2626' },
};


const AdminDocuments = () => {
  const [activeTab, setActiveTab] = useState('COMMON');
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [users, setUsers] = useState([]);
  const [properties, setProperties] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const fileInputRef = useRef(null);

  // eSign state
  const [esignRequests, setEsignRequests] = useState([]);
  const [esignLoading, setEsignLoading] = useState(false);
  const [sendingESign, setSendingESign] = useState(null); // doc id being sent
  const [esignUserModal, setEsignUserModal] = useState(null); // doc object or null
  const [esignModalSearch, setEsignModalSearch] = useState('');
  const [selectedEsignUsers, setSelectedEsignUsers] = useState([]); // multi-select
  const [refreshingId, setRefreshingId] = useState(null);
  const [approvingId, setApprovingId] = useState(null);
  // eSign list filters
  const [esignFilterStatus, setEsignFilterStatus] = useState('');
  const [esignFilterSearch, setEsignFilterSearch] = useState('');

  // Placement modal state
  const [placementModal, setPlacementModal] = useState(null); // doc object or null
  const [placementMode, setPlacementMode] = useState('single');
  const [placementConfig, setPlacementConfig] = useState({
    x: 10, y: 80,
    page: 1,
    pages: [1],
    manualPositions: {},
  });
  const [pageCount, setPageCount] = useState(1);
  const [fetchingPageCount, setFetchingPageCount] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    files: [],
    shared_with: [],   // for INDIVIDUAL
    property_id: '',   // for PROPERTY
  });

  const [counts, setCounts] = useState({ COMMON: null, INDIVIDUAL: null, PROPERTY: null, ESIGN: null, SIGNED: null });

  const isESignTab = activeTab === 'ESIGN' || activeTab === 'SIGNED';

  // Fetch all tab counts on mount
  useEffect(() => {
    const fetchAllCounts = async () => {
      try {
        const [common, individual, property, esign] = await Promise.allSettled([
          adminService.getStorageDocuments('COMMON'),
          adminService.getStorageDocuments('INDIVIDUAL'),
          adminService.getStorageDocuments('PROPERTY'),
          adminService.listESignRequests(),
        ]);
        setCounts({
          COMMON: common.status === 'fulfilled' && common.value.success ? common.value.data.length : 0,
          INDIVIDUAL: individual.status === 'fulfilled' && individual.value.success ? individual.value.data.length : 0,
          PROPERTY: property.status === 'fulfilled' && property.value.success ? property.value.data.length : 0,
          ESIGN: esign.status === 'fulfilled' && esign.value.success ? esign.value.data.filter(r => r.status !== 'signed').length : 0,
          SIGNED: esign.status === 'fulfilled' && esign.value.success ? esign.value.data.filter(r => r.status === 'signed').length : 0,
        });
      } catch { /* silent */ }
    };
    fetchAllCounts();
  }, []);

  useEffect(() => {
    if (!isESignTab) fetchDocuments();
    else fetchESignRequests();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'INDIVIDUAL') fetchUsers();
    if (activeTab === 'PROPERTY') fetchProperties();
  }, [activeTab]);

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const res = await adminService.getStorageDocuments(activeTab);
      if (res.success) {
        setDocuments(res.data);
        setCounts(prev => ({ ...prev, [activeTab]: res.data.length }));
      }
    } catch {
      toast.error('Failed to load documents');
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await adminService.getDocumentUsers();
      if (res.success) setUsers(res.data);
    } catch { console.error('Failed to fetch users'); }
  };

  const fetchProperties = async () => {
    try {
      const res = await adminService.getDocumentProperties();
      if (res.success) setProperties(res.data);
    } catch { console.error('Failed to fetch properties'); }
  };

  const fetchESignRequests = async () => {
    setEsignLoading(true);
    try {
      const res = await adminService.listESignRequests();
      if (res.success) {
        setEsignRequests(res.data);
        setCounts(prev => ({
          ...prev,
          ESIGN: res.data.filter(r => r.status !== 'signed').length,
          SIGNED: res.data.filter(r => r.status === 'signed').length,
        }));
      }
    } catch { toast.error('Failed to load eSign requests'); }
    finally { setEsignLoading(false); }
  };

  const handleOpenPlacementModal = async (doc) => {
    if (users.length === 0) fetchUsers();
    setPlacementModal(doc);
    setPlacementMode('single');
    setPlacementConfig({ x: 10, y: 80, page: 1, pages: [1], manualPositions: {} });
    setFetchingPageCount(true);
    try {
      const res = await adminService.getDocumentPageCount(doc.id);
      setPageCount(res.page_count || 1);
    } catch {
      setPageCount(1);
    } finally {
      setFetchingPageCount(false);
    }
  };


  // Called by ESignPlacementModal when user confirms placement
  const handlePlacementConfirm = (mode, positions) => {
    setPlacementMode(mode);
    // Store resolved positions for use in handleSendESign
    setPlacementConfig(prev => ({ ...prev, _resolvedPositions: positions }));
    setEsignUserModal(placementModal);
    setEsignModalSearch('');
    setSelectedEsignUsers([]);
    setPlacementModal(null);
  };

  const buildSignaturePositions = () => {
    // If the new modal set resolved positions, use them directly
    if (placementConfig._resolvedPositions !== undefined) {
      return placementConfig._resolvedPositions;
    }
    if (placementMode === 'all_pages') {
      return { x: placementConfig.x, y: placementConfig.y };
    } else if (placementMode === 'selected_pages') {
      return { pages: placementConfig.pages, x: placementConfig.x, y: placementConfig.y };
    } else if (placementMode === 'manual') {
      return placementConfig.manualPositions;
    } else {
      return { page: placementConfig.page, x: placementConfig.x, y: placementConfig.y };
    }
  };

  const toggleEsignUser = (userId) => {
    setSelectedEsignUsers(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const handleSendESign = async () => {
    if (!esignUserModal || selectedEsignUsers.length === 0) return;
    setSendingESign(esignUserModal.id);
    try {
      const res = await adminService.sendESignRequest({
        document_id: esignUserModal.id,
        target_user_ids: selectedEsignUsers,
        placement_mode: placementMode,
        signature_positions: buildSignaturePositions(),
      });
      if (res.success) {
        const { created, skipped } = res;
        if (created > 0) toast.success(`${created} eSign request(s) sent successfully${skipped > 0 ? `, ${skipped} skipped` : ''}`);
        else toast.error(res.message || 'All requests skipped (duplicates or errors)');
        setEsignUserModal(null);
        setSelectedEsignUsers([]);
      } else {
        toast.error(res.message || 'Failed to send eSign request');
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to send eSign request');
    } finally {
      setSendingESign(null);
    }
  };

  const handleRefreshESign = async (requestId) => {
    setRefreshingId(requestId);
    try {
      const res = await adminService.refreshESignRequest(requestId);
      toast.success(res.message || 'Status refreshed');
      fetchESignRequests();
    } catch (err) {
      toast.error(err?.message || 'Refresh failed');
    } finally {
      setRefreshingId(null);
    }
  };

  const handleApproveESign = async (requestId) => {
    if (!window.confirm('Manually approve this eSign request and mark it as signed? The signed document will be shared with the investor.')) return;
    setApprovingId(requestId);
    try {
      const res = await adminService.approveESignRequest(requestId);
      toast.success(res.message || 'Approved and marked as signed');
      fetchESignRequests();
    } catch (err) {
      toast.error(err?.message || 'Approval failed');
    } finally {
      setApprovingId(null);
    }
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleFilesChange = (e) => {
    setForm(prev => ({ ...prev, files: Array.from(e.target.files) }));
  };

  const toggleUser = (userId) => {
    setForm(prev => ({
      ...prev,
      shared_with: prev.shared_with.includes(userId)
        ? prev.shared_with.filter(id => id !== userId)
        : [...prev.shared_with, userId],
    }));
  };

  const resetForm = () => {
    setForm({ title: '', description: '', files: [], shared_with: [], property_id: '' });
    setUserSearch('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    setShowUploadForm(false);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error('Title is required');
    if (form.files.length === 0) return toast.error('Select at least one file');
    if (activeTab === 'INDIVIDUAL' && form.shared_with.length === 0)
      return toast.error('Select at least one user');
    if (activeTab === 'PROPERTY' && !form.property_id)
      return toast.error('Select a property');

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title.trim());
      fd.append('description', form.description.trim());
      fd.append('document_type', activeTab);
      form.files.forEach(f => fd.append('files', f));
      if (activeTab === 'INDIVIDUAL')
        fd.append('shared_with', JSON.stringify(form.shared_with));
      if (activeTab === 'PROPERTY')
        fd.append('property_id', form.property_id);

      const res = await adminService.uploadStorageDocuments(fd);
      if (res.success) {
        toast.success(`${form.files.length} document(s) uploaded`);
        resetForm();
        fetchDocuments();
      }
    } catch (err) {
      toast.error(err?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this document?')) return;
    try {
      const res = await adminService.deleteStorageDocument(id);
      if (res.success) {
        toast.success('Document deleted');
        setDocuments(prev => prev.filter(d => d.id !== id));
      }
    } catch {
      toast.error('Failed to delete document');
    }
  };

  const filteredUsers = users.filter(u =>
    u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearch.toLowerCase())
  );

  const formatDate = (dateStr) =>
    new Date(dateStr).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });

  return (
    <div className="admin-documents-page">
      <div className="admin-documents-header">
        <div>
          <h1 className="admin-documents-title">Document Storage</h1>
          <p className="admin-documents-subtitle">Manage and share documents with users</p>
        </div>
        {!isESignTab && (
          <button className="btn-add-doc" onClick={() => setShowUploadForm(v => !v)}>
            {showUploadForm ? 'Cancel' : '+ Upload Documents'}
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="admin-doc-tabs">
        {TABS.map(tab => {
          const count = counts[tab.id];
          return (
            <button
              key={tab.id}
              className={`admin-doc-tab${activeTab === tab.id ? ' active' : ''}${tab.id === 'SIGNED' ? ' signed-tab' : ''}`}
              onClick={() => { setActiveTab(tab.id); setShowUploadForm(false); resetForm(); }}
            >
              {tab.label}
              {count !== null && <span className="tab-badge">{count}</span>}
            </button>
          );
        })}
      </div>

      {/* Upload Form */}
      {showUploadForm && (
        <div className="admin-doc-upload-form-wrapper">
          <form className="admin-doc-upload-form" onSubmit={handleUpload}>
            <h3 className="upload-form-title">
              Upload {TABS.find(t => t.id === activeTab)?.label}
            </h3>

            <div className="form-row">
              <div className="form-group">
                <label>Title <span className="required">*</span></label>
                <input type="text" name="title" value={form.title} onChange={handleFormChange} placeholder="Document title" />
              </div>
              <div className="form-group">
                <label>Description</label>
                <input type="text" name="description" value={form.description} onChange={handleFormChange} placeholder="Optional description" />
              </div>
            </div>

            <div className="form-group">
              <label>Files <span className="required">*</span></label>
              <input ref={fileInputRef} type="file" multiple onChange={handleFilesChange} />
              {form.files.length > 0 && <p className="files-selected">{form.files.length} file(s) selected</p>}
            </div>

            {/* INDIVIDUAL: user multi-select */}
            {activeTab === 'INDIVIDUAL' && (
              <div className="form-group user-select-group">
                <label>Share With Users <span className="required">*</span></label>
                <input
                  type="text"
                  className="user-search-input"
                  placeholder="Search users..."
                  value={userSearch}
                  onChange={e => setUserSearch(e.target.value)}
                />
                <div className="user-select-list">
                  {filteredUsers.length === 0 ? (
                    <p className="no-users-text">No users found</p>
                  ) : filteredUsers.map(u => (
                    <label key={u.id} className={`user-select-item${form.shared_with.includes(u.id) ? ' selected' : ''}`}>
                      <input type="checkbox" checked={form.shared_with.includes(u.id)} onChange={() => toggleUser(u.id)} />
                      <div className="user-select-info">
                        <span className="user-select-name">{u.name}</span>
                        <span className="user-select-email">{u.email}</span>
                      </div>
                    </label>
                  ))}
                </div>
                {form.shared_with.length > 0 && (
                  <p className="users-selected-count">{form.shared_with.length} user(s) selected</p>
                )}
              </div>
            )}

            {/* PROPERTY: property dropdown */}
            {activeTab === 'PROPERTY' && (
              <div className="form-group">
                <label>Property <span className="required">*</span></label>
                <select name="property_id" value={form.property_id} onChange={handleFormChange}>
                  <option value="">Select property...</option>
                  {properties.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <p className="property-help-text">All investors of this property will see the document</p>
              </div>
            )}

            <div className="form-actions">
              <button type="button" className="btn-cancel-upload" onClick={resetForm}>Cancel</button>
              <button type="submit" className="btn-submit-upload" disabled={uploading}>
                {uploading ? 'Uploading...' : 'Upload'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* eSign Requests Tab — only shows non-signed */}
      {activeTab === 'ESIGN' && (
        <div className="admin-doc-list-wrapper">
          <p className="esign-tab-hint">
            To create an eSign request, go to <strong>Individual Documents</strong> and click <strong>Send for eSign</strong>.
            Completed signatures move to the <strong>Signed Documents</strong> tab.
          </p>
          <div className="esign-list-filters">
            <div className="esign-search-wrap">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
              <input
                type="text"
                placeholder="Search document or signer..."
                value={esignFilterSearch}
                onChange={e => setEsignFilterSearch(e.target.value)}
              />
            </div>
            <select
              className="esign-status-filter"
              value={esignFilterStatus}
              onChange={e => setEsignFilterStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              {Object.entries(ESIGN_STATUS_LABELS).filter(([k]) => k !== 'signed').map(([key, { label }]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
            <button className="btn-refresh-list" onClick={fetchESignRequests} disabled={esignLoading}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ transition: 'transform 0.4s', transform: esignLoading ? 'rotate(360deg)' : 'none' }}>
                <path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/>
              </svg>
              Refresh
            </button>
          </div>

          {/* Summary chips */}
          {esignRequests.filter(r => r.status !== 'signed').length > 0 && (
            <div className="esign-summary-chips">
              {Object.entries(ESIGN_STATUS_LABELS).filter(([k]) => k !== 'signed').map(([key, { label, color }]) => {
                const count = esignRequests.filter(r => r.status === key).length;
                if (count === 0) return null;
                return (
                  <span key={key} className="esign-chip" style={{ borderColor: color, color }}>
                    {label}: {count}
                  </span>
                );
              })}
            </div>
          )}

          {esignLoading ? (
            <div className="admin-doc-loading">Loading eSign requests...</div>
          ) : esignRequests.filter(r => r.status !== 'signed').length === 0 ? (
            <div className="admin-doc-empty">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5"><path d="M12 22c5.52 0 10-4.48 10-10S17.52 2 12 2 2 6.48 2 12s4.48 10 10 10z"/><path d="M8 12l3 3 5-5"/></svg>
              <p>No pending eSign requests</p>
            </div>
          ) : (
            <div className="esign-request-table-wrap">
              <table className="esign-request-table">
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Signer</th>
                    <th>Requested</th>
                    <th>Status</th>
                    <th>Identity</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {esignRequests
                    .filter(req => {
                      if (req.status === 'signed') return false;
                      if (esignFilterStatus && req.status !== esignFilterStatus) return false;
                      if (esignFilterSearch) {
                        const q = esignFilterSearch.toLowerCase();
                        return (
                          req.document_title?.toLowerCase().includes(q) ||
                          req.target_user_name?.toLowerCase().includes(q)
                        );
                      }
                      return true;
                    })
                    .map(req => {
                      const badge = ESIGN_STATUS_LABELS[req.status] || { label: req.status, color: '#6b7280' };
                      const ic = IDENTITY_CHECK_LABELS[req.identity_check_status] || IDENTITY_CHECK_LABELS.not_checked;
                      const placementSummary = req.placement_mode
                        ? `${req.placement_mode.replace('_', ' ')} · ${Object.keys(req.signature_positions || {}).length} page(s)`
                        : null;
                      return (
                        <tr key={req.id}>
                          <td className="esign-td-doc">
                            {req.document_title}
                            {placementSummary && <span className="esign-placement-badge">{placementSummary}</span>}
                          </td>
                          <td className="esign-td-signer">{req.target_user_name}</td>
                          <td className="esign-td-date">{formatDate(req.created_at)}</td>
                          <td>
                            <span className="esign-status-pill" style={{ '--pill-color': badge.color }}>
                              {badge.label}
                            </span>
                          </td>
                          <td>
                            <span
                              className="esign-identity-pill"
                              style={{ color: ic.color }}
                              title={req.identity_mismatch_reason || ic.label}
                            >
                              {ic.label}
                              {req.signer_name_returned && req.identity_check_status !== 'not_checked'
                                ? ` · ${req.signer_name_returned}` : ''}
                            </span>
                          </td>
                          <td className="esign-table-actions">
                            <button
                              className="btn-refresh-row"
                              title="Check signing status"
                              onClick={() => handleRefreshESign(req.id)}
                              disabled={refreshingId === req.id}
                            >
                              {refreshingId === req.id
                                ? <span className="spin-icon">↻</span>
                                : <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/></svg>
                              }
                              {refreshingId === req.id ? 'Checking…' : 'Check Status'}
                            </button>
                            {['needs_review', 'identity_mismatch'].includes(req.status) && req.signed_file_url && (
                              <a
                                href={req.signed_file_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn-download-signed"
                                title="View signed PDF"
                              >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                                </svg>
                                View PDF
                              </a>
                            )}
                            {['needs_review', 'identity_mismatch'].includes(req.status) && (
                              <button
                                className="btn-approve-esign"
                                title="Manually approve and mark as signed"
                                onClick={() => handleApproveESign(req.id)}
                                disabled={approvingId === req.id}
                              >
                                {approvingId === req.id ? 'Approving…' : '✓ Approve'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Signed Documents Tab */}
      {activeTab === 'SIGNED' && (
        <div className="admin-doc-list-wrapper">
          <div className="esign-list-filters">
            <div className="esign-search-wrap">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
              <input
                type="text"
                placeholder="Search document or signer..."
                value={esignFilterSearch}
                onChange={e => setEsignFilterSearch(e.target.value)}
              />
            </div>
            <button className="btn-refresh-list" onClick={fetchESignRequests} disabled={esignLoading}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/>
              </svg>
              Refresh
            </button>
          </div>

          {esignLoading ? (
            <div className="admin-doc-loading">Loading...</div>
          ) : esignRequests.filter(r => r.status === 'signed').length === 0 ? (
            <div className="admin-doc-empty">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5">
                <path d="M12 22c5.52 0 10-4.48 10-10S17.52 2 12 2 2 6.48 2 12s4.48 10 10 10z"/>
                <path d="M8 12l3 3 5-5"/>
              </svg>
              <p>No signed documents yet</p>
            </div>
          ) : (
            <div className="esign-request-table-wrap">
              <table className="esign-request-table">
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Signed By</th>
                    <th>Requested</th>
                    <th>Signed On</th>
                    <th>Identity</th>
                    <th>Download</th>
                  </tr>
                </thead>
                <tbody>
                  {esignRequests
                    .filter(req => {
                      if (req.status !== 'signed') return false;
                      if (esignFilterSearch) {
                        const q = esignFilterSearch.toLowerCase();
                        return (
                          req.document_title?.toLowerCase().includes(q) ||
                          req.target_user_name?.toLowerCase().includes(q)
                        );
                      }
                      return true;
                    })
                    .map(req => {
                      const ic = IDENTITY_CHECK_LABELS[req.identity_check_status] || IDENTITY_CHECK_LABELS.not_checked;
                      return (
                        <tr key={req.id} className="signed-row">
                          <td className="esign-td-doc">{req.document_title}</td>
                          <td className="esign-td-signer">{req.target_user_name}</td>
                          <td className="esign-td-date">{formatDate(req.created_at)}</td>
                          <td className="esign-td-date signed-date">
                            {req.completed_at ? formatDate(req.completed_at) : '—'}
                          </td>
                          <td>
                            <span style={{ color: ic.color, fontSize: '0.8rem', fontWeight: 500 }} title={req.identity_mismatch_reason}>
                              {ic.label}
                              {req.signer_name_returned && req.identity_check_status !== 'not_checked'
                                ? ` · ${req.signer_name_returned}` : ''}
                            </span>
                          </td>
                          <td>
                            {req.signed_file_url ? (
                              <a
                                href={req.signed_file_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn-download-signed"
                              >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
                                </svg>
                                Download PDF
                              </a>
                            ) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Documents List */}
      {!isESignTab && <div className="admin-doc-list-wrapper">
        {loading ? (
          <div className="admin-doc-loading">Loading documents...</div>
        ) : documents.length === 0 ? (
          <div className="admin-doc-empty">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
              <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z"
                stroke="#9ca3af" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M14 2V8H20" stroke="#9ca3af" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <p>No documents yet in this category</p>
          </div>
        ) : (
          <div className="admin-doc-grid">
            {documents.map(doc => (
              <div key={doc.id} className="admin-doc-card">
                <div className="admin-doc-card-icon">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                    <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z"
                      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M14 2V8H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <div className="admin-doc-card-info">
                  <h4 className="admin-doc-title">{doc.title}</h4>
                  {doc.description && <p className="admin-doc-desc">{doc.description}</p>}
                  <div className="admin-doc-meta">
                    <span className="admin-doc-filename">{doc.file_name}</span>
                    <span className="admin-doc-date">{formatDate(doc.created_at)}</span>
                  </div>
                  {activeTab === 'INDIVIDUAL' && doc.shared_with_ids?.length > 0 && (
                    <p className="admin-doc-shared">Shared with {doc.shared_with_ids.length} user(s)</p>
                  )}
                  {activeTab === 'PROPERTY' && doc.property_name && (
                    <p className="admin-doc-shared">Property: {doc.property_name}</p>
                  )}
                </div>
                <div className="admin-doc-card-actions">
                  {activeTab === 'INDIVIDUAL' && (
                    doc.shared_with_ids?.length > 0 ? (
                      <button
                        className="btn-doc-esign btn-doc-esign-text"
                        title="Send this document for eSign"
                        onClick={() => handleOpenPlacementModal(doc)}
                        disabled={sendingESign === doc.id}
                      >
                        ✍️ Send for eSign
                      </button>
                    ) : (
                      <span className="esign-no-users-hint" title="Share this document with users first">
                        Share with users to eSign
                      </span>
                    )
                  )}
                  <a href={doc.file_url} target="_blank" rel="noopener noreferrer" className="btn-doc-view" title="View">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <path d="M1 12S5 4 12 4s11 8 11 8-4 8-11 8S1 12 1 12z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/>
                    </svg>
                  </a>
                  <button className="btn-doc-delete" onClick={() => handleDelete(doc.id)} title="Delete">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <path d="M3 6H5H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                      <path d="M8 6V4C8 3.46957 8.21071 2.96086 8.58579 2.58579C8.96086 2.21071 9.46957 2 10 2H14C14.5304 2 15.0391 2.21071 15.4142 2.58579C15.7893 2.96086 16 3.46957 16 4V6M19 6L18.1017 19.1493C18.0442 19.9019 17.4 20.5 16.6457 20.5H7.35432C6.59999 20.5 5.95579 19.9019 5.89833 19.1493L5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>}

      {/* Placement Workbench Modal */}
      {placementModal && (
        <ESignPlacementModal
          doc={placementModal}
          pageCount={pageCount}
          onConfirm={handlePlacementConfirm}
          onCancel={() => setPlacementModal(null)}
        />
      )}

      {/* eSign User-Picker Modal (multi-select) */}
      {esignUserModal && (
        <div className="modal-overlay" onClick={() => { setEsignUserModal(null); setSelectedEsignUsers([]); }}>
          <div className="modal-content esign-user-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Send for eSign</h3>
              <button className="modal-close" onClick={() => { setEsignUserModal(null); setSelectedEsignUsers([]); }}>×</button>
            </div>
            <p className="modal-subtitle">Document: <strong>{esignUserModal.title}</strong></p>
            <input
              type="text"
              className="user-search-input"
              placeholder="Search users..."
              value={esignModalSearch}
              onChange={e => setEsignModalSearch(e.target.value)}
              autoFocus
            />
            <div className="esign-user-list">
              {(esignUserModal.shared_with_ids?.length > 0
                ? users.filter(u => esignUserModal.shared_with_ids.includes(u.id))
                : users
              )
                .filter(u =>
                  u.name.toLowerCase().includes(esignModalSearch.toLowerCase()) ||
                  u.email.toLowerCase().includes(esignModalSearch.toLowerCase())
                )
                .map(u => (
                  <label
                    key={u.id}
                    className={`esign-user-item esign-user-checkbox-item${selectedEsignUsers.includes(u.id) ? ' selected' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedEsignUsers.includes(u.id)}
                      onChange={() => toggleEsignUser(u.id)}
                      disabled={sendingESign === esignUserModal.id}
                    />
                    <span className="esign-user-name">{u.name}</span>
                    <span className="esign-user-email">{u.email}</span>
                  </label>
                ))}
              {users.length === 0 && <p className="no-users-text">Loading users...</p>}
            </div>
            <div className="esign-modal-footer">
              <span className="esign-selected-count">
                {selectedEsignUsers.length > 0 ? `${selectedEsignUsers.length} user(s) selected` : 'Select users to send'}
              </span>
              <button
                className="btn-submit-upload"
                onClick={handleSendESign}
                disabled={selectedEsignUsers.length === 0 || sendingESign === esignUserModal.id}
              >
                {sendingESign === esignUserModal.id ? 'Sending…' : `Send ✍️ (${selectedEsignUsers.length})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDocuments;
