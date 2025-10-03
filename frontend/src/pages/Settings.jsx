import React from 'react';

export default function SettingsPage() {
  return (
    <div className="card">
      <h2>Settings</h2>
      <div style={{ display: 'grid', gap: 16, marginTop: 16 }}>
        <section>
          <h3>Organization</h3>
          <div style={{ color: 'var(--color-muted)' }}>Company details, currency, timezone (scaffold)</div>
        </section>
        <section>
          <h3>Roles & Permissions</h3>
          <div style={{ color: 'var(--color-muted)' }}>Manage roles and permissions (scaffold)</div>
        </section>
        <section>
          <h3>Security</h3>
          <div style={{ color: 'var(--color-muted)' }}>2FA enforcement, sessions, password policy (scaffold)</div>
        </section>
      </div>
    </div>
  );
}

