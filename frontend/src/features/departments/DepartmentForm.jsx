import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from 'react-query';
import Skeleton from '../../components/Skeleton';
import { getDepartment, createDepartment, updateDepartment } from './api';
import { notify } from '../../lib/ui/toast';

export default function DepartmentForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { data, isLoading } = useQuery(['department', id], () => getDepartment(id), {
    enabled: isEdit,
  });

  const base = data?.data || { name: '', code: '' };
  const [form, setForm] = React.useState(base);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => { if (isEdit && data?.data) setForm({ name: data.data.name || '', code: data.data.code || '' }); }, [isEdit, data]);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (isEdit) await updateDepartment(id, form); else await createDepartment(form);
      notify.success('Department saved');
      navigate('/departments');
    } catch (err) {
      const msg = err?.response?.data?.message || err.message;
      setError(msg);
      notify.error(msg || 'Failed to save department');
    } finally {
      setSaving(false);
    }
  }

  if (isEdit && isLoading) {
    return (
      <div className="card">
        <Skeleton height={24} width={180} />
        <div style={{ display: 'grid', gap: 12, marginTop: 16 }}>
          <Skeleton height={40} width={'100%'} />
          <Skeleton height={40} width={'100%'} />
          <Skeleton height={36} width={120} />
        </div>
      </div>
    );
  }

  return (
    <div className="card" style={{ opacity: saving ? 0.85 : 1, transition: 'opacity 0.2s ease' }}>
      <h2>{isEdit ? 'Edit Department' : 'New Department'}</h2>
      {error ? <div style={{ color: 'var(--color-error)', marginTop: 8 }}>{error}</div> : null}
      <form onSubmit={onSubmit} style={{ display: 'grid', gap: 12, marginTop: 16 }}>
        <div>
          <label>Name</label>
          <input name="name" value={form.name} onChange={onChange} required style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        <div>
          <label>Code</label>
          <input name="code" value={form.code} onChange={onChange} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          <button className="button" type="button" onClick={() => navigate('/departments')} style={{ background: 'transparent', color: 'var(--color-text)', border: '1px solid #2b3759' }}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

