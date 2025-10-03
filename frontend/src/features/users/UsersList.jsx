import React from 'react';
import { useQuery } from 'react-query';
import { useSearchParams, Link } from 'react-router-dom';
import Pagination from '../../components/Pagination';
import Skeleton from '../../components/Skeleton';
import { listUsers, updateUser } from './api';
import { useAuth } from '../../lib/auth/AuthContext';
import { notify } from '../../lib/ui/toast';
import { useConfirm } from '../../components/ConfirmProvider';

const ROLES = ['admin', 'hr_manager', 'payroll_officer', 'supervisor', 'employee'];
const STATUSES = ['active', 'disabled'];

function useUsers(params) {
  const { q, page, role, status, sortBy, sortDir } = params;
  return useQuery(['users', { q, page, role, status, sortBy, sortDir }], () => listUsers({ q, page, pageSize: 20, role, status, sortBy, sortDir }), {
    keepPreviousData: true,
  });
}

export default function UsersList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const page = Number(searchParams.get('page') || 1);
  const role = searchParams.get('role') || '';
  const status = searchParams.get('status') || '';
  const sortByParam = searchParams.get('sortBy') || 'email';
  const sortDirParam = searchParams.get('sortDir') || 'asc';

  const [sortBy, setSortBy] = React.useState(sortByParam);
  const [sortDir, setSortDir] = React.useState(sortDirParam);

  const { hasRole } = useAuth();
  const canManage = hasRole(['admin', 'hr_manager']);
  const confirm = useConfirm();

  const { data, isLoading, isFetching, error } = useUsers({ q, page, role, status, sortBy, sortDir });

  const [searchText, setSearchText] = React.useState(q);
  const onChangeParam = React.useCallback((name, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value); else next.delete(name);
    if (['q', 'role', 'status'].includes(name)) next.set('page', '1');
    setSearchParams(next);
  }, [searchParams, setSearchParams]);
  React.useEffect(() => setSearchText(q), [q]);
  React.useEffect(() => {
    const t = setTimeout(() => { if (searchText !== q) onChangeParam('q', searchText); }, 300);
    return () => clearTimeout(t);
  }, [searchText, q, onChangeParam]);

  const onSort = (col) => {
    const next = new URLSearchParams(searchParams);
    const currBy = next.get('sortBy') || 'email';
    const currDir = next.get('sortDir') || 'asc';
    if (currBy === col) {
      const nd = currDir === 'asc' ? 'desc' : 'asc';
      next.set('sortDir', nd); setSortDir(nd);
    } else {
      next.set('sortBy', col); setSortBy(col);
      next.set('sortDir', 'asc'); setSortDir('asc');
    }
    next.set('page', '1');
    setSearchParams(next);
  };

  const onPageChange = (p) => onChangeParam('page', String(p));

  // Bulk selection state
  const [selected, setSelected] = React.useState(() => new Set());
  const itemsInPage = data?.data || [];
  const allSelected = itemsInPage.length > 0 && itemsInPage.every(i => selected.has(i.id));
  const toggleSelect = (id) => setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleSelectAll = () => { const n = new Set(selected); if (allSelected) itemsInPage.forEach(i => n.delete(i.id)); else itemsInPage.forEach(i => n.add(i.id)); setSelected(n); };
  const clearSelection = () => setSelected(new Set());

  // Bulk actions
  const [bulkRole, setBulkRole] = React.useState('');
  const [bulkStatus, setBulkStatus] = React.useState('');
  const [processing, setProcessing] = React.useState(false);

  const onBulkRole = async () => {
    if (!bulkRole || !selected.size) return;
    const ok = await confirm({ title: 'Change role?', message: `Set role to "${bulkRole}" for ${selected.size} user(s)?`, confirmText: 'Update role' });
    if (!ok) return;
    setProcessing(true);
    try {
      const ids = Array.from(selected);
      const results = await Promise.allSettled(ids.map((id) => updateUser(id, { role: bulkRole })));
      const okc = results.filter(r => r.status === 'fulfilled').length;
      const fail = results.length - okc;
      if (okc && !fail) notify.success(`Updated role for ${okc} user(s).`);
      else if (okc && fail) notify.warn(`Updated ${okc}, ${fail} failed.`);
      else notify.error('Update failed.');
      clearSelection(); setBulkRole('');
    } finally {
      setProcessing(false);
    }
  };

  const onBulkStatus = async () => {
    if (!bulkStatus || !selected.size) return;
    const ok = await confirm({ title: bulkStatus === 'disabled' ? 'Disable users?' : 'Enable users?', message: `Set status to "${bulkStatus}" for ${selected.size} user(s)?`, confirmText: 'Update status' });
    if (!ok) return;
    setProcessing(true);
    try {
      const ids = Array.from(selected);
      const results = await Promise.allSettled(ids.map((id) => updateUser(id, { status: bulkStatus })));
      const okc = results.filter(r => r.status === 'fulfilled').length;
      const fail = results.length - okc;
      if (okc && !fail) notify.success(`Updated status for ${okc} user(s).`);
      else if (okc && fail) notify.warn(`Updated ${okc}, ${fail} failed.`);
      else notify.error('Update failed.');
      clearSelection(); setBulkStatus('');
    } finally {
      setProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Skeleton height={24} width={160} />
          <Skeleton height={36} width={260} />
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
          <Skeleton height={36} width={160} />
          <Skeleton height={36} width={160} />
        </div>
        <div style={{ marginTop: 16 }}>
          <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
                <th style={{ padding: '8px 4px' }}>Email</th>
                <th style={{ padding: '8px 4px' }}>Name</th>
                <th style={{ padding: '8px 4px' }}>Role</th>
                <th style={{ padding: '8px 4px' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 8 }).map((_, i) => (
                <tr key={i}>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={200} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={160} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={100} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={100} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (error) return <div className="card" style={{ color: 'var(--color-error)' }}>{error.message}</div>;

  const items = data?.data || [];
  const meta = data?.pagination || { page: 1, totalPages: 1 };

  return (
    <div className="card">
      <div style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Users</h2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              placeholder="Search…"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              style={{ padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }}
            />
            {canManage && (<Link className="button" to="/users/new">New</Link>)}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <select value={role} onChange={(e) => onChangeParam('role', e.target.value)} style={{ padding: 10, borderRadius: 8 }}>
            <option value="">All Roles</option>
            {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
          <select value={status} onChange={(e) => onChangeParam('status', e.target.value)} style={{ padding: 10, borderRadius: 8 }}>
            <option value="">All Statuses</option>
            {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {selected.size > 0 && canManage && (
        <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>{selected.size} selected</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <select value={bulkRole} onChange={(e) => setBulkRole(e.target.value)} style={{ padding: 8, borderRadius: 6 }}>
              <option value="">Set role…</option>
              {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
            <button className="button" type="button" onClick={onBulkRole} disabled={!bulkRole || processing}>{processing ? 'Updating…' : 'Update role'}</button>
            <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} style={{ padding: 8, borderRadius: 6 }}>
              <option value="">Set status…</option>
              {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <button className="button" type="button" onClick={onBulkStatus} disabled={!bulkStatus || processing}>{processing ? 'Updating…' : 'Update status'}</button>
            <button className="button" type="button" onClick={clearSelection} disabled={processing}>Clear selection</button>
          </div>
        </div>
      )}
      <div style={{ marginTop: 16, opacity: isFetching ? 0.7 : 1, transition: 'opacity 0.2s ease' }}>
        <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
              <th style={{ padding: '8px 4px' }}><input type="checkbox" checked={allSelected} onChange={toggleSelectAll} /></th>
              <th style={{ padding: '8px 4px', cursor: 'pointer' }} onClick={() => onSort('email')}>
                Email {sortBy === 'email' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
              </th>
              <th style={{ padding: '8px 4px', cursor: 'pointer' }} onClick={() => onSort('name')}>
                Name {sortBy === 'name' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
              </th>
              <th style={{ padding: '8px 4px', cursor: 'pointer' }} onClick={() => onSort('role')}>
                Role {sortBy === 'role' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
              </th>
              <th style={{ padding: '8px 4px', cursor: 'pointer' }} onClick={() => onSort('status')}>
                Status {sortBy === 'status' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((u) => (
              <tr key={u.id}>
                <td style={{ padding: '10px 4px' }}><input type="checkbox" checked={selected.has(u.id)} onChange={() => toggleSelect(u.id)} /></td>
                <td style={{ padding: '10px 4px' }}><Link to={`/users/${u.id}`} style={{ color: 'var(--color-primary)' }}>{u.email}</Link></td>
                <td style={{ padding: '10px 4px' }}><Link to={`/users/${u.id}`} style={{ color: 'var(--color-primary)' }}>{u.first_name} {u.last_name}</Link></td>
                <td style={{ padding: '10px 4px' }}>{u.role}</td>
                <td style={{ padding: '10px 4px' }}>{u.status}</td>
              </tr>
            ))}
            {isFetching && Array.from({ length: Math.max(0, 5 - items.length) }).map((_, i) => (
              <tr key={`sk-${i}`}>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={24} /></td>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={180} /></td>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={140} /></td>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={80} /></td>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={80} /></td>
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

