import React from 'react';
import { useQuery } from 'react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { listEmployees, listDepartments, listPositions } from './api';
import Pagination from '../../components/Pagination';

const STATUS_OPTIONS = ['active', 'terminated', 'suspended', 'on_leave'];

function useEmployees() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const page = Number(searchParams.get('page') || 1);
  const status = searchParams.get('status') || '';
  const departmentId = searchParams.get('departmentId') || '';
  const positionId = searchParams.get('positionId') || '';

  return useQuery([
    'employees',
    { q, page, status, departmentId, positionId }
  ], () => listEmployees({ q, page, status, departmentId, positionId }), {
    keepPreviousData: true,
  });
}

export default function EmployeesList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const page = Number(searchParams.get('page') || 1);
  const status = searchParams.get('status') || '';
  const departmentId = searchParams.get('departmentId') || '';
  const positionId = searchParams.get('positionId') || '';

  const { data, isLoading, error } = useEmployees();

  // Fetch filters: departments and positions (positions depend on departmentId)
  const { data: depsData } = useQuery(['departments', {}], () => listDepartments({ activeOnly: true, pageSize: 500 }));
  const { data: posData } = useQuery(['positions', { departmentId }], () => listPositions({ activeOnly: true, pageSize: 500, departmentId }), { keepPreviousData: true });

  const departments = depsData?.data || [];
  const positions = posData?.data || [];

  const onChangeParam = (name, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value); else next.delete(name);
    // Reset page when filters change
    if (['q', 'status', 'departmentId', 'positionId'].includes(name)) next.set('page', '1');
    setSearchParams(next);
  };

  const onPageChange = (p) => onChangeParam('page', String(p));

  if (isLoading) return <div className="card">Loading employees…</div>;
  if (error) return <div className="card" style={{ color: 'var(--color-error)' }}>{error.message}</div>;

  const items = data?.data || [];
  const meta = data?.pagination || { page: 1, totalPages: 1 };

  return (
    <div className="card">
      <div style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Employees</h2>
          <input
            placeholder="Search…"
            value={q}
            onChange={(e) => onChangeParam('q', e.target.value)}
            style={{ padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }}
          />
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <select value={status} onChange={(e) => onChangeParam('status', e.target.value)} style={{ padding: 10, borderRadius: 8 }}>
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={departmentId} onChange={(e) => onChangeParam('departmentId', e.target.value)} style={{ padding: 10, borderRadius: 8 }}>
            <option value="">All Departments</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select value={positionId} onChange={(e) => onChangeParam('positionId', e.target.value)} style={{ padding: 10, borderRadius: 8 }}>
            <option value="">All Positions</option>
            {positions.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </div>
      </div>
      <div style={{ marginTop: 16 }}>
        <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
              <th style={{ padding: '8px 4px' }}>Employee ID</th>
              <th style={{ padding: '8px 4px' }}>Name</th>
              <th style={{ padding: '8px 4px' }}>Department</th>
              <th style={{ padding: '8px 4px' }}>Position</th>
              <th style={{ padding: '8px 4px' }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((emp) => (
              <tr key={emp.id}>
                <td style={{ padding: '10px 4px' }}>{emp.employee_id}</td>
                <td style={{ padding: '10px 4px' }}>
                  <Link to={`/employees/${emp.id}`} style={{ color: 'var(--color-primary)' }}>
                    {emp.first_name} {emp.last_name}
                  </Link>
                </td>
                <td style={{ padding: '10px 4px' }}>{emp.department_name || emp.department?.name || '—'}</td>
                <td style={{ padding: '10px 4px' }}>{emp.position_title || emp.position?.title || '—'}</td>
                <td style={{ padding: '10px 4px' }}>{emp.employment_status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
        <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={onPageChange} />
      </div>
    </div>
  );
}

