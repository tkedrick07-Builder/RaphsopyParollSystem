import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../lib/auth/AuthContext';
import { FiHome, FiUserCheck, FiLayers, FiBriefcase, FiUsers, FiDollarSign, FiShield, FiSettings, FiLogOut } from 'react-icons/fi';

export default function Sidebar() {
  const { user, hasRole, logout } = useAuth();

  const items = [
    { to: '/', label: 'Dashboard', icon: <FiHome />, roles: ['admin', 'hr_manager', 'payroll_officer', 'supervisor', 'employee'] },
    { to: '/employees', label: 'Employees', icon: <FiUserCheck />, roles: ['admin', 'hr_manager', 'supervisor', 'payroll_officer'] },
    { to: '/departments', label: 'Departments', icon: <FiLayers />, roles: ['admin', 'hr_manager'] },
    { to: '/positions', label: 'Positions', icon: <FiBriefcase />, roles: ['admin', 'hr_manager'] },
    { to: '/users', label: 'Users', icon: <FiUsers />, roles: ['admin', 'hr_manager'] },
    { to: '/payroll', label: 'Payroll', icon: <FiDollarSign />, roles: ['admin', 'payroll_officer'] },
    { to: '/security', label: 'Security', icon: <FiShield />, roles: ['admin', 'hr_manager', 'payroll_officer', 'supervisor', 'employee'] },
    { to: '/settings', label: 'Settings', icon: <FiSettings />, roles: ['admin'] },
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
            display: 'flex', alignItems: 'center', gap: 8,
          })}>
            <span style={{ display: 'inline-flex', alignItems: 'center' }}>{i.icon}</span>
            <span>{i.label}</span>
          </NavLink>
        ))}
        <button type="button" onClick={logout} className="button" style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <FiLogOut /> Logout
        </button>
      </nav>
    </aside>
  );
}

