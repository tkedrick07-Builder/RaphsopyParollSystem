import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from 'react-query';
import { getEmployee } from './api';
import Skeleton from '../../components/Skeleton';

export default function EmployeeDetail() {
  const { id } = useParams();
  const { data, isLoading, isFetching, error } = useQuery(['employee', id], () => getEmployee(id), {
    keepPreviousData: true,
  });
  const [tab, setTab] = React.useState('overview');

  if (isLoading) {
    return (
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <Skeleton height={28} width={220} />
          <Skeleton height={20} width={160} />
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} height={36} width={120} />
          ))}
        </div>
        <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} height={16} width={`${80 - i * 5}%`} />
          ))}
        </div>
      </div>
    );
  }

  if (error) return <div className="card" style={{ color: 'var(--color-error)' }}>{error.message}</div>;

  const emp = data?.data;
  if (!emp) return <div className="card">Not found</div>;

  const salaryRangeFormatted = emp.position ? `ZMW ${emp.position.min_salary.toLocaleString()} - ${emp.position.max_salary.toLocaleString()}` : '—';

  return (
    <div className="card" style={{ opacity: isFetching ? 0.85 : 1, transition: 'opacity 0.2s ease' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h2>{emp.first_name} {emp.last_name}</h2>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="button" type="button" onClick={() => window.location.assign(`/employees/${emp.id}/edit`)}>Edit</button>
          <Link to="/employees" style={{ color: 'var(--color-primary)' }}>&larr; Back to employees</Link>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        {['overview', 'employment', 'compensation', 'documents', 'security'].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              border: '1px solid #2b3759',
              background: tab === t ? 'var(--color-primary)' : 'transparent',
              color: tab === t ? 'var(--color-primary-contrast)' : 'var(--color-text)'
            }}
          >
            {t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
          <div><strong>Employee ID:</strong> {emp.employee_id}</div>
          <div><strong>Email:</strong> {emp.email}</div>
          <div><strong>Status:</strong> {emp.employment_status}</div>
          <div><strong>Department:</strong> {emp.department?.name || '—'}</div>
          <div><strong>Position:</strong> {emp.position?.title || '—'}</div>
        </div>
      )}

      {tab === 'employment' && (
        <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
          <div><strong>Hire Date:</strong> {emp.hire_date || '—'}</div>
          <div><strong>Termination Date:</strong> {emp.termination_date || '—'}</div>
          <div><strong>Employment Type:</strong> {emp.employment_type || '—'}</div>
          <div><strong>Supervisor:</strong> {emp.supervisor?.full_name || '—'}</div>
        </div>
      )}

      {tab === 'compensation' && (
        <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
          <div><strong>Salary Frequency:</strong> {emp.salary_frequency}</div>
          <div><strong>Basic Salary:</strong> {typeof emp.basic_salary !== 'undefined' ? `ZMW ${emp.basic_salary.toLocaleString()}` : '—'}</div>
          <div><strong>Position Range:</strong> {salaryRangeFormatted}</div>
        </div>
      )}

      {tab === 'documents' && (
        <div style={{ marginTop: 16 }}>
          <div style={{ opacity: 0.8 }}>No documents yet (mock).</div>
        </div>
      )}

      {tab === 'security' && (
        <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
          <div><strong>2FA Enabled:</strong> {emp.two_factor_enabled ? 'Yes' : 'No'}</div>
        </div>
      )}
    </div>
  );
}

