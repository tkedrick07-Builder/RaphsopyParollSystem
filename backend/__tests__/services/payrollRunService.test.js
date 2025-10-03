const { getTenantDb } = require('../../src/config/database');
const PayrollRunService = require('../../src/services/payrollRunService');

// Basic test to validate finalize requires approval state

describe('PayrollRunService approvals', () => {
  const tenantId = 'test_service_tenant';
  let db;

  beforeAll(async () => {
    db = getTenantDb(tenantId);
  });

  test('finalize should be blocked when workflow_status is not approved', async () => {
    const svc = new PayrollRunService(db, tenantId, { id: '11111111-1111-1111-1111-111111111111' });
    // Ensure tables exist
    await svc.ensureSchemas();

    const year = 2099; const month = 12;
    // Clean any existing runs for the test period to avoid idempotency conflicts
    try { await db('payroll_runs').where({ period_year: year, period_month: month }).del(); } catch (_) {}

    // Create a run with pending_approval
    const result = await svc.runPayroll({ year, month, employeeIds: [], options: { workflow_status: 'pending_approval' } });
    expect(result).toBeDefined();

    await expect(svc.finalizeRun(result.runId)).rejects.toMatchObject({ statusCode: 409 });

    // Approve then finalize
    await svc.approveRun(result.runId);
    const finalized = await svc.finalizeRun(result.runId);
    expect(finalized.status).toBe('finalized');
  }, 30000);
});

