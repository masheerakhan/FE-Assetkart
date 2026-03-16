import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import AdminSidebar from '../../components/admin/AdminSidebar';
import AdminHeader from '../../components/admin/AdminHeader';
import adminService from '../../services/adminService';
import '../../styles/admin/AdminLayout.css';

const AdminLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notificationCounts, setNotificationCounts] = useState({
    cpApplications: 0,
    investments: 0,
    kyc: 0,
    total: 0,
  });

  useEffect(() => {
    // Check if user is admin
    if (!user || user.role?.slug !== 'admin') {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  useEffect(() => {
    if (!user || user.role?.slug !== 'admin') {
      return undefined;
    }

    let isActive = true;

    const fetchNotificationCounts = async () => {
      const result = await adminService.getAllNotificationCounts();
      if (isActive && result.success) {
        setNotificationCounts({
          cpApplications: result.cpApplications || 0,
          investments: result.investments || 0,
          kyc: result.kyc || 0,
          total: result.total || 0,
        });
      }
    };

    fetchNotificationCounts();

    return () => {
      isActive = false;
    };
  }, [user]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="admin-layout">
      <AdminSidebar 
        collapsed={sidebarCollapsed} 
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        currentPath={location.pathname}
        notificationCounts={notificationCounts}
      />
      
      {/* ✅ CRITICAL: This className must include sidebar-collapsed when sidebar is collapsed */}
      <div className={`admin-main${sidebarCollapsed ? ' sidebar-collapsed' : ''}`}>
        <AdminHeader 
          user={user} 
          onLogout={handleLogout}
          notificationCounts={notificationCounts}
        />
        
        <div className="admin-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default AdminLayout;
