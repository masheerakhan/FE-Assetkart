// CPLeadCard.jsx
// =====================================================
// CP Lead Card Component
// Displays lead info with edit/delete/convert actions
// =====================================================

import { useState, useEffect, useRef } from 'react';
import { FiEdit2, FiTrash2, FiPhone, FiMail, FiCheckCircle, FiClock, FiSearch, FiX } from 'react-icons/fi';
import cpLeadService from '../../services/cpLeadService';
import cpService from '../../services/cpService';
import '../../styles/cp/CPLeadCard.css';

const CPLeadCard = ({ lead, onEdit, onDelete, onConvert }) => {
  const [converting, setConverting] = useState(false);
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customers, setCustomers] = useState([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const searchRef = useRef(null);

  useEffect(() => {
    if (showConvertModal) {
      setCustomerSearch(lead.name || '');
      fetchCustomers(lead.name || '');
      setTimeout(() => searchRef.current?.focus(), 100);
    }
  }, [showConvertModal]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (showConvertModal) fetchCustomers(customerSearch);
    }, 300);
    return () => clearTimeout(t);
  }, [customerSearch]);

  const fetchCustomers = async (search = '') => {
    setCustomersLoading(true);
    try {
      const res = await cpService.getCustomers({ search });
      if (res.success) setCustomers(res.customers || []);
    } finally {
      setCustomersLoading(false);
    }
  };

  const handleConvert = async () => {
    if (!selectedCustomer) return;
    setConverting(true);
    try {
      const result = await cpLeadService.convertLead(lead.id, selectedCustomer.id);
      if (result.success) {
        setShowConvertModal(false);
        if (onConvert) onConvert(lead.id);
      } else {
        alert(result.error || 'Failed to convert lead');
      }
    } catch {
      alert('Failed to convert lead');
    } finally {
      setConverting(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getStatusColor = cpLeadService.getStatusColor;

  return (
    <div className="cp-lead-card">
      {/* Status Badge */}
      <div className="lead-status-header">
        <span 
          className="lead-status-badge"
          style={{ 
            background: getStatusColor(lead.lead_status),
            color: 'white'
          }}
        >
          {lead.lead_status.replace(/_/g, ' ').toUpperCase()}
        </span>
        <div className="lead-actions-menu">
          {lead.lead_status !== 'converted' && lead.lead_status !== 'lost' && (
            <>
              <button
                className="action-btn-lead edit"
                onClick={() => onEdit(lead)}
                title="Edit lead"
              >
                <FiEdit2 size={16} />
              </button>
              <button
                className="action-btn-lead delete"
                onClick={() => onDelete(lead.id)}
                title="Delete lead"
              >
                <FiTrash2 size={16} />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Lead Info */}
      <div className="lead-info-section">
        <h3 className="lead-name">{lead.name}</h3>
        
        <div className="lead-contact-info">
          {lead.phone && (
            <div className="contact-item">
              <FiPhone size={14} />
              <a href={`tel:${lead.phone}`}>{lead.phone}</a>
            </div>
          )}
          {lead.email && (
            <div className="contact-item">
              <FiMail size={14} />
              <a href={`mailto:${lead.email}`}>{lead.email}</a>
            </div>
          )}
        </div>

        {lead.property_interested && (
          <div className="property-interest">
            <span className="interest-label">Interested in:</span>
            <span className="interest-value">{lead.property_interested}</span>
          </div>
        )}

        {lead.notes && (
          <div className="lead-notes">
            <p>{lead.notes}</p>
          </div>
        )}
      </div>

      {/* Timeline Info */}
      <div className="lead-timeline">
        <div className="timeline-item-lead">
          <FiClock size={14} />
          <span>Created: {formatDate(lead.created_at)}</span>
        </div>
        {lead.last_contact_date && (
          <div className="timeline-item-lead">
            <FiCheckCircle size={14} />
            <span>Last contact: {formatDate(lead.last_contact_date)}</span>
          </div>
        )}
      </div>

      {/* Convert Button */}
      {lead.lead_status !== 'converted' && lead.lead_status !== 'lost' && (
        <button
          className="btn-convert-lead"
          onClick={() => setShowConvertModal(true)}
          disabled={converting}
        >
          Convert to Customer
        </button>
      )}

      {/* Convert Modal */}
      {showConvertModal && (
        <div className="convert-modal-overlay" onClick={() => setShowConvertModal(false)}>
          <div className="convert-modal" onClick={e => e.stopPropagation()}>
            <div className="convert-modal-header">
              <h3>Convert Lead to Customer</h3>
              <button className="modal-close-btn" onClick={() => setShowConvertModal(false)}>
                <FiX size={18} />
              </button>
            </div>
            <p className="convert-modal-sub">Search and select the registered user account for <strong>{lead.name}</strong></p>

            <div className="customer-search-wrap">
              <FiSearch size={16} className="customer-search-icon" />
              <input
                ref={searchRef}
                type="text"
                className="customer-search-input"
                placeholder="Search by name or phone..."
                value={customerSearch}
                onChange={e => setCustomerSearch(e.target.value)}
              />
            </div>

            <div className="customer-list">
              {customersLoading ? (
                <div className="customer-list-loading">Searching...</div>
              ) : customers.length === 0 ? (
                <div className="customer-list-empty">No customers found</div>
              ) : (
                customers.map(c => (
                  <div
                    key={c.id}
                    className={`customer-list-item${selectedCustomer?.id === c.id ? ' selected' : ''}`}
                    onClick={() => setSelectedCustomer(c)}
                  >
                    <div className="customer-item-name">{c.name}</div>
                    {c.phone && <div className="customer-item-phone">{c.phone}</div>}
                  </div>
                ))
              )}
            </div>

            <div className="convert-modal-footer">
              <button className="btn-modal-cancel" onClick={() => setShowConvertModal(false)}>Cancel</button>
              <button
                className="btn-modal-confirm"
                onClick={handleConvert}
                disabled={!selectedCustomer || converting}
              >
                {converting ? 'Converting...' : `Confirm${selectedCustomer ? ` — ${selectedCustomer.name}` : ''}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Converted Badge */}
      {lead.lead_status === 'converted' && lead.converted_at && (
        <div className="converted-badge">
          <FiCheckCircle size={16} />
          <span>Converted on {formatDate(lead.converted_at)}</span>
        </div>
      )}
    </div>
  );
};

export default CPLeadCard;