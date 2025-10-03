import api from '../../lib/api/client';

const USE_MOCKS = (process.env.REACT_APP_USE_MOCKS || 'false') === 'true';

export async function validateTaxConfig(year) {
  if (USE_MOCKS) return { isValid: true, issues: [], warnings: [], year };
  const resp = await api.get('/tax/validate', { params: { year } });
  return resp.data?.data || resp.data;
}

export async function getTaxRatesSummary(year) {
  if (USE_MOCKS) {
    return {
      year,
      paye: { taxFreeThreshold: 0, brackets: [] },
      napsa: null,
      nhima: null,
    };
  }
  const resp = await api.get('/tax/rates/summary', { params: { year } });
  return resp.data?.data || resp.data;
}

export async function calculateStatutoryForGross(grossSalary, year) {
  if (USE_MOCKS) {
    // Mock: return zeros to avoid misleading users; live API should be used for accurate calcs
    return {
      grossSalary,
      paye: { totalTax: 0 },
      napsa: { employeeContribution: 0, employerContribution: 0 },
      nhima: { employeeContribution: 0, employerContribution: 0 },
      totalStatutoryDeductions: 0,
      netSalaryAfterStatutory: grossSalary,
      employerCosts: { napsa: 0, nhima: 0, total: 0 },
      year,
    };
  }
  const resp = await api.post('/tax/statutory', { grossSalary, year });
  return resp.data?.data || resp.data;
}

export async function batchCalculateStatutory(rows, year) {
  if (USE_MOCKS) return rows.map(({ id, gross }) => ({ id, result: { grossSalary: gross, netSalaryAfterStatutory: gross, totalStatutoryDeductions: 0 } }));
  const resp = await api.post('/tax/statutory/batch', { rows, year });
  return resp.data?.data || resp.data;
}

// Payroll run endpoints
export async function runPayroll({ year, month, employeeIds = [], options = {} }) {
  if (USE_MOCKS) {
    const count = employeeIds.length || 10;
    return {
      dryRun: !!options.dryRun,
      period: { year, month },
      runId: options.dryRun ? null : 'mock-run-id',
      totals: {
        count,
        gross: 0,
        net: 0,
        deductions: 0,
        paye: 0,
        napsa_employee: 0,
        nhima_employee: 0,
        napsa_employer: 0,
        nhima_employer: 0,
        employer_costs: 0,
      },
    };
  }
  const resp = await api.post('/payroll/run', { year, month, employeeIds, options });
  return resp.data?.data || resp.data;
}

export async function listPayrollRuns(params = {}) {
  if (USE_MOCKS) return { results: [], total: 0, totalPages: 1, page: 1, pageSize: 20 };
  const resp = await api.get('/payroll/runs', { params });
  return resp.data?.data || resp.data;
}

export async function getPayrollRun(id) {
  if (USE_MOCKS) return null;
  const resp = await api.get(`/payroll/runs/${id}`);
  return resp.data?.data || resp.data;
}

export async function listRunPayslips(id, params = {}) {
  if (USE_MOCKS) return { results: [], total: 0, totalPages: 1, page: 1, pageSize: 20 };
  const resp = await api.get(`/payroll/runs/${id}/payslips`, { params });
  return resp.data?.data || resp.data;
}

export async function getPayslip(id) {
  if (USE_MOCKS) return null;
  const resp = await api.get(`/payroll/payslips/${id}`);
  return resp.data?.data || resp.data;
}

export async function finalizePayrollRun(id) {
  if (USE_MOCKS) return { id, status: 'finalized' };
  const resp = await api.post(`/payroll/runs/${id}/finalize`);
  return resp.data?.data || resp.data;
}

export async function submitPayrollRun(id) {
  if (USE_MOCKS) return { id, workflow_status: 'pending_approval' };
  const resp = await api.post(`/payroll/runs/${id}/submit`);
  return resp.data?.data || resp.data;
}

export async function approvePayrollRun(id) {
  if (USE_MOCKS) return { id, workflow_status: 'approved' };
  const resp = await api.post(`/payroll/runs/${id}/approve`);
  return resp.data?.data || resp.data;
}

export async function rejectPayrollRun(id, reason) {
  if (USE_MOCKS) return { id, workflow_status: 'rejected', rejection_reason: reason };
  const resp = await api.post(`/payroll/runs/${id}/reject`, { reason });
  return resp.data?.data || resp.data;
}

export async function downloadRunExport(id, kind = 'bank', params = {}) {
  if (USE_MOCKS) return new Blob(["id,name,amount\n"], { type: 'text/csv' });
  const resp = await api.get(`/payroll/runs/${id}/export/${kind}.csv`, { params, responseType: 'blob' });
  return resp.data;
}

// Async processing (stubs)
export async function runPayrollAsync({ year, month, employeeIds = [], options = {} }) {
  if (USE_MOCKS) {
    // Simulate a queued job
    return { jobId: 'mock-job-123', status: 'queued' };
  }
  const resp = await api.post('/payroll/run/async', { year, month, employeeIds, options });
  return resp.data?.data || resp.data;
}

export async function getJobStatus(jobId) {
  if (USE_MOCKS) {
    // Simulated progressive status
    return { id: jobId, status: 'queued', progress: 0 };
  }
  const resp = await api.get(`/jobs/${jobId}`);
  return resp.data?.data || resp.data;
}

export async function cancelJob(jobId) {
  if (USE_MOCKS) return { id: jobId, cancelled: true };
  const resp = await api.post(`/jobs/${jobId}/cancel`);
  return resp.data?.data || resp.data;
}

// Adjustments endpoints
export async function listAdjustments(params = {}) {
  if (USE_MOCKS) return { results: [], total: 0, page: 1, pageSize: 50, totalPages: 1 };
  const resp = await api.get('/payroll/adjustments', { params });
  // Backend returns { data, pagination }, normalize to common shape
  const data = resp.data?.data || resp.data;
  if (Array.isArray(data)) return { results: data, total: data.length, page: 1, pageSize: data.length, totalPages: 1 };
  if (data?.results) return data;
  return { results: [], total: 0, page: 1, pageSize: 50, totalPages: 1 };
}

export async function createAdjustment(payload) {
  if (USE_MOCKS) return { data: { id: `adj-${Math.random().toString(36).slice(2, 8)}`, ...payload } };
  const resp = await api.post('/payroll/adjustments', payload);
  return resp.data?.data || resp.data;
}

export async function updateAdjustment(id, patch) {
  if (USE_MOCKS) return { data: { id, ...patch } };
  const resp = await api.put(`/payroll/adjustments/${id}`, patch);
  return resp.data?.data || resp.data;
}

export async function deleteAdjustment(id) {
  if (USE_MOCKS) return { data: { id, deleted: true } };
  const resp = await api.delete(`/payroll/adjustments/${id}`);
  return resp.data?.data || resp.data;
}

export async function getStreamToken(jobId) {
  if (USE_MOCKS) return { token: 'mock-stream-token' };
  const resp = await api.post(`/jobs/${jobId}/stream-token`);
  const data = resp.data?.data || resp.data;
  return data?.token || data;
}

