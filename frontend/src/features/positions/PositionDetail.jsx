import React from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useQuery } from 'react-query';
import Skeleton from '../../components/Skeleton';
import { getPosition } from './api';

export default function PositionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isFetching, error } = useQuery(['position', id], () => getPosition(id), {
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
  const pos = data?.data;
  if (!pos) return <div className="card">Not found</div>;

  return (
    <div className="card" style={{ opacity: isFetching ? 0.85 : 1, transition: 'opacity 0.2s ease' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Position: {pos.title}</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="button" type="button" onClick={() => navigate(`/positions/${pos.id}/edit`)}>Edit</button>
          <Link to="/positions" style={{ color: 'var(--color-primary)' }}>&larr; Back</Link>
        </div>
      </div>
      <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
        <div><strong>ID:</strong> {pos.id}</div>
        <div><strong>Title:</strong> {pos.title}</div>
        <div><strong>Code:</strong> {pos.code || '—'}</div>
        <div><strong>Department:</strong> {pos.department_name || pos.department?.name || '—'}</div>
        <div><strong>Salary Range:</strong> {(pos.min_salary != null && pos.max_salary != null) ? `ZMW ${Number(pos.min_salary).toLocaleString()} - ${Number(pos.max_salary).toLocaleString()}` : '—'}</div>
      </div>
    </div>
  );
}

