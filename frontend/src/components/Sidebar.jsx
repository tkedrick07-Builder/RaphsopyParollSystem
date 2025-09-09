import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../lib/auth/AuthContext';

export default function Sidebar() {
  const { user, hasRole, logout } = useAuth();

  const items = [
    { to: '/', label: 'Dashboard', roles: ['admin', 'hr_manager', 'payroll_officer', 'supervisor', 'employee'] },
    { to: '/employees', label: 'Employees', roles: ['admin', 'hr_manager', 'supervisor', 'payroll_officer'] },
    { to: '/departments', label: 'Departments', roles: ['admin', 'hr_manager'] },
    { to: '/positions', label: 'Positions', roles: ['admin', 'hr_manager'] },
    { to: '/users', label: 'Users', roles: ['admin', 'hr_manager'] },
    { to: '/payroll', label: 'Payroll', roles: ['admin', 'payroll_officer'] },
    { to: '/settings', label: 'Settings', roles: ['admin'] },
  ];

  return (
    <aside style={{ width: 240, background: 'var(--color-surface)', height: 'calc(100vh - 64px)', padding: 16, borderRight: '1px solid rgba(255,255,255,0.06)' }}>
      <div style={{ marginBottom: 16, color: 'var(--color-muted)' }}>
        <div style={{ fontWeight: 600 }}>{user?.email || 'Guest'}</div>
        <div style={{ fontSize: 12, opacity: 0.8 }}>{user?.role || '—'}</div>
      </div>
      <nav style={{ display: 'grid', gap: 8 }}>
        {items.filter(i => hasRole(i.roles)).map((i) => (
          <NavLink key={i.to} to={i.to} end style={({ isActive }) => ({
            padding: 10,
            borderRadius: 8,
            color: isActive ? 'var(--color-primary-contrast)' : 'var(--color-text)',
            background: isActive ? 'var(--color-primary)' : 'transparent',
          })}>
            {i.label}
          </NavLink>
        ))}
        <button type="button" onClick={logout} className="button" style={{ marginTop: 12 }}>Logout</button>
      </nav>
    </aside>
  );
}

