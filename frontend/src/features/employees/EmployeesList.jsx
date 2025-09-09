import React from 'react';
import { useQuery } from 'react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { listEmployees } from './api';

function useEmployees() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const page = Number(searchParams.get('page') || 1);

  return useQuery(['employees', { q, page }], () => listEmployees({ q, page }), {
    keepPreviousData: true,
  });
}

export default function EmployeesList() {
  const { data, isLoading, error } = useEmployees();

  if (isLoading) return <div className="card">Loading employees…</div>;
  if (error) return <div className="card" style={{ color: 'var(--color-error)' }}>{error.message}</div>;

  const items = data?.data || [];

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Employees</h2>
        <input placeholder="Search…" style={{ padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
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
    </div>
  );
}

