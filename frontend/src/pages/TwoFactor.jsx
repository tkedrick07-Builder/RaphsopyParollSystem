import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../lib/api/client';
import { notify } from '../lib/ui/toast';

export default function TwoFactorPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const base = location.state?.base || { email: '', password: '', tenantId: '' };
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const resp = await api.post('/auth/login', { ...base, twoFactorToken: token });
      const { tokens, tenant } = resp.data.data || {};
      localStorage.setItem('accessToken', tokens?.accessToken || '');
      localStorage.setItem('refreshToken', tokens?.refreshToken || '');
      if (tenant?.id) localStorage.setItem('tenantId', tenant.id);
      notify.success('Two-factor verified');
      navigate('/');
    } catch (err) {
      const message = err?.response?.data?.message || err.message;
      setError(message || 'Invalid 2FA token');
      notify.error(message || 'Invalid 2FA token');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 420, margin: '48px auto' }}>
      <h2>Two-Factor Authentication</h2>
      <p style={{ color: 'var(--color-muted)' }}>Enter the 6-digit code from your authenticator app.</p>
      <form onSubmit={onSubmit} style={{ display: 'grid', gap: 12, marginTop: 16 }}>
        <div>
          <label>2FA Token</label>
          <input value={token} onChange={(e) => setToken(e.target.value)} inputMode="numeric" pattern="\d{6}" placeholder="123456" required style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        {error ? <div style={{ color: 'var(--color-error)' }}>{error}</div> : null}
        <button className="button" type="submit" disabled={loading}>
          {loading ? 'Verifying…' : 'Verify'}
        </button>
      </form>
    </div>
  );
}

