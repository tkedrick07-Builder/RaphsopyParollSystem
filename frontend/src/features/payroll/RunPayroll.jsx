import React from 'react';
import { useQuery } from 'react-query';
import { useSearchParams } from 'react-router-dom';
import Skeleton from '../../components/Skeleton';
import Pagination from '../../components/Pagination';
import { listEmployees } from '../employees/api';
import { validateTaxConfig, getTaxRatesSummary, batchCalculateStatutory, runPayroll, runPayrollAsync, cancelJob, getStreamToken } from './api';
import { notify } from '../../lib/ui/toast';
import EmployeePayrollBreakdown from './EmployeePayrollBreakdown';

const PAGE_SIZE = 20;

export default function RunPayroll() {
  const [searchParams, setSearchParams] = useSearchParams();
  const year = Number(searchParams.get('year') || new Date().getFullYear());
  const month = Number(searchParams.get('month') || (new Date().getMonth() + 1));
  const page = Number(searchParams.get('page') || 1);
  const q = searchParams.get('q') || '';

  const onChangeParam = (name, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value); else next.delete(name);
    if (['q', 'year', 'month'].includes(name)) next.set('page', '1');
    setSearchParams(next);
  };

  // 1) Validate tax config and fetch rate summary
  const { data: validation, isLoading: loadingValidation, error: validationError } = useQuery(['tax-validate', year], () => validateTaxConfig(year), { keepPreviousData: true });
const { isLoading: loadingRates } = useQuery(['tax-rates', year], () => getTaxRatesSummary(year), { keepPreviousData: true });

  const taxOk = validation?.isValid;

  // 2) Fetch employees
  const { data: employeesResp, isLoading: loadingEmployees, error: employeesError } = useQuery([
    'employees', { q, page, pageSize: PAGE_SIZE }
  ], () => listEmployees({ q, page, pageSize: PAGE_SIZE }), { keepPreviousData: true });

  const employees = employeesResp?.data || [];
  const meta = employeesResp?.pagination || { page: 1, totalPages: 1 };

  // 3) Preview calculation (batch) — defers to backend; mocks return pass-through
  const [preview, setPreview] = React.useState({}); // id -> result
  const [calculating, setCalculating] = React.useState(false);

  const doPreview = async () => {
    setCalculating(true);
    try {
      const rows = employees.map(e => ({ id: e.id, gross: Number(e.basic_salary || 0) }));
      const result = await batchCalculateStatutory(rows, year);
      const map = {};
      (result || []).forEach(r => { map[r.id] = r.result; });
      setPreview(map);
      if (!result || !result.length) notify.warn('No preview results. Backend endpoints may be missing.');
    } catch (e) {
      notify.error(e?.response?.data?.message || e.message || 'Failed to preview payroll');
    } finally {
      setCalculating(false);
    }
  };

  // Derived summary totals from preview
  const previewTotals = React.useMemo(() => {
    const ids = Object.keys(preview || {});
    const sums = {
      count: ids.length,
      gross: 0,
      paye: 0,
      napsaEmp: 0,
      nhimaEmp: 0,
      napsaEr: 0,
      nhimaEr: 0,
      totalDeds: 0,
      net: 0,
    };
    ids.forEach((id) => {
      const r = preview[id];
      const gross = Number(r?.grossSalary || 0);
      const paye = Number(r?.paye?.totalTax || 0);
      const napsaEmp = Number(r?.napsa?.employeeContribution || 0);
      const nhimaEmp = Number(r?.nhima?.employeeContribution || 0);
      const napsaEr = Number(r?.napsa?.employerContribution || 0);
      const nhimaEr = Number(r?.nhima?.employerContribution || 0);
      const total = Number(r?.totalStatutoryDeductions || (paye + napsaEmp + nhimaEmp));
      const net = Number(r?.netSalaryAfterStatutory || (gross - total));
      sums.gross += gross;
      sums.paye += paye;
      sums.napsaEmp += napsaEmp;
      sums.nhimaEmp += nhimaEmp;
      sums.napsaEr += napsaEr;
      sums.nhimaEr += nhimaEr;
      sums.totalDeds += total;
      sums.net += net;
    });
    return sums;
  }, [preview]);

  const [visibleOnly, setVisibleOnly] = React.useState(false);
  const [finalize, setFinalize] = React.useState(true);
  const [running, setRunning] = React.useState(false);
  const [lastRun, setLastRun] = React.useState(null);

  // Async job state
  const [jobId, setJobId] = React.useState(null);
  const [job, setJob] = React.useState(null);
  const [polling, setPolling] = React.useState(false);

  const onDryRun = async () => {
    if (!taxOk) return notify.warn('Fix tax configuration before running payroll.');
    setRunning(true);
    try {
      const employeeIds = visibleOnly ? (employees || []).map(e => e.id) : [];
      const data = await runPayroll({ year, month, employeeIds, options: { dryRun: true } });
      setLastRun(data);
      notify.info(`Dry run complete: ${data?.totals?.count || 0} employees.`);
    } catch (e) {
      notify.error(e?.response?.data?.message || e.message || 'Dry run failed');
    } finally {
      setRunning(false);
    }
  };

  const onRunPayroll = async () => {
    if (!taxOk) return notify.warn('Fix tax configuration before running payroll.');
    setRunning(true);
    try {
      const employeeIds = visibleOnly ? (employees || []).map(e => e.id) : [];
      const data = await runPayroll({ year, month, employeeIds, options: { finalize } });
      setLastRun(data);
      const rid = data?.runId ? ` Run ID: ${data.runId}` : '';
      notify.success(`Payroll run ${finalize ? 'finalized' : 'completed'} for ${data?.totals?.count || 0} employees.${rid}`);
    } catch (e) {
      notify.error(e?.response?.data?.message || e.message || 'Payroll run failed');
    } finally {
      setRunning(false);
    }
  };

  const reconnectAttempts = React.useRef(0);
  const jobTerminal = React.useRef(false);

  const beginPolling = (id, streamToken) => {
    // SSE subscription replaces polling
    setPolling(false);
    setJobId(id);
    setJob({ id, status: 'queued', progress: 0 });

    try {
      const API_BASE = process.env.REACT_APP_API_URL || '/api';
      const tenantId = localStorage.getItem('tenantId');
      const url = `${API_BASE}/jobs/${encodeURIComponent(id)}/stream?stream_token=${encodeURIComponent(streamToken || '')}${tenantId ? `&tenantId=${encodeURIComponent(tenantId)}` : ''}`;

      // Close existing source if any
      if (window.__runSSE) {
        try { window.__runSSE.close(); } catch (_) {}
      }

      const es = new EventSource(url);
      window.__runSSE = es;

      es.addEventListener('snapshot', (e) => {
        try {
          const data = JSON.parse(e.data);
          setJob((prev) => ({ ...(prev || {}), status: data.status, progress: data.progress }));
        } catch (_) {}
      });
      es.addEventListener('progress', (e) => {
        try {
          const data = JSON.parse(e.data);
          setJob((prev) => ({ ...(prev || {}), progress: data.progress }));
        } catch (_) {}
      });
      es.addEventListener('completed', (e) => {
        try {
          const data = JSON.parse(e.data);
          setJob((prev) => ({ ...(prev || {}), status: 'completed' }));
          jobTerminal.current = true;
          if (data?.result?.runId) {
            notify.success('Payroll run completed');
          }
        } catch (_) {}
        try { es.close(); } catch (_) {}
      });
      es.addEventListener('failed', (e) => {
        try {
          const data = JSON.parse(e.data);
          setJob((prev) => ({ ...(prev || {}), status: 'failed' }));
          jobTerminal.current = true;
          notify.error('Payroll run failed');
        } catch (_) {}
        try { es.close(); } catch (_) {}
      });
      es.addEventListener('end', async () => {
        // Server asked to refresh stream (token rotation)
        try { es.close(); } catch (_) {}
        if (!jobTerminal.current && reconnectAttempts.current < 20) {
          reconnectAttempts.current += 1;
          try {
            const newToken = await getStreamToken(id);
            beginPolling(id, newToken);
          } catch (_) {}
        }
      });
      es.addEventListener('error', async () => {
        // Network error or server closed connection — try to re-establish if not terminal
        try { es.close(); } catch (_) {}
        if (!jobTerminal.current && reconnectAttempts.current < 20) {
          reconnectAttempts.current += 1;
          try {
            const newToken = await getStreamToken(id);
            beginPolling(id, newToken);
          } catch (_) {}
        }
      });
    } catch (e) {
      // If SSE setup fails, fallback to polling once
      setPolling(true);
    }
  };

  const onRunAsync = async () => {
    if (!taxOk) return notify.warn('Fix tax configuration before running payroll.');
    try {
      const employeeIds = visibleOnly ? (employees || []).map(e => e.id) : [];
      const resp = await runPayrollAsync({ year, month, employeeIds, options: { finalize } });
      const id = resp?.jobId;
      if (!id) {
        notify.warn('Async endpoint did not return a job id (feature may be disabled).');
        return;
      }
      // Save to recent jobs list for Jobs Dashboard
      try {
        const arr = JSON.parse(localStorage.getItem('jobsRecent') || '[]');
        if (Array.isArray(arr)) {
          const next = [id, ...arr.filter(x => x !== id)].slice(0, 50);
          localStorage.setItem('jobsRecent', JSON.stringify(next));
        } else {
          localStorage.setItem('jobsRecent', JSON.stringify([id]));
        }
      } catch (_) {}
      const token = await getStreamToken(id);
      if (!token) {
        notify.warn('Failed to get stream token');
        return;
      }
      notify.info('Payroll run queued');
      beginPolling(id, token);
    } catch (e) {
      notify.error(e?.response?.data?.message || e.message || 'Async run failed');
    }
  };

  React.useEffect(() => {
    return () => {
      // Cleanup SSE on unmount
      if (window.__runSSE) {
        try { window.__runSSE.close(); } catch (_) {}
        window.__runSSE = null;
      }
    };
  }, []);

  // Debounce preview on employees changes
  React.useEffect(() => {
    if (employees.length) {
      const t = setTimeout(() => { doPreview(); }, 200);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeesResp, year]);

  // onRunPayroll implemented above

  const periodLabel = `${year}-${String(month).padStart(2, '0')}`;

  return (
    <div className="card">
      <h2>Run Payroll</h2>
      <div style={{ display: 'flex', gap: 12, marginTop: 8, alignItems: 'center' }}>
        <div>
          <label>Year</label>
          <input type="number" value={year} onChange={(e) => onChangeParam('year', e.target.value)} style={{ width: 100, padding: 8, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        <div>
          <label>Month</label>
          <input type="number" min={1} max={12} value={month} onChange={(e) => onChangeParam('month', e.target.value)} style={{ width: 80, padding: 8, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        <div style={{ flex: 1 }}>
          <label>Search Employees</label>
          <input placeholder="Search…" value={q} onChange={(e) => onChangeParam('q', e.target.value)} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #2b3759', background: '#0f1730', color: 'white' }} />
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="button" type="button" onClick={onDryRun} disabled={!taxOk || running}>Dry run</button>
          <button className="button" type="button" onClick={onRunPayroll} disabled={!taxOk || running}>Run {finalize ? 'and Finalize' : ''} {periodLabel}</button>
          <button className="button" type="button" onClick={onRunAsync} disabled={!taxOk || polling}>Run asynchronously</button>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        {loadingValidation ? (
          <Skeleton height={16} width={220} />
        ) : validationError ? (
          <div style={{ color: 'var(--color-error)' }}>Tax validation failed to load</div>
        ) : taxOk ? (
          <div style={{ color: 'var(--color-success, #6ddc6d)' }}>Tax configuration valid for {year}</div>
        ) : (
          <div style={{ color: 'var(--color-warning, #f7b955)' }}>Tax configuration has issues. Please review settings before running payroll.</div>
        )}
      </div>

      <div style={{ marginTop: 12 }}>
        {loadingRates ? (
          <Skeleton height={16} width={420} />
        ) : (
          <div style={{ opacity: 0.9, fontSize: 14, color: 'var(--color-muted)' }}>
            Tax rates summary loaded for {year} (see backend for details)
          </div>
        )}
      </div>

      {/* Summary and actions */}
      <div style={{ marginTop: 16, display: 'grid', gap: 8 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" checked={visibleOnly} onChange={(e) => setVisibleOnly(e.target.checked)} />
            Run for visible employees only
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" checked={finalize} onChange={(e) => setFinalize(e.target.checked)} />
            Finalize run
          </label>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            <button className="button" type="button" onClick={doPreview} disabled={calculating}>Recalculate preview</button>
            <button className="button" type="button" onClick={onDryRun} disabled={!taxOk || running}>Dry run</button>
            <button className="button" type="button" onClick={onRunPayroll} disabled={!taxOk || running}>Run payroll</button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', padding: 12, border: '1px solid #2b3759', borderRadius: 8, background: '#0f1730' }}>
          <div><strong>Preview count:</strong> {previewTotals.count}</div>
          <div><strong>Gross:</strong> {previewTotals.gross.toLocaleString()}</div>
          <div><strong>PAYE:</strong> {previewTotals.paye.toLocaleString()}</div>
          <div><strong>NAPSA (Emp):</strong> {previewTotals.napsaEmp.toLocaleString()}</div>
          <div><strong>NHIMA (Emp):</strong> {previewTotals.nhimaEmp.toLocaleString()}</div>
          <div><strong>Employer NAPSA:</strong> {previewTotals.napsaEr.toLocaleString()}</div>
          <div><strong>Employer NHIMA:</strong> {previewTotals.nhimaEr.toLocaleString()}</div>
          <div><strong>Total Deductions:</strong> {previewTotals.totalDeds.toLocaleString()}</div>
          <div><strong>Net:</strong> {previewTotals.net.toLocaleString()}</div>
        </div>
        {lastRun && (
          <div style={{ padding: 12, border: '1px dashed #2b3759', borderRadius: 8 }}>
            <div style={{ marginBottom: 8, fontWeight: 600 }}>{lastRun.dryRun ? 'Dry run result' : 'Run result'}</div>
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
              <div><strong>Employees:</strong> {lastRun?.totals?.count || 0}</div>
              <div><strong>Gross:</strong> {Number(lastRun?.totals?.gross || 0).toLocaleString()}</div>
              <div><strong>PAYE:</strong> {Number(lastRun?.totals?.paye || 0).toLocaleString()}</div>
              <div><strong>NAPSA (Emp):</strong> {Number(lastRun?.totals?.napsa_employee || 0).toLocaleString()}</div>
              <div><strong>NHIMA (Emp):</strong> {Number(lastRun?.totals?.nhima_employee || 0).toLocaleString()}</div>
              <div><strong>Employer NAPSA:</strong> {Number(lastRun?.totals?.napsa_employer || 0).toLocaleString()}</div>
              <div><strong>Employer NHIMA:</strong> {Number(lastRun?.totals?.nhima_employer || 0).toLocaleString()}</div>
              <div><strong>Employer Costs:</strong> {Number(lastRun?.totals?.employer_costs || 0).toLocaleString()}</div>
              <div><strong>Total Deductions:</strong> {Number(lastRun?.totals?.deductions || 0).toLocaleString()}</div>
              <div><strong>Net:</strong> {Number(lastRun?.totals?.net || 0).toLocaleString()}</div>
            </div>
            {!lastRun.dryRun && lastRun.runId && (
              <div style={{ marginTop: 8, opacity: 0.9 }}>
                Run ID: <code>{lastRun.runId}</code> — <a href={`/payroll/runs/${lastRun.runId}`}>View details</a>
              </div>
            )}
          </div>
        )}

        {jobId && (
          <div style={{ padding: 12, border: '1px dashed #2b3759', borderRadius: 8 }}>
            <div style={{ marginBottom: 8, fontWeight: 600 }}>Async job</div>
            <div>Status: {job?.status || 'unknown'} {typeof job?.progress === 'number' && `(${job.progress}%)`}</div>
            <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
              <button type="button" className="button" disabled={job?.status !== 'queued' && job?.status !== 'active'} onClick={async () => {
                try {
                  await cancelJob(jobId);
                  notify.info('Cancel requested');
                } catch (e) {
                  notify.error('Failed to cancel job');
                }
              }}>Cancel</button>
              <button type="button" className="button" onClick={() => beginPolling(jobId)} disabled={polling}>Refresh</button>
            </div>
          </div>
        )}
      </div>

      <div style={{ marginTop: 16 }}>
        {loadingEmployees ? (
          <div>
            <Skeleton height={18} width={280} />
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} height={80} width={'100%'} style={{ marginTop: 8 }} />
            ))}
          </div>
        ) : employeesError ? (
          <div style={{ color: 'var(--color-error)' }}>Failed to load employees</div>
        ) : (
          <div>
            <EmployeePayrollBreakdown 
              employees={employees} 
              preview={preview} 
              year={year} 
              month={month}
              calculating={calculating}
              onPreview={doPreview}
            />
            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
              <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={(p) => onChangeParam('page', String(p))} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Lightweight metric cell for cards
function Metric({ label, value }) {
  return (
    <div style={{
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid rgba(43,55,89,0.5)',
      borderRadius: 8,
      padding: '8px 10px'
    }}>
      <div style={{ fontSize: 12, color: 'var(--color-muted)' }}>{label}</div>
      <div style={{ fontWeight: 600 }}>{Number(value || 0).toLocaleString()}</div>
    </div>
  );
}

