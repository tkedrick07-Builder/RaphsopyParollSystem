/**
 * Payroll Integration Tests
 * Covers RBAC, approvals workflow, finalize gating, idempotency, exports, and async enqueueing
 */

const request = require('supertest');
const express = require('express');
const { asyncHandler, errorHandler } = require('../../src/middleware/errorHandler');
const { authMiddleware, requirePayrollAccess, requireHRManager } = require('../../src/middleware/authMiddleware');
const payrollController = require('../../src/controllers/payrollController');

// Test helpers
const TEST_TENANT_ID = 't1';
const TEST_USER_UUID = '11111111-1111-1111-1111-111111111111';

// Lightweight auth stub that sets req.user with a specific role
function testAuth(role) {
  return (req, res, next) => {
    req.user = { id: TEST_USER_UUID, email: `${role}@example.com`, role, tenantId: TEST_TENANT_ID };
    next();
  };
}

// Lightweight tenant stub that sets tenant context
function testTenant(req, res, next) {
  req.tenantId = TEST_TENANT_ID;
  req.tenant = { id: TEST_TENANT_ID, name: 'Test Co', status: 'active' };
  req.tenantDb = {}; // unused by mocked service
  next();
}

// Mock the service with in-factory state; export a CJS constructor to match require()
jest.mock('../../src/services/payrollRunService', () => {
  const runsByTenant = new Map();
  let runSeq = 1;
  function MockPayrollRunService(tenantDb, tenantId, user) {
    this.tenantId = tenantId;
    this.user = user;
  }
  MockPayrollRunService.prototype.ensureSchemas = async function () {};
  MockPayrollRunService.prototype._runs = function () {
    if (!runsByTenant.has(this.tenantId)) runsByTenant.set(this.tenantId, []);
    return runsByTenant.get(this.tenantId);
  };
  MockPayrollRunService.prototype.runPayroll = async function ({ year, month, employeeIds = [], options = {} }) {
    const existingFinalized = this._runs().find(r => r.period_year === Number(year) && r.period_month === Number(month) && r.status === 'finalized');
if (existingFinalized) { const err = new Error('A finalized payroll run already exists for this period.'); err.statusCode = 409; err.isOperational = true; throw err; }
    if (options.dryRun) { return { dryRun: true, period: { year: Number(year), month: Number(month) }, runId: null, totals: { count: 0, gross: 0, net: 0, deductions: 0, paye: 0, napsa_employee: 0, nhima_employee: 0, napsa_employer: 0, nhima_employer: 0, employer_costs: 0 }, payslips: [] }; }
    const ws = options.workflow_status || 'draft';
    const shouldFinalize = !!options.finalize && ws === 'approved';
    const run = { id: `run-${runSeq++}`, period_year: Number(year), period_month: Number(month), status: shouldFinalize ? 'finalized' : 'completed', workflow_status: ws, employee_count: 0, total_gross: 0, total_net: 0, total_deductions: 0, total_paye: 0, total_napsa_employee: 0, total_nhima_employee: 0, total_napsa_employer: 0, total_nhima_employer: 0, total_employer_costs: 0, created_by: this.user?.id || null };
    this._runs().push(run);
    return { dryRun: false, period: { year: Number(year), month: Number(month) }, runId: run.id, totals: { count: 0, gross: 0, net: 0, deductions: 0, paye: 0, napsa_employee: 0, nhima_employee: 0, napsa_employer: 0, nhima_employer: 0, employer_costs: 0 } };
  };
  MockPayrollRunService.prototype.listRuns = async function () { const rows = this._runs().slice(); return { results: rows, total: rows.length, page: 1, pageSize: rows.length || 1, totalPages: 1 }; };
  MockPayrollRunService.prototype.getRunById = async function (id) { return this._runs().find(r => r.id === id) || null; };
  MockPayrollRunService.prototype.listRunPayslips = async function () { return { results: [], total: 0, page: 1, pageSize: 1, totalPages: 1 }; };
  MockPayrollRunService.prototype.getPayslipById = async function () { return null; };
MockPayrollRunService.prototype.finalizeRun = async function (id) { const run = await this.getRunById(id); if (!run) { const e = new Error('Payroll run not found'); e.statusCode = 404; e.isOperational = true; throw e; } if (run.status === 'finalized') { const e = new Error('Run is already finalized'); e.statusCode = 409; e.isOperational = true; throw e; } if (run.workflow_status !== 'approved') { const e = new Error('Run must be approved before finalization'); e.statusCode = 409; e.isOperational = true; throw e; } run.status = 'finalized'; return run; };
MockPayrollRunService.prototype.submitForApproval = async function (id) { const run = await this.getRunById(id); if (!run) { const e = new Error('Payroll run not found'); e.statusCode = 404; e.isOperational = true; throw e; } run.workflow_status = 'pending_approval'; return run; };
MockPayrollRunService.prototype.approveRun = async function (id) { const run = await this.getRunById(id); if (!run) { const e = new Error('Payroll run not found'); e.statusCode = 404; e.isOperational = true; throw e; } run.workflow_status = 'approved'; return run; };
MockPayrollRunService.prototype.rejectRun = async function (id, reason) { const run = await this.getRunById(id); if (!run) { const e = new Error('Payroll run not found'); e.statusCode = 404; e.isOperational = true; throw e; } run.workflow_status = 'rejected'; run.rejection_reason = reason || null; return run; };
  MockPayrollRunService.__reset = function () { runsByTenant.clear(); runSeq = 1; };
  return MockPayrollRunService;
});
jest.mock('../../src/services/payrollExportService', () => {
  function MockExportService() {}
  MockExportService.prototype.exportBankCsvByFormat = async function () { return 'employee_id,employee_name,net_amount\n1,John,0.00\n'; };
  MockExportService.prototype.exportBankCsv = async function () { return 'employee_id,employee_name,net_amount\n1,John,0.00\n'; };
  MockExportService.prototype.exportStatutoryCsvByFormat = async function () { return 'employee_id,paye\n1,0.00\n'; };
  MockExportService.prototype.exportStatutoryCsv = async function () { return 'employee_id,paye\n1,0.00\n'; };
  MockExportService.prototype.exportGlCsvByFormat = async function () { return 'account,type,amount\nPayroll Expense,DR,0.00\n'; };
  MockExportService.prototype.exportGlCsv = async function () { return 'account,type,amount\nPayroll Expense,DR,0.00\n'; };
  return MockExportService;
});

// Mock queue for async
jest.mock('../../src/queues/payrollQueue', () => ({
  __esModule: true,
  addPayrollRunJob: async ({ tenantId, year, month }) => ({ id: `run:${tenantId}:${year}:${month}` }),
  getJob: async (id) => ({ id, getState: async () => 'waiting', getProgress: async () => 0, returnvalue: null }),
  payrollQueueEvents: { on: jest.fn(), off: jest.fn() },
}));

// Build a test app
function createApp(role) {
  const app = express();
  app.use(express.json());
  const guard = testAuth(role);

  // Routes replicating relevant payroll endpoints with real RBAC middleware
  app.post('/payroll/run', guard, requirePayrollAccess, testTenant, asyncHandler(payrollController.runPayroll));
  app.post('/payroll/run/async', guard, requirePayrollAccess, testTenant, asyncHandler(payrollController.runPayrollAsync));

  app.get('/payroll/runs/:id', guard, requirePayrollAccess, testTenant, asyncHandler(payrollController.getRun));
  app.get('/payroll/runs', guard, requirePayrollAccess, testTenant, asyncHandler(payrollController.listRuns));
  app.post('/payroll/runs/:id/submit', guard, requirePayrollAccess, testTenant, asyncHandler(payrollController.submitRun));
  app.post('/payroll/runs/:id/approve', guard, requireHRManager, testTenant, asyncHandler(payrollController.approveRun));
  app.post('/payroll/runs/:id/reject', guard, requireHRManager, testTenant, asyncHandler(payrollController.rejectRun));
  app.post('/payroll/runs/:id/finalize', guard, requireHRManager, testTenant, asyncHandler(payrollController.finalizeRun));

  app.get('/payroll/runs/:id/export/:kind.csv', guard, requirePayrollAccess, testTenant, asyncHandler(payrollController.exportRunCsv));

  // Attach error handler to return JSON error responses
  app.use(errorHandler);

  return app;
}

describe('Payroll API Integration', () => {
  beforeEach(() => {
    const Cls = require('../../src/services/payrollRunService');
    if (Cls && typeof Cls.__reset === 'function') Cls.__reset();
  });

  test('RBAC: payroll_officer cannot finalize on run creation', async () => {
    const app = createApp('payroll_officer');
    const res = await request(app)
      .post('/payroll/run')
      .send({ year: 2025, month: 8, employeeIds: [], options: { finalize: true } });
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/Only HR Manager or Admin/);
  });

  test('Run creation default workflow is draft; finalize gated until approved', async () => {
    const app = createApp('hr_manager');
    // Create run without finalize
    const res = await request(app)
      .post('/payroll/run')
      .send({ year: 2025, month: 8, options: { finalize: false } });
    expect(res.status).toBe(201);
    const runId = res.body?.data?.runId;
    expect(runId).toBeTruthy();

    // Verify status is completed and workflow draft
    const get1 = await request(app).get(`/payroll/runs/${runId}`);
    expect(get1.status).toBe(200);
    expect(get1.body?.data?.status).toBe('completed');
    expect(get1.body?.data?.workflow_status).toBe('draft');

    // Try finalize directly (HR Manager allowed to call endpoint, but gating applies)
    const fin1 = await request(app).post(`/payroll/runs/${runId}/finalize`);
    expect(fin1.status).toBe(409);
    expect(fin1.body.message).toMatch(/approved/);

    // Submit and approve
    const appOfficer = createApp('payroll_officer');
    const sub = await request(appOfficer).post(`/payroll/runs/${runId}/submit`);
    expect(sub.status).toBe(200);

    const approve = await request(app).post(`/payroll/runs/${runId}/approve`);
    expect(approve.status).toBe(200);

    // Finalize now
    const fin2 = await request(app).post(`/payroll/runs/${runId}/finalize`);
    expect(fin2.status).toBe(200);
    const get2 = await request(app).get(`/payroll/runs/${runId}`);
    expect(get2.body?.data?.status).toBe('finalized');
  });

  test('Idempotency: block run creation when a finalized run exists for period', async () => {
    const app = createApp('hr_manager');
    // Create and approve + finalize
    const r = await request(app).post('/payroll/run').send({ year: 2025, month: 7, options: { finalize: false } });
    const id = r.body?.data?.runId;
    await request(app).post(`/payroll/runs/${id}/approve`);
    await request(app).post(`/payroll/runs/${id}/finalize`);

    // Attempt another run same period
    const r2 = await request(app).post('/payroll/run').send({ year: 2025, month: 7, options: { finalize: false } });
    expect(r2.status).toBe(409);
  });

  test('Exports: bank/statutory/gl csv return CSV content', async () => {
    const app = createApp('hr_manager');
    const r = await request(app).post('/payroll/run').send({ year: 2025, month: 6, options: {} });
    const id = r.body?.data?.runId;

    const bank = await request(app).get(`/payroll/runs/${id}/export/bank.csv`);
    expect(bank.status).toBe(200);
    expect(bank.headers['content-type']).toMatch(/text\/csv/);
    expect(bank.text).toMatch(/employee_id/);

    const stat = await request(app).get(`/payroll/runs/${id}/export/statutory.csv`);
    expect(stat.status).toBe(200);
    expect(stat.headers['content-type']).toMatch(/text\/csv/);

    const gl = await request(app).get(`/payroll/runs/${id}/export/gl.csv`);
    expect(gl.status).toBe(200);
    expect(gl.headers['content-type']).toMatch(/text\/csv/);
  });

  test('Async enqueue: RBAC and success path', async () => {
    // Officer denied finalize in async
    const appOfficer = createApp('payroll_officer');
    const denied = await request(appOfficer).post('/payroll/run/async').send({ year: 2025, month: 5, options: { finalize: true } });
    expect(denied.status).toBe(403);

    // HR Manager can enqueue
    const app = createApp('hr_manager');
    const queued = await request(app).post('/payroll/run/async').send({ year: 2025, month: 5, options: { finalize: false } });
    expect(queued.status).toBe(202);
    expect(queued.body?.jobId).toBe(`run:${TEST_TENANT_ID}:2025:5`);
  });

  test('Non-HR cannot set approved state directly; sanitized to pending_approval', async () => {
    const app = createApp('payroll_officer');
    const res = await request(app)
      .post('/payroll/run')
      .send({ year: 2025, month: 9, options: { workflow_status: 'approved' } });
    expect(res.status).toBe(201);
    const runId = res.body?.data?.runId;
    const get = await request(app).get(`/payroll/runs/${runId}`);
    expect(get.body?.data?.workflow_status).toBe('pending_approval');
  });
});
