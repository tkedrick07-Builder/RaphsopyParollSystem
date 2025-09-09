import React, { useEffect, useState } from 'react';
import api from '../lib/api/client';

export default function ProfilePage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ firstName: '', lastName: '', phone: '' });

  useEffect(() => {
    (async () => {
      try {
        const resp = await api.get('/auth/profile');
        setProfile(resp.data.data.user);
        setForm({
          firstName: resp.data.data.user?.first_name || '',
          lastName: resp.data.data.user?.last_name || '',
          phone: resp.data.data.user?.phone_primary || '',
        });
      } catch (err) {
        setError(err?.response?.data?.message || err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await api.put('/auth/profile', form);
      const resp = await api.get('/auth/profile');
      setProfile(resp.data.data.user);
    } catch (err) {
      setError(err?.response?.data?.message || err.message);
    }
  }

  if (loading) return <div className="card">Loading profile…</div>;
  if (error) return <div className="card" style={{ color: 'var(--color-error)' }}>{error}</div>;

  return (
    <div className="card">
      <h2>My Profile</h2>
      <div style={{ marginTop: 12 }}>
        <div><strong>Email:</strong> {profile?.email}</div>
        <div><strong>Role:</strong> {profile?.role}</div>
      </div>
      <form onSubmit={onSubmit} style={{ display: 'grid', gap: 12, marginTop: 16 }}>
        <div>
          <label>First Name</label>
          <input name="firstName" value={form.firstName} onChange={onChange} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        <div>
          <label>Last Name</label>
          <input name="lastName" value={form.lastName} onChange={onChange} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        <div>
          <label>Phone</label>
          <input name="phone" value={form.phone} onChange={onChange} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        <button className="button" type="submit">Save</button>
      </form>
    </div>
  );
}

