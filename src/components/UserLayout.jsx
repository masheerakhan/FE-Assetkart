import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Header from './Header';
import Sidebar from './Sidebar';
import '../styles/UserLayout.css';

const UserLayout = () => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <>
      <Header />
      <div className={`user-layout-body ${collapsed ? 'sidebar-collapsed' : ''}`}>
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />
        <main className="user-main">
          <Outlet />
        </main>
      </div>
    </>
  );
};

export default UserLayout;
