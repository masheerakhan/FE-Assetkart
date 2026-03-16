import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import adminService from '../../services/adminService';
import StatCard from '../../components/admin/StatCard';
import '../../styles/admin/AdminDashboard.css';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  const fetchDashboardStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await adminService.getDashboardStats();
      if (response.success) {
        setStats(response.data);
      } else {
        throw new Error(response.message || 'Failed to fetch stats');
      }
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      setError(error.message || 'Failed to load dashboard');
      toast.error('Failed to load dashboard statistics');
    } finally {
      setLoading(false);
    }
  };

  const icons = {
    users: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path d="M17 21V19C17 17.9391 16.5786 16.9217 15.8284 16.1716C15.0783 15.4214 14.0609 15 13 15H5C3.93913 15 2.92172 15.4214 2.17157 16.1716C1.42143 16.9217 1 17.9391 1 19V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2"/>
      </svg>
    ),
    verified: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path d="M9 11L12 14L22 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M21 12V19C21 20.1046 20.1046 21 19 21H5C3.89543 21 3 20.1046 3 19V5C3 3.89543 3.89543 3 5 3H16" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
      </svg>
    ),
    kyc: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="2"/>
        <circle cx="9" cy="11" r="2" stroke="currentColor" strokeWidth="2"/>
        <path d="M6 16C6 14.5 7.5 13 9 13C10.5 13 12 14.5 12 16" stroke="currentColor" strokeWidth="2"/>
        <path d="M15 10H18M15 13H18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
      </svg>
    ),
    properties: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path d="M3 9L12 2L21 9V20C21 20.5304 20.7893 21.0391 20.4142 21.4142C20.0391 21.7893 19.5304 22 19 22H5C4.46957 22 3.96086 21.7893 3.58579 21.4142C3.21071 21.0391 3 20.5304 3 20V9Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
    investments: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path d="M23 6L13.5 15.5L8.5 10.5L1 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M17 6H23V12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
    money: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path d="M12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2Z" stroke="currentColor" strokeWidth="2"/>
        <path d="M15 9.5C15 8.11929 13.6569 7 12 7C10.3431 7 9 8.11929 9 9.5C9 10.8807 10.3431 12 12 12C13.6569 12 15 13.1193 15 14.5C15 15.8807 13.6569 17 12 17C10.3431 17 9 15.8807 9 14.5M12 6V7M12 17V18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
      </svg>
    ),
  };

  const formatCurrency = (amount) => {
    if (!amount) return '₹0';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });

  if (loading) {
    return (
      <div className="admin-loading">
        <div className="admin-loading-spinner">Loading dashboard…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-error">
        <h3>Failed to Load Dashboard</h3>
        <p>{error}</p>
        <button className="btn-retry" onClick={fetchDashboardStats}>Retry</button>
      </div>
    );
  }

  return (
    <div className="admin-dashboard">

      {/* Header */}
      <div className="dashboard-header">
        <div className="dashboard-header-left">
          <h1>Dashboard</h1>
          <p className="dashboard-subtitle">{today}</p>
        </div>
        <div className="dashboard-header-right">
          <button className="btn-refresh-dash" onClick={fetchDashboardStats}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
              <path d="M1 4V10H7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M23 20V14H17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10M23 14L18.36 18.36A9 9 0 0 1 3.51 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {/* Stats — row 1 */}
      <div className="stats-grid">
        <StatCard icon={icons.users}      label="Total Users"           value={stats?.total_users || 0}        color="#6366f1" />
        <StatCard icon={icons.verified}   label="Verified Users"        value={stats?.verified_users || 0}     color="#10b981" />
        <StatCard icon={icons.kyc}        label="Pending KYC"           value={stats?.pending_kyc || 0}        color="#f59e0b" />
      </div>

      {/* Stats — row 2 */}
      <div className="stats-grid">
        <StatCard icon={icons.properties} label="Total Properties"      value={stats?.total_properties || 0}   color="#6366f1" />
        <StatCard icon={icons.properties} label="Published Properties"  value={stats?.published_properties || 0} color="#10b981" />
        <StatCard icon={icons.investments} label="Total Investments"    value={stats?.total_investments || 0}  color="#8b5cf6" />
      </div>

      {/* Stats — investment amount full-width */}
      <div className="stats-grid single-stat">
        <StatCard icon={icons.money} label="Total Investment Amount" value={formatCurrency(stats?.total_investment_amount)} color="#0ea5e9" />
      </div>

      {/* Quick Actions */}
      <div className="dashboard-actions">
        <div className="dashboard-actions-header">
          <h2>Quick Actions</h2>
        </div>
        <div className="actions-grid">
          <button className="action-card" onClick={() => navigate('/panel/users')}>
            <span className="action-icon">{icons.users}</span>
            <span className="action-label">Manage Users</span>
            <svg className="action-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M5 12H19M13 6L19 12L13 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <button className="action-card" onClick={() => navigate('/panel/kyc')}>
            <span className="action-icon">{icons.kyc}</span>
            <span className="action-label">Review KYC</span>
            <svg className="action-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M5 12H19M13 6L19 12L13 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <button className="action-card" onClick={() => navigate('/panel/properties')}>
            <span className="action-icon">{icons.properties}</span>
            <span className="action-label">Manage Properties</span>
            <svg className="action-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M5 12H19M13 6L19 12L13 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <button className="action-card" onClick={() => navigate('/panel/investments')}>
            <span className="action-icon">{icons.investments}</span>
            <span className="action-label">View Investments</span>
            <svg className="action-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M5 12H19M13 6L19 12L13 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>
      </div>

    </div>
  );
};

export default AdminDashboard;
