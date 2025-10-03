import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from 'react-query';
import Skeleton from '../../components/Skeleton';
import { getUser, createUser, updateUser } from './api';
import { notify } from '../../lib/ui/toast';

const ROLES = ['admin', 'hr_manager', 'payroll_officer', 'supervisor', 'employee'];
const STATUSES = ['active', 'disabled'];

export default function UserForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const { data, isLoading } = useQuery(['user', id], () => getUser(id), { enabled: isEdit });

  const base = data?.data || { first_name: '', last_name: '', email: '', role: 'employee', status: 'active' };
  const [form, setForm] = React.useState(base);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (isEdit && data?.data) setForm({
      first_name: data.data.first_name || '',
      last_name: data.data.last_name || '',
      email: data.data.email || '',
      role: data.data.role || 'employee',
      status: data.data.status || 'active',
    });
  }, [isEdit, data]);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  function validate() {
    if (!form.first_name?.trim()) return 'First name is required';
    if (!form.last_name?.trim()) return 'Last name is required';
    if (!form.email?.trim()) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return 'Email format is invalid';
    if (!ROLES.includes(form.role)) return 'Role is invalid';
    if (!STATUSES.includes(form.status)) return 'Status is invalid';
    return '';
  }

  async function onSubmit(e) {
    e.preventDefault();
    const v = validate();
    if (v) { setError(v); return; }
    setError('');
    setSaving(true);
    try {
      if (isEdit) await updateUser(id, form); else await createUser(form);
      notify.success('User saved');
      navigate('/users');
    } catch (err) {
      const msg = err?.response?.data?.message || err.message;
      setError(msg);
      notify.error(msg || 'Failed to save user');
    } finally {
      setSaving(false);
    }
  }

  if (isEdit && isLoading) {
    return (
      <div className="card">
        <Skeleton height={24} width={200} />
        <div style={{ display: 'grid', gap: 12, marginTop: 16 }}>
          {Array.from({ length: 5 }).map((_, i) => (<Skeleton key={i} height={40} width={'100%'} />))}
          <Skeleton height={36} width={120} />
        </div>
      </div>
    );
  }

  return (
    <div className="card" style={{ opacity: saving ? 0.85 : 1, transition: 'opacity 0.2s ease' }}>
      <h2>{isEdit ? 'Edit User' : 'New User'}</h2>
      {error ? <div style={{ color: 'var(--color-error)', marginTop: 8 }}>{error}</div> : null}
      <form onSubmit={onSubmit} style={{ display: 'grid', gap: 12, marginTop: 16 }}>
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <label>First Name</label>
            <input name="first_name" value={form.first_name} onChange={onChange} required style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
          </div>
          <div style={{ flex: 1 }}>
            <label>Last Name</label>
            <input name="last_name" value={form.last_name} onChange={onChange} required style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
          </div>
        </div>
        <div>
          <label>Email</label>
          <input name="email" type="email" value={form.email} onChange={onChange} required style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <label>Role</label>
            <select name="role" value={form.role} onChange={onChange} required style={{ width: '100%', padding: 10, borderRadius: 8 }}>
              {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <label>Status</label>
            <select name="status" value={form.status} onChange={onChange} required style={{ width: '100%', padding: 10, borderRadius: 8 }}>
              {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          <button className="button" type="button" onClick={() => navigate('/users')} style={{ background: 'transparent', color: 'var(--color-text)', border: '1px solid #2b3759' }}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

