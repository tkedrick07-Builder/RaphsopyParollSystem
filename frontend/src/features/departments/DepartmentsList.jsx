import React from 'react';
import { useQuery, useQueryClient } from 'react-query';
import { useSearchParams, Link } from 'react-router-dom';
import Pagination from '../../components/Pagination';
import Skeleton from '../../components/Skeleton';
import { listDepartments } from '../employees/api';
import { deleteDepartment, restoreDepartment } from '../employees/api';
import { useAuth } from '../../lib/auth/AuthContext';
import { notify } from '../../lib/ui/toast';
import { useConfirm } from '../../components/ConfirmProvider';

function useDepartments(params) {
  const { q, page, activeOnly, sortBy, sortDir } = params;
  return useQuery([
    'departments-list',
    { q, page, activeOnly, sortBy, sortDir }
  ], () => listDepartments({ q, page, pageSize: 20, activeOnly, sortBy, sortDir }), {
    keepPreviousData: true,
  });
}

export default function DepartmentsList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const page = Number(searchParams.get('page') || 1);
  const activeOnlyParam = searchParams.get('activeOnly') || '';
  const activeOnly = activeOnlyParam === 'true' || activeOnlyParam === '1';
  const sortBy = searchParams.get('sortBy') || 'name';
  const sortDir = searchParams.get('sortDir') || 'asc';

  const queryClient = useQueryClient();
  const { data, isLoading, isFetching, error } = useDepartments({ q, page, activeOnly, sortBy, sortDir });
  const { hasRole } = useAuth();
  const canManage = hasRole(['admin', 'hr_manager']);
  const confirm = useConfirm();

  // Debounced search input
  const [searchText, setSearchText] = React.useState(q);
  const onChangeParam = React.useCallback((name, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value); else next.delete(name);
    if (['q', 'activeOnly'].includes(name)) next.set('page', '1');
    setSearchParams(next);
  }, [searchParams, setSearchParams]);
  React.useEffect(() => setSearchText(q), [q]);
  React.useEffect(() => {
    const t = setTimeout(() => {
      if (searchText !== q) onChangeParam('q', searchText);
    }, 300);
    return () => clearTimeout(t);
  }, [searchText, q, onChangeParam]);

  const onPageChange = (p) => onChangeParam('page', String(p));

  const onSort = (col) => {
    const next = new URLSearchParams(searchParams);
    const currBy = next.get('sortBy') || 'name';
    const currDir = next.get('sortDir') || 'asc';
    if (currBy === col) {
      next.set('sortDir', currDir === 'asc' ? 'desc' : 'asc');
    } else {
      next.set('sortBy', col);
      next.set('sortDir', 'asc');
    }
    next.set('page', '1');
    setSearchParams(next);
  };

  // Bulk selection state
  const [selected, setSelected] = React.useState(() => new Set());
  const itemsInPage = data?.data || [];
  const allSelected = itemsInPage.length > 0 && itemsInPage.every(i => selected.has(i.id));
  const toggleSelect = (id) => setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleSelectAll = () => { const n = new Set(selected); if (allSelected) itemsInPage.forEach(i => n.delete(i.id)); else itemsInPage.forEach(i => n.add(i.id)); setSelected(n); };
  const clearSelection = () => setSelected(new Set());
  const [deleting, setDeleting] = React.useState(false);
  const onDeleteSelected = async () => {
    if (!selected.size) return;
    const ok = await confirm({ title: 'Delete departments?', message: `Delete ${selected.size} department(s)? This cannot be undone.`, confirmText: 'Delete' });
    if (!ok) return;
    setDeleting(true);
    try {
      const ids = Array.from(selected);
      const results = await Promise.allSettled(ids.map((id) => deleteDepartment(id)));
      const successes = results.filter(r => r.status === 'fulfilled');
      const deletedItems = successes.map(r => r.value?.data).filter(Boolean);
      const ok = successes.length;
      const fail = results.length - ok;
      const message = fail ? `Deleted ${ok}, ${fail} failed.` : `Deleted ${ok} department(s).`;
      if (ok > 0) {
        notify.undo(message, async () => {
          await Promise.allSettled(deletedItems.map((item) => restoreDepartment(item)));
          await queryClient.invalidateQueries('departments-list');
        });
      } else {
        notify.error('Delete failed.');
      }
      clearSelection();
      await queryClient.invalidateQueries('departments-list');
    } finally {
      setDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="card">
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Skeleton height={24} width={180} />
            <Skeleton height={36} width={260} />
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <Skeleton height={36} width={160} />
          </div>
        </div>
        <div style={{ marginTop: 16 }}>
          <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
                <th style={{ padding: '8px 4px' }}>Code</th>
                <th style={{ padding: '8px 4px' }}>Name</th>
                <th style={{ padding: '8px 4px' }}>ID</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 8 }).map((_, i) => (
                <tr key={i}>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={80} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={180} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={120} /></td>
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
          <h2>Departments</h2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              placeholder="Search…"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              style={{ padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }}
            />
            {canManage && (
              <Link className="button" to="/departments/new">New</Link>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" checked={activeOnly} onChange={(e) => onChangeParam('activeOnly', e.target.checked ? 'true' : '')} />
            Active only
          </label>
        </div>
      </div>

      {selected.size > 0 && (
        <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>{selected.size} selected</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {canManage && (
              <button className="button" type="button" onClick={onDeleteSelected} disabled={deleting}>Delete</button>
            )}
            <button className="button" type="button" onClick={clearSelection} disabled={deleting}>Clear selection</button>
          </div>
        </div>
      )}
      <div style={{ marginTop: 16, opacity: isFetching ? 0.7 : 1, transition: 'opacity 0.2s ease' }}>
        <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
              <th style={{ padding: '8px 4px' }}><input type="checkbox" checked={allSelected} onChange={toggleSelectAll} /></th>
              <th style={{ padding: '8px 4px', cursor: 'pointer' }} onClick={() => onSort('code')}>Code {sortBy === 'code' ? (sortDir === 'asc' ? '▲' : '▼') : ''}</th>
              <th style={{ padding: '8px 4px', cursor: 'pointer' }} onClick={() => onSort('name')}>Name {sortBy === 'name' ? (sortDir === 'asc' ? '▲' : '▼') : ''}</th>
              <th style={{ padding: '8px 4px' }}>ID</th>
            </tr>
          </thead>
          <tbody>
            {items.map((d) => (
              <tr key={d.id}>
                <td style={{ padding: '10px 4px' }}><input type="checkbox" checked={selected.has(d.id)} onChange={() => toggleSelect(d.id)} /></td>
                <td style={{ padding: '10px 4px' }}>{d.code || '—'}</td>
                <td style={{ padding: '10px 4px' }}>
                  <Link to={`/departments/${d.id}`} style={{ color: 'var(--color-primary)' }}>{d.name}</Link>
                </td>
                <td style={{ padding: '10px 4px' }}>{d.id}</td>
              </tr>
            ))}
            {isFetching && Array.from({ length: Math.max(0, 5 - items.length) }).map((_, i) => (
              <tr key={`sk-${i}`}>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={24} /></td>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={80} /></td>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={140} /></td>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={120} /></td>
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

