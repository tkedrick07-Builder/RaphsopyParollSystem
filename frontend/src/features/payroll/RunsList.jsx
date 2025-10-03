import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from 'react-query';
import Pagination from '../../components/Pagination';
import Skeleton from '../../components/Skeleton';
import { listPayrollRuns } from './api';

export default function RunsList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get('page') || 1);
  const year = searchParams.get('year') || '';
  const month = searchParams.get('month') || '';
  const status = searchParams.get('status') || '';

  const onParam = (k, v) => {
    const next = new URLSearchParams(searchParams);
    if (v) next.set(k, v); else next.delete(k);
    if (['year', 'month', 'status'].includes(k)) next.set('page', '1');
    setSearchParams(next);
  };

  const { data, isLoading, error } = useQuery(['payroll-runs', { page, year, month, status }], () => listPayrollRuns({ page, pageSize: 20, year, month, status }), { keepPreviousData: true });

  const rows = data?.results || [];
  const meta = data || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Payroll Runs</h2>
        <Link to="/payroll/run" className="button">New Run</Link>
      </div>

      <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
        <input placeholder="Year" value={year} onChange={(e) => onParam('year', e.target.value)} style={{ width: 120 }} />
        <input placeholder="Month (1-12)" value={month} onChange={(e) => onParam('month', e.target.value)} style={{ width: 140 }} />
        <select value={status} onChange={(e) => onParam('status', e.target.value)}>
          <option value="">All statuses</option>
          <option value="completed">Completed</option>
          <option value="finalized">Finalized</option>
          <option value="failed">Failed</option>
          <option value="running">Running</option>
        </select>
      </div>

      {isLoading ? (
        <div style={{ marginTop: 12 }}>
          <Skeleton height={18} width={300} />
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} height={40} width={'100%'} style={{ marginTop: 8 }} />
          ))}
        </div>
      ) : error ? (
        <div style={{ color: 'var(--color-error)', marginTop: 12 }}>Failed to load runs</div>
      ) : (
        <div style={{ marginTop: 12 }}>
          <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
                <th style={{ padding: '8px 4px' }}>Run #</th>
                <th style={{ padding: '8px 4px' }}>Period</th>
                <th style={{ padding: '8px 4px' }}>Status</th>
                <th style={{ padding: '8px 4px' }}>Employees</th>
                <th style={{ padding: '8px 4px' }}>Gross</th>
                <th style={{ padding: '8px 4px' }}>Net</th>
                <th style={{ padding: '8px 4px' }}>Deductions</th>
                <th style={{ padding: '8px 4px' }}>Created</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td style={{ padding: '8px 4px' }}>
                    <Link
                      to={`/payroll/runs/${r.id}`}
                      style={{ 
                        color: (r.status === 'completed' || r.status === 'finalized') ? 'var(--color-primary, #3498db)' : 'inherit',
                        textDecoration: (r.status === 'completed' || r.status === 'finalized') ? 'underline' : 'none',
                        fontWeight: 600
                      }}
                      title={(r.status === 'completed' || r.status === 'finalized') ? 'View payroll run details' : undefined}
                    >
                      {r.run_number || `PR-${r.period_year}-???`}
                    </Link>
                  </td>
                  <td style={{ padding: '8px 4px' }}>
                    {r.period_year}-{String(r.period_month).padStart(2, '0')}
                  </td>
                  <td style={{ padding: '8px 4px' }}>{r.status}</td>
                  <td style={{ padding: '8px 4px' }}>{r.employee_count}</td>
                  <td style={{ padding: '8px 4px' }}>{Number(r.total_gross || 0).toLocaleString()}</td>
                  <td style={{ padding: '8px 4px' }}>{Number(r.total_net || 0).toLocaleString()}</td>
                  <td style={{ padding: '8px 4px' }}>{Number(r.total_deductions || 0).toLocaleString()}</td>
                  <td style={{ padding: '8px 4px' }}>{r.created_at ? new Date(r.created_at).toLocaleString() : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
            <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={(p) => onParam('page', String(p))} />
          </div>
        </div>
      )}
    </div>
  );
}

