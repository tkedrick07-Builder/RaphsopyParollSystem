import React from 'react';

export default function DashboardPage() {
  const tenantId = localStorage.getItem('tenantId');
  return (
    <div className="card">
      <h2>Dashboard</h2>
      <p style={{ color: 'var(--color-muted)' }}>
        Welcome to Rapsody Payroll. Tenant: <strong>{tenantId || '—'}</strong>
      </p>
      <ul style={{ marginTop: 12 }}>
        <li>• Quick links to Employees, Departments, Positions (coming next)</li>
        <li>• License usage and recent activity (coming next)</li>
      </ul>
    </div>
  );
}

