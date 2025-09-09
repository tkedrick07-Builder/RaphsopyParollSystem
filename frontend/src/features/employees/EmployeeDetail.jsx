import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from 'react-query';
import { getEmployee } from './api';

export default function EmployeeDetail() {
  const { id } = useParams();
  const { data, isLoading, error } = useQuery(['employee', id], () => getEmployee(id));

  if (isLoading) return <div className="card">Loading employee…</div>;
  if (error) return <div className="card" style={{ color: 'var(--color-error)' }}>{error.message}</div>;

  const emp = data?.data;
  if (!emp) return <div className="card">Not found</div>;

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h2>{emp.first_name} {emp.last_name}</h2>
        <Link to="/employees" style={{ color: 'var(--color-primary)' }}>&larr; Back to employees</Link>
      </div>
      <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
        <div><strong>Employee ID:</strong> {emp.employee_id}</div>
        <div><strong>Status:</strong> {emp.employment_status}</div>
        <div><strong>Department:</strong> {emp.department?.name || '—'}</div>
        <div><strong>Position:</strong> {emp.position?.title || '—'}</div>
        <div><strong>Hire Date:</strong> {emp.hire_date || '—'}</div>
        <div><strong>Basic Salary:</strong> {typeof emp.basic_salary !== 'undefined' ? `ZMW ${emp.basic_salary.toLocaleString()}` : '—'}</div>
      </div>
    </div>
  );
}

