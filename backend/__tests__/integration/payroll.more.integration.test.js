/**
 * Additional Payroll Integration Scenarios
 */

const request = require('supertest');
const express = require('express');
const { asyncHandler, errorHandler } = require('../../src/middleware/errorHandler');
const { requirePayrollAccess, requireHRManager } = require('../../src/middleware/authMiddleware');
const payrollController = require('../../src/controllers/payrollController');

const TEST_TENANT_ID = 't2';
const TEST_USER_UUID = '22222222-2222-2222-2222-222222222222';

function testAuth(role) {
  return (req, res, next) => {
    req.user = { id: TEST_USER_UUID, email: `${role}@example.com`, role, tenantId: TEST_TENANT_ID };
    next();
  };
}
function testTenant(req, res, next) {
  req.tenantId = TEST_TENANT_ID;
  req.tenant = { id: TEST_TENANT_ID, name: 'Test Co 2', status: 'active' };
  req.tenantDb = {};
  next();
}

// Service mock with pagination and filters
jest.mock('../../src/services/payrollRunService', () => {
  const runsByTenant = new Map();
  let seq = 1;
  function Svc(tenantDb, tenantId, user) { this.tenantId = tenantId; this.user = user; }
  Svc.prototype.ensureSchemas = async function(){};
  Svc.prototype._all = function(){ if(!runsByTenant.has(this.tenantId)) runsByTenant.set(this.tenantId, []); return runsByTenant.get(this.tenantId); };
  Svc.prototype.runPayroll = async function({year, month, options = {}}) {
    const ws = options.workflow_status || 'draft';
    const finalized = !!options.finalize && ws === 'approved';
    const run = { id: `run-${seq++}`, period_year: Number(year), period_month: Number(month), workflow_status: ws, status: finalized ? 'finalized' : 'completed', employee_count: 0 };
    this._all().push(run); return { dryRun: false, period: { year, month }, runId: run.id, totals: { count: 0 } };
  };
  Svc.prototype.getRunById = async function(id){ return this._all().find(r => r.id === id) || null; };
  Svc.prototype.finalizeRun = async function(id){ const r = await this.getRunById(id); if (!r) { const e=new Error('not found'); e.statusCode=404; e.isOperational=true; throw e; } if (r.workflow_status !== 'approved') { const e=new Error('approve first'); e.statusCode=409; e.isOperational=true; throw e;} r.status='finalized'; return r; };
  Svc.prototype.submitForApproval = async function(id){ const r=await this.getRunById(id); if(!r){ const e=new Error('not found'); e.statusCode=404; e.isOperational=true; throw e;} r.workflow_status='pending_approval'; return r; };
  Svc.prototype.approveRun = async function(id){ const r=await this.getRunById(id); if(!r){ const e=new Error('not found'); e.statusCode=404; e.isOperational=true; throw e;} r.workflow_status='approved'; return r; };
  Svc.prototype.rejectRun = async function(id, reason){ const r=await this.getRunById(id); if(!r){ const e=new Error('not found'); e.statusCode=404; e.isOperational=true; throw e;} r.workflow_status='rejected'; r.rejection_reason=reason||null; return r; };
  Svc.prototype.listRuns = async function({ year, month, status, page=1, pageSize=5 }={}){
    let arr = this._all().slice();
    if (year) arr = arr.filter(r => r.period_year === Number(year));
    if (month) arr = arr.filter(r => r.period_month === Number(month));
    if (status) arr = arr.filter(r => r.status === status);
    const total = arr.length; const p = Math.max(1, Number(page)||1); const ps = Math.max(1, Number(pageSize)||5);
    const results = arr.slice((p-1)*ps, (p)*ps);
    return { results, total, page: p, pageSize: ps, totalPages: Math.max(1, Math.ceil(total/ps)) };
  };
  Svc.__reset = function(){ runsByTenant.clear(); seq = 1; };
  return Svc;
});

jest.mock('../../src/services/payrollExportService', () => {
  function M() {}
  M.prototype.exportBankCsvByFormat = async function(){ return 'employee_id,employee_name,net_amount\n'; };
  M.prototype.exportBankCsv = async function(){ return 'employee_id,employee_name,net_amount\n'; };
  M.prototype.exportStatutoryCsv = async function(){ return 'employee_id,paye\n'; };
  M.prototype.exportGlCsv = async function(){ return 'account,type,amount\n'; };
  return M;
});

function appFor(role){
  const app = express(); app.use(express.json()); const guard = testAuth(role);
  app.post('/payroll/run', guard, requirePayrollAccess, testTenant, asyncHandler(payrollController.runPayroll));
  app.get('/payroll/runs', guard, requirePayrollAccess, testTenant, asyncHandler(payrollController.listRuns));
  app.get('/payroll/runs/:id', guard, requirePayrollAccess, testTenant, asyncHandler(payrollController.getRun));
  app.post('/payroll/runs/:id/submit', guard, requirePayrollAccess, testTenant, asyncHandler(payrollController.submitRun));
  app.post('/payroll/runs/:id/approve', guard, requireHRManager, testTenant, asyncHandler(payrollController.approveRun));
  app.post('/payroll/runs/:id/reject', guard, requireHRManager, testTenant, asyncHandler(payrollController.rejectRun));
  app.post('/payroll/runs/:id/finalize', guard, requireHRManager, testTenant, asyncHandler(payrollController.finalizeRun));
  app.get('/payroll/runs/:id/export/:kind.csv', guard, requirePayrollAccess, testTenant, asyncHandler(payrollController.exportRunCsv));
  app.use(errorHandler);
  return app;
}

describe('More payroll scenarios', () => {
  beforeEach(() => { const Cls = require('../../src/services/payrollRunService'); if (Cls.__reset) Cls.__reset(); });

  test('reject then resubmit -> approve -> finalize', async () => {
    const hr = appFor('hr_manager');
    const create = await request(hr).post('/payroll/run').send({ year: 2026, month: 1, options: {} });
    const id = create.body?.data?.runId; expect(id).toBeTruthy();

    const reject = await request(hr).post(`/payroll/runs/${id}/reject`).send({ reason: 'Issues' });
    expect(reject.status).toBe(200);

    const officer = appFor('payroll_officer');
    const submit = await request(officer).post(`/payroll/runs/${id}/submit`);
    expect(submit.status).toBe(200);

    const approve = await request(hr).post(`/payroll/runs/${id}/approve`);
    expect(approve.status).toBe(200);

    const finalize = await request(hr).post(`/payroll/runs/${id}/finalize`);
    expect(finalize.status).toBe(200);
    const get = await request(hr).get(`/payroll/runs/${id}`);
    expect(get.body?.data?.status).toBe('finalized');
  });

  test('listing pagination and filters', async () => {
    const hr = appFor('hr_manager');
    // Create 12 runs; mark some finalized
    for (let i=0;i<12;i++) {
      const year = 2027; const month = (i%12)+1;
      const options = (i%3===0) ? { workflow_status: 'approved', finalize: true } : {};
      // eslint-disable-next-line no-await-in-loop
      await request(hr).post('/payroll/run').send({ year, month, options });
    }
    const page2 = await request(hr).get('/payroll/runs').query({ page: 2, pageSize: 5 });
    expect(page2.status).toBe(200);
    expect(page2.body?.data?.results?.length).toBe(5);
    expect(page2.body?.data?.total).toBe(12);
    expect(page2.body?.data?.totalPages).toBe(3);

    const finalizedOnly = await request(hr).get('/payroll/runs').query({ status: 'finalized' });
    expect(finalizedOnly.status).toBe(200);
    const all = finalizedOnly.body?.data?.results || [];
    all.forEach(r => expect(r.status).toBe('finalized'));
  });

  test('exports return CSV when no payslips', async () => {
    const hr = appFor('hr_manager');
    const create = await request(hr).post('/payroll/run').send({ year: 2028, month: 2, options: {} });
    const id = create.body?.data?.runId;
    const bank = await request(hr).get(`/payroll/runs/${id}/export/bank.csv`);
    expect(bank.status).toBe(200);
    expect(bank.headers['content-type']).toMatch(/text\/csv/);
  });
});
