import React from 'react';
import { useQuery } from 'react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { listEmployees, listDepartments, listPositions, updateEmployee } from './api';
import Pagination from '../../components/Pagination';
import Skeleton from '../../components/Skeleton';
import { useQueryClient } from 'react-query';
import { useAuth } from '../../lib/auth/AuthContext';
import { notify } from '../../lib/ui/toast';
import { useConfirm } from '../../components/ConfirmProvider';

const STATUS_OPTIONS = ['active', 'terminated', 'suspended', 'on_leave'];

function useEmployees() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const page = Number(searchParams.get('page') || 1);
  const status = searchParams.get('status') || '';
  const departmentId = searchParams.get('departmentId') || '';
  const positionId = searchParams.get('positionId') || '';
  const sortBy = searchParams.get('sortBy') || '';
  const sortDir = searchParams.get('sortDir') || 'asc';

  return useQuery([
    'employees',
    { q, page, status, departmentId, positionId, sortBy, sortDir }
  ], () => listEmployees({ q, page, status, departmentId, positionId, sortBy, sortDir }), {
    keepPreviousData: true,
  });
}

export default function EmployeesList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  // page is derived and used within useEmployees; local usage not needed here
  const status = searchParams.get('status') || '';
  const departmentId = searchParams.get('departmentId') || '';
  const positionId = searchParams.get('positionId') || '';
  const sortBy = searchParams.get('sortBy') || '';
  const sortDir = searchParams.get('sortDir') || 'asc';

  const { data, isLoading, isFetching, error } = useEmployees();
  const queryClient = useQueryClient();
  const { hasRole } = useAuth();
  const canManage = hasRole(['admin', 'hr_manager']);
  const confirm = useConfirm();

  // Debounced search input state synced to query params
  const [searchText, setSearchText] = React.useState(q);
  const onChangeParam = React.useCallback((name, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value); else next.delete(name);
    // Reset page when filters change
    if (['q', 'status', 'departmentId', 'positionId'].includes(name)) next.set('page', '1');
    setSearchParams(next);
  }, [searchParams, setSearchParams]);
  React.useEffect(() => setSearchText(q), [q]);
  React.useEffect(() => {
    const t = setTimeout(() => {
      if (searchText !== q) onChangeParam('q', searchText);
    }, 300);
    return () => clearTimeout(t);
  }, [searchText, q, onChangeParam]);

  // Fetch filters: departments and positions (positions depend on departmentId)
  const { data: depsData } = useQuery(['departments', {}], () => listDepartments({ activeOnly: true, pageSize: 500 }));
  const { data: posData } = useQuery(['positions', { departmentId }], () => listPositions({ activeOnly: true, pageSize: 500, departmentId }), { keepPreviousData: true });

  const departments = depsData?.data || [];
  const positions = posData?.data || [];


  const onPageChange = (p) => onChangeParam('page', String(p));

  const onSort = (col) => {
    const next = new URLSearchParams(searchParams);
    const currBy = next.get('sortBy') || '';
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
  const toggleSelect = (id) => setSelected((prev) => {
    const n = new Set(prev);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });
  const clearSelection = () => setSelected(new Set());
  const itemsInPage = data?.data || [];
  const allSelected = itemsInPage.length > 0 && itemsInPage.every((i) => selected.has(i.id));
  const toggleSelectAll = () => {
    const n = new Set(selected);
    if (allSelected) {
      itemsInPage.forEach(i => n.delete(i.id));
    } else {
      itemsInPage.forEach(i => n.add(i.id));
    }
    setSelected(n);
  };

  // Bulk status update
  const [bulkStatus, setBulkStatus] = React.useState('');
  const [updating, setUpdating] = React.useState(false);
  const onBulkStatusUpdate = async () => {
    if (!bulkStatus || !selected.size) return;
    const okc = await confirm({ title: 'Confirm bulk status update', message: `Set status to "${bulkStatus}" for ${selected.size} employee(s)?`, confirmText: 'Update' });
    if (!okc) return;
    setUpdating(true);
    try {
      const ids = Array.from(selected);
      const results = await Promise.allSettled(ids.map((id) => updateEmployee(id, { employment_status: bulkStatus })));
      const ok = results.filter(r => r.status === 'fulfilled').length;
      const fail = results.length - ok;
      if (ok && !fail) notify.success(`Updated ${ok} employee(s).`);
      else if (ok && fail) notify.warn(`Updated ${ok}, ${fail} failed.`);
      else notify.error('Update failed.');
      clearSelection();
      setBulkStatus('');
      await queryClient.invalidateQueries('employees');
    } finally {
      setUpdating(false);
    }
  };

  // Export selected rows (client-side CSV)
  const exportSelectedCSV = () => {
    const rows = itemsInPage.filter(i => selected.has(i.id));
    if (!rows.length) return;

    const header = [
      'employee_id','first_name','last_name','national_id','department','position','basic_salary','hire_date','employment_status'
    ];
    const toCell = (v) => {
      if (v === null || v === undefined) return '';
      const s = String(v);
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const dataLines = rows.map((e) => [
      e.employee_id || '',
      e.first_name || '',
      e.last_name || '',
      e.national_id || '',
      e.department_name || e.department?.name || '',
      e.position_title || e.position?.title || '',
      (e.basic_salary ?? ''),
      e.hire_date || '',
      e.employment_status || ''
    ].map(toCell).join(','));

    const csv = [header.join(','), ...dataLines].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });

    const tenantId = localStorage.getItem('tenantId') || 'tenant';
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const ts = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    const filename = `employees-${tenantId}-${ts}.csv`;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    // Initial load skeletons
    return (
      <div className="card">
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Skeleton height={24} width={160} />
            <Skeleton height={36} width={260} />
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <Skeleton height={36} width={160} />
            <Skeleton height={36} width={220} />
            <Skeleton height={36} width={220} />
          </div>
        </div>
        <div style={{ marginTop: 16 }}>
          <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
                <th style={{ padding: '8px 4px' }}>Employee ID</th>
                <th style={{ padding: '8px 4px' }}>Name</th>
                <th style={{ padding: '8px 4px' }}>NRC Number</th>
                <th style={{ padding: '8px 4px' }}>Department</th>
                <th style={{ padding: '8px 4px' }}>Position</th>
                <th style={{ padding: '8px 4px' }}>Basic Salary</th>
                <th style={{ padding: '8px 4px' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 8 }).map((_, i) => (
                <tr key={i}>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={80} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={180} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={120} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={140} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={140} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={100} /></td>
                  <td style={{ padding: '10px 4px' }}><Skeleton height={14} width={90} /></td>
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
          <h2>Employees</h2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              placeholder="Search…"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              style={{ padding: 10, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }}
            />
            {canManage && (
              <Link className="button" to="/employees/new">New</Link>
            )}
          </div>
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
      {selected.size > 0 && (
        <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>{selected.size} selected</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {canManage && (
              <>
                <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} style={{ padding: 8, borderRadius: 6 }}>
                  <option value="">Set status…</option>
                  {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <button className="button" type="button" onClick={onBulkStatusUpdate} disabled={!bulkStatus || updating}>{updating ? 'Updating…' : 'Update status'}</button>
              </>
            )}
            {canManage && (
              <button className="button" type="button" onClick={exportSelectedCSV}>Export CSV</button>
            )}
            <button className="button" type="button" onClick={() => clearSelection()}>Clear selection</button>
          </div>
        </div>
      )}
      <div style={{ marginTop: 16, opacity: isFetching ? 0.7 : 1, transition: 'opacity 0.2s ease' }}>
        <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
              <th style={{ padding: '8px 4px' }}>
                <input type="checkbox" checked={allSelected} onChange={toggleSelectAll} />
              </th>
              <th style={{ padding: '8px 4px', cursor: 'pointer' }} onClick={() => onSort('employee_id')}>
                Employee ID {sortBy === 'employee_id' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
              </th>
              <th style={{ padding: '8px 4px', cursor: 'pointer' }} onClick={() => onSort('name')}>
                Name {sortBy === 'name' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
              </th>
              <th style={{ padding: '8px 4px', cursor: 'pointer' }} onClick={() => onSort('national_id')}>
                NRC Number {sortBy === 'national_id' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
              </th>
              <th style={{ padding: '8px 4px', cursor: 'pointer' }} onClick={() => onSort('department')}>
                Department {sortBy === 'department' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
              </th>
              <th style={{ padding: '8px 4px', cursor: 'pointer' }} onClick={() => onSort('position')}>
                Position {sortBy === 'position' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
              </th>
              <th style={{ padding: '8px 4px', cursor: 'pointer' }} onClick={() => onSort('basic_salary')}>
                Basic Salary (ZMW) {sortBy === 'basic_salary' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
              </th>
              <th style={{ padding: '8px 4px', cursor: 'pointer' }} onClick={() => onSort('status')}>
                Status {sortBy === 'status' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((emp) => (
              <tr key={emp.id}>
                <td style={{ padding: '10px 4px' }}>
                  <input type="checkbox" checked={selected.has(emp.id)} onChange={() => toggleSelect(emp.id)} />
                </td>
                <td style={{ padding: '10px 4px', fontFamily: 'monospace' }}>{emp.employee_id}</td>
                <td style={{ padding: '10px 4px' }}>
                  <Link to={`/employees/${emp.id}`} style={{ color: 'var(--color-primary)' }}>
                    {emp.first_name} {emp.last_name}
                  </Link>
                </td>
                <td style={{ padding: '10px 4px', fontFamily: 'monospace' }}>{emp.national_id || '—'}</td>
                <td style={{ padding: '10px 4px' }}>{emp.department_name || emp.department?.name || '—'}</td>
                <td style={{ padding: '10px 4px' }}>{emp.position_title || emp.position?.title || '—'}</td>
                <td style={{ padding: '10px 4px', textAlign: 'right', fontFamily: 'monospace' }}>
                  {emp.basic_salary ? `K ${parseFloat(emp.basic_salary).toLocaleString('en-ZM', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                </td>
                <td style={{ padding: '10px 4px' }}>
                  <span style={{ 
                    padding: '2px 8px', 
                    borderRadius: 12, 
                    fontSize: 12, 
                    fontWeight: 500,
                    backgroundColor: emp.employment_status === 'active' ? '#065f46' : emp.employment_status === 'terminated' ? '#7f1d1d' : '#92400e',
                    color: emp.employment_status === 'active' ? '#d1fae5' : emp.employment_status === 'terminated' ? '#fecaca' : '#fcd34d'
                  }}>
                    {emp.employment_status || 'unknown'}
                  </span>
                </td>
              </tr>
            ))}
            {/* While fetching new data, show lightweight skeleton rows at bottom */}
            {isFetching && Array.from({ length: Math.max(0, 5 - items.length) }).map((_, i) => (
              <tr key={`sk-${i}`}>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={24} /></td>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={60} /></td>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={140} /></td>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={100} /></td>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={120} /></td>
                <td style={{ padding: '10px 4px' }}><Skeleton height={12} width={120} /></td>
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

