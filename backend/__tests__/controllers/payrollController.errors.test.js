/**
 * Controller error path tests for payroll
 */

const request = require('supertest');
const express = require('express');
const { asyncHandler, errorHandler } = require('../../src/middleware/errorHandler');
const { requirePayrollAccess, requireHRManager } = require('../../src/middleware/authMiddleware');
const payrollController = require('../../src/controllers/payrollController');

function testAuth(role) {
  return (req, res, next) => { req.user = { id: '11111111-1111-1111-1111-111111111111', role }; next(); };
}
function testTenant(req, res, next) {
  req.tenantId = 't3'; req.tenant = { id: 't3', status: 'active' }; req.tenantDb = {}; next();
}

// Mock service for finalize not found
jest.mock('../../src/services/payrollRunService', () => {
  function Svc() {}
  Svc.prototype.ensureSchemas = async function(){};
  Svc.prototype.finalizeRun = async function() { const e = new Error('Payroll run not found'); e.statusCode = 404; e.isOperational = true; throw e; };
  Svc.prototype.getRunById = async function() { return null; };
  return Svc;
});

// Stub export service globally to avoid csv-stringify dependency and real logic
jest.mock('../../src/services/payrollExportService', () => {
  function M() {}
  M.prototype.exportBankCsvByFormat = async function() { return 'employee_id,employee_name,net_amount\n'; };
  M.prototype.exportBankCsv = async function() { return 'employee_id,employee_name,net_amount\n'; };
  M.prototype.exportStatutoryCsv = async function() { return 'employee_id,paye\n'; };
  M.prototype.exportGlCsv = async function() { return 'account,type,amount\n'; };
  return M;
});

function buildApp(role) {
  const app = express(); app.use(express.json()); const guard = testAuth(role);
  app.post('/payroll/runs/:id/finalize', guard, requireHRManager, testTenant, asyncHandler(payrollController.finalizeRun));
  app.get('/payroll/runs/:id/export/:kind.csv', guard, requirePayrollAccess, testTenant, asyncHandler(payrollController.exportRunCsv));
  app.use(errorHandler); return app;
}

describe('Payroll controller error paths', () => {
  test('invalid export kind returns 400', async () => {
    const app = buildApp('payroll_officer');
    const res = await request(app).get('/payroll/runs/abc/export/unknown.csv');
    expect(res.status).toBe(400);
  });

  test('finalize not found returns 404', async () => {
    const app = buildApp('hr_manager');
    const res = await request(app).post('/payroll/runs/does-not-exist/finalize');
    expect(res.status).toBe(404);
  });

  test('export bank stanbic format returns CSV', async () => {
    // Remock export service to a small stub that returns csv
    jest.resetModules();
    jest.doMock('../../src/services/payrollExportService', () => {
      function M() {}
      M.prototype.exportBankCsvByFormat = async function() { return 'AccountNumber,BeneficiaryName,Amount\n'; };
      return M;
    });
    const app = buildApp('payroll_officer');
    const res = await request(app).get('/payroll/runs/abc/export/bank.csv?format=stanbic');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
  });
});

