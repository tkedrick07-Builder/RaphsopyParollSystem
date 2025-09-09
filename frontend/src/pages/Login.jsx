import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api/client';

export default function LoginPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '', tenantId: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const resp = await api.post('/auth/login', form);
      const { tokens, user, tenant } = resp.data.data || {};
      localStorage.setItem('accessToken', tokens?.accessToken || '');
      localStorage.setItem('refreshToken', tokens?.refreshToken || '');
      if (tenant?.id) localStorage.setItem('tenantId', tenant.id);
      navigate('/');
    } catch (err) {
      const message = err?.response?.data?.message || err.message;
      if (/two-factor authentication token required/i.test(message)) {
        // Route to 2FA step carrying the original payload
        navigate('/2fa', { state: { base: form } });
      } else if (/invalid tenant/i.test(message)) {
        setError('Invalid or inactive tenant.');
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 420, margin: '48px auto' }}>
      <h2>Sign in</h2>
      <p style={{ color: 'var(--color-muted)' }}>Welcome back. Please enter your details.</p>
      <form onSubmit={onSubmit} style={{ display: 'grid', gap: 12, marginTop: 16 }}>
        <div>
          <label>Email</label>
          <input name="email" type="email" value={form.email} onChange={onChange} required style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        <div>
          <label>Password</label>
          <input name="password" type="password" value={form.password} onChange={onChange} required style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        <div>
          <label>Tenant ID</label>
          <input name="tenantId" type="text" value={form.tenantId} onChange={onChange} required style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        {error ? <div style={{ color: 'var(--color-error)' }}>{error}</div> : null}
        <button className="button" type="submit" disabled={loading}>
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}

