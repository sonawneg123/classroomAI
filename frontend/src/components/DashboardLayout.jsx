import React, { useState } from 'react';
import { Menu, X, LogOut, GraduationCap } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * navItems: [{ key, label, icon: LucideIcon }]
 * activeKey / onNavigate: control which section is shown
 */
export default function DashboardLayout({ navItems, activeKey, onNavigate, roleLabel, children }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const handleNav = (key) => {
    onNavigate(key);
    setOpen(false);
  };

  return (
    <div className="app-shell">
      <div className="topbar-mobile">
        <div className="sidebar-brand" style={{ marginBottom: 0 }}>
          <GraduationCap size={20} />
          ClassTrack AI
        </div>
        <button className="icon-btn" style={{ color: 'var(--cream)' }} onClick={() => setOpen(!open)} aria-label="Toggle menu">
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <GraduationCap size={22} />
          ClassTrack AI
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <button
              key={item.key}
              className={`sidebar-link ${activeKey === item.key ? 'active' : ''}`}
              onClick={() => handleNav(item.key)}
            >
              <item.icon size={17} />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            {roleLabel}
            <strong>{user?.name}</strong>
          </div>
          <button className="sidebar-link" onClick={logout}>
            <LogOut size={17} />
            Log out
          </button>
        </div>
      </aside>

      <main className="page-main">{children}</main>
    </div>
  );
}
