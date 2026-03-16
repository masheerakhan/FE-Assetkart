import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import adminService from '../../services/adminService';
import DataTable from '../../components/admin/DataTable';
import StatusBadge from '../../components/admin/StatusBadge';
import ActionModal from '../../components/admin/ActionModal';
import '../../styles/admin/AdminUsers.css';

const PAGE_SIZE = 15;

const AdminUsers = () => {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [filters, setFilters] = useState({
    search: '',
    is_verified: '',
    is_suspended: '',
    role: ''
  });
  
  // Modal states
  const [actionModal, setActionModal] = useState({
    isOpen: false,
    userId: null,
    action: null,
    title: '',
    message: '',
    requireReason: false
  });
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, [filters]);

const fetchUsers = async () => {
  setLoading(true);
  try {
    const response = await adminService.getUsers(filters);
    
    console.log('📦 Users Response:', response); // 👈 For debugging
    
    if (response.success && response.results) {
      setUsers(response.results);
    } else {
      console.warn('⚠️ Unexpected response format:', response);
      setUsers([]);
    }
  } catch (error) {
    console.error('❌ Error fetching users:', error);
    toast.error(error.response?.data?.message || 'Failed to load users');
  } finally {
    setLoading(false);
  }
};

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setCurrentPage(1);
  };

  const totalPages = Math.ceil(users.length / PAGE_SIZE);
  const paginatedUsers = users.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const openActionModal = (userId, action) => {
    const modalConfig = {
      verify: {
        title: 'Verify User',
        message: 'Are you sure you want to verify this user?',
        requireReason: false
      },
      suspend: {
        title: 'Suspend User',
        message: 'Are you sure you want to suspend this user? They will not be able to access their account.',
        requireReason: true
      },
      unsuspend: {
        title: 'Unsuspend User',
        message: 'Are you sure you want to unsuspend this user?',
        requireReason: false
      },
      block: {
        title: 'Block User',
        message: 'Are you sure you want to block this user? This is a permanent action.',
        requireReason: true
      },
      unblock: {
        title: 'Unblock User',
        message: 'Are you sure you want to unblock this user?',
        requireReason: false
      }
    };

    setActionModal({
      isOpen: true,
      userId,
      action,
      ...modalConfig[action]
    });
  };

  const handleUserAction = async (reason) => {
    setActionLoading(true);
    
    try {
      const response = await adminService.userAction(
        actionModal.userId,
        actionModal.action,
        reason
      );

      if (response.success) {
        toast.success(response.message);
        fetchUsers(); // Refresh list
        setActionModal({ ...actionModal, isOpen: false });
      }
    } catch (error) {
      toast.error(error.message || 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  const columns = [
    {
      key: 'id',
      label: 'ID',
      sortable: true,
      render: (value) => `#${value}`
    },
    {
      key: 'username',
      label: 'Username',
      sortable: true,
      render: (value) => <strong>{value}</strong>
    },
    {
      key: 'email',
      label: 'Email',
      sortable: true
    },
    {
      key: 'phone',
      label: 'Phone',
      sortable: false
    },
    {
      key: 'role_name',
      label: 'Role',
      sortable: false,
      render: (value) => value || 'N/A'

    },
    // {
    //   key: 'is_verified',
    //   label: 'Verified',
    //   sortable: true,
    //   // render: (value) => (
    //   //   <StatusBadge 
    //   //     status={value ? 'verified' : 'pending'} 
    //   //     label={value ? 'Verified' : 'Not Verified'}
    //   //   />
    //   // )
    // },
    // {
    //   key: 'is_suspended',
    //   label: 'Status',
    //   sortable: true,
    //   // render: (value) => (
    //   //   <StatusBadge 
    //   //     status={value ? 'suspended' : 'active'} 
    //   //     label={value ? 'Suspended' : 'Active'}
    //   //   />
    //   // )
    // },
    {
      key: 'date_joined',
      label: 'Joined',
      sortable: true,
      render: (value) => new Date(value).toLocaleDateString('en-IN')
    }
  ];

  const handleDeleteUser = async (user) => {
    if (!window.confirm('Delete user "' + user.username + '" and all their investments? This cannot be undone.')) return;
    try {
      const res = await adminService.deleteUser(user.id);
      if (res.success) {
        toast.success(res.message);
        fetchUsers();
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to delete user');
    }
  };

  const renderActions = (user) => (
    <div className="table-actions">
      <button
        className="btn-action btn-view"
        onClick={(e) => {
          e.stopPropagation();
          navigate(`/panel/users/${user.id}`);
        }}
        title="View Details"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path d="M1 12C1 12 5 4 12 4C19 4 23 12 23 12C23 12 19 20 12 20C5 20 1 12 1 12Z" stroke="currentColor" strokeWidth="2"/>
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/>
        </svg>
      </button>

      {!user.is_verified && (
        <button
          className="btn-action btn-approve"
          onClick={(e) => {
            e.stopPropagation();
            openActionModal(user.id, 'verify');
          }}
          title="Verify User"
        >
          ✓
        </button>
      )}

      {!user.is_suspended ? (
        <button
          className="btn-action btn-suspend"
          onClick={(e) => {
            e.stopPropagation();
            openActionModal(user.id, 'suspend');
          }}
          title="Suspend User"
        >
          ⏸
        </button>
      ) : (
        <button
          className="btn-action btn-approve"
          onClick={(e) => {
            e.stopPropagation();
            openActionModal(user.id, 'unsuspend');
          }}
          title="Unsuspend User"
        >
          ▶
        </button>
      )}

      <button
        className="btn-action btn-delete"
        onClick={(e) => {
          e.stopPropagation();
          handleDeleteUser(user);
        }}
        title="Delete User"
        style={{ background: '#fef2f2', color: '#ef4444', border: 'none' }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path d="M3 6H5H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          <path d="M8 6V4C8 3.46957 8.21071 2.96086 8.58579 2.58579C8.96086 2.21071 9.46957 2 10 2H14C14.5304 2 15.0391 2.21071 15.4142 2.58579C15.7893 2.96086 16 3.46957 16 4V6M19 6L18.1017 19.1493C18.0442 19.9019 17.4 20.5 16.6457 20.5H7.35432C6.59999 20.5 5.95579 19.9019 5.89833 19.1493L5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        </svg>
      </button>
    </div>
  );

  return (
    <div className="admin-users-page">
      <div className="page-header">
        <div>
          <h1>User Management</h1>
          <p className="page-subtitle">Manage and monitor all platform users</p>
        </div>
         {/* Add User Button */}
          <button
            className="btn-primary"
            onClick={() => navigate('/panel/users/create')}
          >
            + Add User
          </button>
      </div>

      {/* Filters */}
      <div className="page-filters">
        <div className="filter-group">
          <input
            type="text"
            placeholder="Search by name, email, phone..."
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            className="filter-search"
          />
        </div>

        <div className="filter-group">
          <select
            value={filters.is_verified}
            onChange={(e) => handleFilterChange('is_verified', e.target.value)}
            className="filter-select"
          >
            <option value="">All Verification Status</option>
            <option value="true">Verified</option>
            <option value="false">Not Verified</option>
          </select>
        </div>

        <div className="filter-group">
          <select
            value={filters.is_suspended}
            onChange={(e) => handleFilterChange('is_suspended', e.target.value)}
            className="filter-select"
          >
            <option value="">All Status</option>
            <option value="false">Active</option>
            <option value="true">Suspended</option>
          </select>
        </div>

        <button className="btn-filter-reset" onClick={() => setFilters({ search: '', is_verified: '', is_suspended: '', role: '' })}>
          Reset Filters
        </button>
      </div>

      {/* Data Table */}
      <DataTable
        columns={columns}
        data={paginatedUsers}
        loading={loading}
        onRowClick={(user) => navigate(`/panel/users/${user.id}`)}
        actions={renderActions}
        emptyMessage="No users found"
      />

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="pagination-bar">
          <span className="pagination-info">
            Showing {((currentPage - 1) * PAGE_SIZE) + 1}–{Math.min(currentPage * PAGE_SIZE, users.length)} of {users.length} users
          </span>
          <div className="pagination-controls">
            <button
              className="pagination-btn"
              onClick={() => setCurrentPage(1)}
              disabled={currentPage === 1}
            >«</button>
            <button
              className="pagination-btn"
              onClick={() => setCurrentPage(p => p - 1)}
              disabled={currentPage === 1}
            >‹</button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
              .reduce((acc, p, idx, arr) => {
                if (idx > 0 && p - arr[idx - 1] > 1) acc.push('...');
                acc.push(p);
                return acc;
              }, [])
              .map((p, i) =>
                p === '...' ? (
                  <span key={`ellipsis-${i}`} className="pagination-ellipsis">…</span>
                ) : (
                  <button
                    key={p}
                    className={`pagination-btn ${currentPage === p ? 'active' : ''}`}
                    onClick={() => setCurrentPage(p)}
                  >{p}</button>
                )
              )}
            <button
              className="pagination-btn"
              onClick={() => setCurrentPage(p => p + 1)}
              disabled={currentPage === totalPages}
            >›</button>
            <button
              className="pagination-btn"
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage === totalPages}
            >»</button>
          </div>
        </div>
      )}

      {/* Action Modal */}
      <ActionModal
        isOpen={actionModal.isOpen}
        onClose={() => setActionModal({ ...actionModal, isOpen: false })}
        onConfirm={handleUserAction}
        title={actionModal.title}
        message={actionModal.message}
        requireReason={actionModal.requireReason}
        loading={actionLoading}
      />
    </div>
  );
};

export default AdminUsers;
