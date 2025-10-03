import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from 'react-query';
import Skeleton from '../../components/Skeleton';
import { getPosition, createPosition, updatePosition } from './api';
import { listDepartments } from '../employees/api';

const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contract', 'temporary'];

export default function PositionForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { data, isLoading } = useQuery(['position', id], () => getPosition(id), { enabled: isEdit });
  const { data: depsData } = useQuery(['departments', {}], () => listDepartments({ activeOnly: true, pageSize: 500 }));

  const departments = depsData?.data || [];

  const base = data?.data || { title: '', code: '', department_id: '', min_salary: '', max_salary: '', employment_type: '' };
  const [form, setForm] = React.useState(base);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (isEdit && data?.data) setForm({
      title: data.data.title || '',
      code: data.data.code || '',
      department_id: data.data.department_id || '',
      min_salary: data.data.min_salary ?? '',
      max_salary: data.data.max_salary ?? '',
      employment_type: data.data.employment_type || '',
    });
  }, [isEdit, data]);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    const payload = {
      ...form,
      min_salary: form.min_salary === '' ? null : Number(form.min_salary),
      max_salary: form.max_salary === '' ? null : Number(form.max_salary),
    };
    try {
      if (isEdit) await updatePosition(id, payload); else await createPosition(payload);
      navigate('/positions');
    } catch (err) {
      setError(err?.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  }

  if (isEdit && isLoading) {
    return (
      <div className="card">
        <Skeleton height={24} width={180} />
        <div style={{ display: 'grid', gap: 12, marginTop: 16 }}>
          {Array.from({ length: 6 }).map((_, i) => (<Skeleton key={i} height={40} width={'100%'} />))}
          <Skeleton height={36} width={120} />
        </div>
      </div>
    );
  }

  return (
    <div className="card" style={{ opacity: saving ? 0.85 : 1, transition: 'opacity 0.2s ease' }}>
      <h2>{isEdit ? 'Edit Position' : 'New Position'}</h2>
      {error ? <div style={{ color: 'var(--color-error)', marginTop: 8 }}>{error}</div> : null}
      <form onSubmit={onSubmit} style={{ display: 'grid', gap: 12, marginTop: 16 }}>
        <div>
          <label>Title</label>
          <input name="title" value={form.title} onChange={onChange} required style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        <div>
          <label>Code</label>
          <input name="code" value={form.code} onChange={onChange} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        <div>
          <label>Department</label>
          <select name="department_id" value={form.department_id} onChange={onChange} required style={{ width: '100%', padding: 10, borderRadius: 8 }}>
            <option value="">Select department…</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <label>Min Salary</label>
            <input name="min_salary" type="number" value={form.min_salary} onChange={onChange} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
          </div>
          <div style={{ flex: 1 }}>
            <label>Max Salary</label>
            <input name="max_salary" type="number" value={form.max_salary} onChange={onChange} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
          </div>
        </div>
        <div>
          <label>Employment Type</label>
          <select name="employment_type" value={form.employment_type} onChange={onChange} style={{ width: '100%', padding: 10, borderRadius: 8 }}>
            <option value="">Select…</option>
            {EMPLOYMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          <button className="button" type="button" onClick={() => navigate('/positions')} style={{ background: 'transparent', color: 'var(--color-text)', border: '1px solid #2b3759' }}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

