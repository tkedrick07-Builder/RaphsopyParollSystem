import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from 'react-query';
import Skeleton from '../../components/Skeleton';
import { getEmployee, createEmployee, updateEmployee, listDepartments, listPositions } from './api';

const STATUS_OPTIONS = ['active', 'terminated', 'suspended', 'on_leave'];
const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contract', 'temporary'];

export default function EmployeeForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const { data, isLoading } = useQuery(['employee', id], () => getEmployee(id), { enabled: isEdit });

  const [deptId, setDeptId] = React.useState('');
  const { data: depsData } = useQuery(['departments', {}], () => listDepartments({ activeOnly: true, pageSize: 500 }));
  const departments = depsData?.data || [];
  const { data: posData } = useQuery(['positions', { departmentId: deptId }], () => listPositions({ activeOnly: true, pageSize: 500, departmentId: deptId }), { keepPreviousData: true });
  const positions = posData?.data || [];

  const base = data?.data || { 
    employee_id: '', 
    first_name: '', 
    last_name: '', 
    national_id: '', 
    position_id: '', 
    hire_date: '', 
    basic_salary: '',
    department_id: '' // Added for position filtering
  };
  const [form, setForm] = React.useState(base);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (isEdit && data?.data) {
      const f = {
        employee_id: data.data.employee_id || '',
        first_name: data.data.first_name || '',
        last_name: data.data.last_name || '',
        national_id: data.data.national_id || '',
        department_id: data.data.department_id || '',
        position_id: data.data.position_id || '',
        hire_date: data.data.hire_date || '',
        basic_salary: data.data.basic_salary ?? '',
      };
      setForm(f);
      setDeptId(f.department_id);
    }
  }, [isEdit, data]);

  React.useEffect(() => {
    if (!isEdit) return; // don't override during create unless blank
    if (!deptId && form.department_id) setDeptId(form.department_id);
  }, [form.department_id]);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        employee_id: form.employee_id?.trim() || undefined, // Let backend auto-generate if empty
        first_name: form.first_name?.trim(),
        last_name: form.last_name?.trim(),
        national_id: form.national_id?.trim(),
        department_id: form.department_id,
        position_id: form.position_id,
        hire_date: form.hire_date,
        basic_salary: form.basic_salary === '' ? null : Number(form.basic_salary),
      };
      if (isEdit) await updateEmployee(id, payload); else await createEmployee(payload);
      navigate('/employees');
    } catch (err) {
      setError(err?.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  }

  if (isEdit && isLoading) {
    return (
      <div className="card">
        <Skeleton height={24} width={200} />
        <div style={{ display: 'grid', gap: 12, marginTop: 16 }}>
          {Array.from({ length: 7 }).map((_, i) => (<Skeleton key={i} height={40} width={'100%'} />))}
          <Skeleton height={36} width={120} />
        </div>
      </div>
    );
  }

  return (
    <div className="card" style={{ opacity: saving ? 0.85 : 1, transition: 'opacity 0.2s ease' }}>
      <h2>{isEdit ? 'Edit Employee' : 'New Employee'}</h2>
      {error ? <div style={{ color: 'var(--color-error)', marginTop: 8 }}>{error}</div> : null}
      <form onSubmit={onSubmit} style={{ display: 'grid', gap: 16, marginTop: 16 }}>
        {/* Employee Number */}
        <div>
          <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, color: '#e5e7eb' }}>Employee Number</label>
          <input 
            name="employee_id" 
            value={form.employee_id} 
            onChange={onChange} 
            placeholder="Leave blank to auto-generate (e.g., EMP-ABC123)"
            style={{ 
              width: '100%', 
              padding: 12, 
              borderRadius: 8, 
              border: '1px solid #2b3759', 
              background: '#0f1730', 
              color: 'white',
              fontSize: 14 
            }} 
          />
          <small style={{ color: '#9ca3af', fontSize: 12 }}>Optional - Will be auto-generated if not provided</small>
        </div>

        {/* Name Fields */}
        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, color: '#e5e7eb' }}>First Name *</label>
            <input 
              name="first_name" 
              value={form.first_name} 
              onChange={onChange} 
              required 
              style={{ 
                width: '100%', 
                padding: 12, 
                borderRadius: 8, 
                border: '1px solid #2b3759', 
                background: '#0f1730', 
                color: 'white',
                fontSize: 14 
              }} 
            />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, color: '#e5e7eb' }}>Last Name *</label>
            <input 
              name="last_name" 
              value={form.last_name} 
              onChange={onChange} 
              required 
              style={{ 
                width: '100%', 
                padding: 12, 
                borderRadius: 8, 
                border: '1px solid #2b3759', 
                background: '#0f1730', 
                color: 'white',
                fontSize: 14 
              }} 
            />
          </div>
        </div>

        {/* NRC Number */}
        <div>
          <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, color: '#e5e7eb' }}>NRC Number *</label>
          <input 
            name="national_id" 
            value={form.national_id} 
            onChange={onChange} 
            required
            placeholder="e.g., 123456/78/9"
            style={{ 
              width: '100%', 
              padding: 12, 
              borderRadius: 8, 
              border: '1px solid #2b3759', 
              background: '#0f1730', 
              color: 'white',
              fontSize: 14 
            }} 
          />
          <small style={{ color: '#9ca3af', fontSize: 12 }}>National Registration Card number</small>
        </div>

        {/* Position Selection */}
        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, color: '#e5e7eb' }}>Department *</label>
            <select 
              name="department_id" 
              value={form.department_id} 
              onChange={(e) => { onChange(e); setDeptId(e.target.value); }} 
              required 
              style={{ 
                width: '100%', 
                padding: 12, 
                borderRadius: 8, 
                border: '1px solid #2b3759', 
                background: '#0f1730', 
                color: 'white',
                fontSize: 14 
              }}
            >
              <option value="">Select department…</option>
              {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, color: '#e5e7eb' }}>Position *</label>
            <select 
              name="position_id" 
              value={form.position_id} 
              onChange={onChange} 
              required 
              style={{ 
                width: '100%', 
                padding: 12, 
                borderRadius: 8, 
                border: '1px solid #2b3759', 
                background: '#0f1730', 
                color: 'white',
                fontSize: 14 
              }}
            >
              <option value="">Select position…</option>
              {positions.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </div>
        </div>

        {/* Employment Details */}
        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, color: '#e5e7eb' }}>Date of Engagement *</label>
            <input 
              name="hire_date" 
              type="date" 
              value={form.hire_date} 
              onChange={onChange} 
              required
              style={{ 
                width: '100%', 
                padding: 12, 
                borderRadius: 8, 
                border: '1px solid #2b3759', 
                background: '#0f1730', 
                color: 'white',
                fontSize: 14 
              }} 
            />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, color: '#e5e7eb' }}>Basic Salary (ZMW) *</label>
            <input 
              name="basic_salary" 
              type="number" 
              step="0.01"
              min="0"
              value={form.basic_salary} 
              onChange={onChange} 
              required
              placeholder="e.g., 5000.00"
              style={{ 
                width: '100%', 
                padding: 12, 
                borderRadius: 8, 
                border: '1px solid #2b3759', 
                background: '#0f1730', 
                color: 'white',
                fontSize: 14 
              }} 
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          <button className="button" type="button" onClick={() => navigate('/employees')} style={{ background: 'transparent', color: 'var(--color-text)', border: '1px solid #2b3759' }}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

