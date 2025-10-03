import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from 'react-query';
import Skeleton from '../../components/Skeleton';
import { getUser } from './api';

export default function UserDetail() {
  const { id } = useParams();
  const { data, isLoading, isFetching, error } = useQuery(['user', id], () => getUser(id), { keepPreviousData: true });

  if (isLoading) {
    return (
      <div className="card">
        <Skeleton height={24} width={220} />
        <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
          <Skeleton height={16} width={260} />
          <Skeleton height={16} width={180} />
        </div>
      </div>
    );
  }

  if (error) return <div className="card" style={{ color: 'var(--color-error)' }}>{error.message}</div>;

  const u = data?.data;
  if (!u) return <div className="card">Not found</div>;

  return (
    <div className="card" style={{ opacity: isFetching ? 0.85 : 1, transition: 'opacity 0.2s ease' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>User: {u.first_name} {u.last_name}</h2>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Link className="button" to={`/users/${u.id}/edit`}>Edit</Link>
          <Link to="/users" style={{ color: 'var(--color-primary)' }}>&larr; Back</Link>
        </div>
      </div>
      <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
        <div><strong>Email:</strong> {u.email}</div>
        <div><strong>Role:</strong> {u.role}</div>
        <div><strong>Status:</strong> {u.status}</div>
        <div><strong>ID:</strong> {u.id}</div>
      </div>
    </div>
  );
}

