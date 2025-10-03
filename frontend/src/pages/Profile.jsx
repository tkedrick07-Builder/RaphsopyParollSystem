import React, { useEffect, useState } from 'react';
import api from '../lib/api/client';
import Skeleton from '../components/Skeleton';
import { notify } from '../lib/ui/toast';
import { Link } from 'react-router-dom';

export default function ProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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
    setSaving(true);
    try {
      await api.put('/auth/profile', form);
      const resp = await api.get('/auth/profile');
      setProfile(resp.data.data.user);
      notify.success('Profile updated');
    } catch (err) {
      const msg = err?.response?.data?.message || err.message;
      setError(msg);
      notify.error(msg || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="card">
        <Skeleton height={28} width={180} />
        <div style={{ marginTop: 12 }}>
          <Skeleton height={16} width={220} />
          <Skeleton height={16} width={180} style={{ marginTop: 8 }} />
        </div>
        <div style={{ display: 'grid', gap: 12, marginTop: 16 }}>
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} height={40} width={'100%'} />
          ))}
          <Skeleton height={36} width={120} />
        </div>
      </div>
    );
  }

  if (error) return <div className="card" style={{ color: 'var(--color-error)' }}>{error}</div>;

  return (
    <div className="card" style={{ opacity: saving ? 0.85 : 1, transition: 'opacity 0.2s ease' }}>
      <h2>My Profile</h2>
      <div style={{ marginTop: 12 }}>
        <div><strong>Email:</strong> {profile?.email}</div>
        <div><strong>Role:</strong> {profile?.role}</div>
        <div style={{ marginTop: 8 }}>
          <Link to="/security" className="button" style={{ background: 'transparent', color: 'var(--color-text)', border: '1px solid #2b3759' }}>Manage Two-Factor</Link>
        </div>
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
        <button className="button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
      </form>
    </div>
  );
}

