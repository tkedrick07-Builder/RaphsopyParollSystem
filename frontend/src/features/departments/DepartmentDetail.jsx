import React from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useQuery } from 'react-query';
import Skeleton from '../../components/Skeleton';
import { getDepartment } from './api';

export default function DepartmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isFetching, error } = useQuery(['department', id], () => getDepartment(id), {
    keepPreviousData: true,
  });

  if (isLoading) {
    return (
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Skeleton height={24} width={200} />
          <Skeleton height={32} width={120} />
        </div>
        <div style={{ marginTop: 16, display: 'grid', gap: 8 }}>
          <Skeleton height={16} width={240} />
          <Skeleton height={16} width={180} />
        </div>
      </div>
    );
  }

  if (error) return <div className="card" style={{ color: 'var(--color-error)' }}>{error.message}</div>;
  const dep = data?.data;
  if (!dep) return <div className="card">Not found</div>;

  return (
    <div className="card" style={{ opacity: isFetching ? 0.85 : 1, transition: 'opacity 0.2s ease' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Department: {dep.name}</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="button" type="button" onClick={() => navigate(`/departments/${dep.id}/edit`)}>Edit</button>
          <Link to="/departments" style={{ color: 'var(--color-primary)' }}>&larr; Back</Link>
        </div>
      </div>
      <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
        <div><strong>ID:</strong> {dep.id}</div>
        <div><strong>Name:</strong> {dep.name}</div>
        <div><strong>Code:</strong> {dep.code || '—'}</div>
      </div>
    </div>
  );
}

