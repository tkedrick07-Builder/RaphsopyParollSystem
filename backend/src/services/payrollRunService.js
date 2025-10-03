/**
 * Payroll Run Service
 * Handles payroll run orchestration, persistence, and queries
 */

const { v4: uuidv4, validate: uuidValidate } = require('uuid');
const Decimal = require('decimal.js');
const ZambianTaxCalculationService = require('./taxCalculationService');
const {
  auditLog, performanceLog, info, warn,
} = require('../utils/logger');

class PayrollRunService {
  constructor(tenantDb, tenantId, user) {
    this.db = tenantDb;
    this.tenantId = tenantId;
    this.user = user;
    this.tax = new ZambianTaxCalculationService(tenantDb);
  }

  async ensureSchemas() {
    // Migrations-only approach: apply pending migrations for this tenant database if configured,
    // otherwise verify schema presence and instruct to migrate.
    const migrateOnAccess = (process.env.MIGRATE_TENANT_ON_ACCESS || 'true').toLowerCase() === 'true';
    if (migrateOnAccess) {
      await this.db.migrate.latest();
      return;
    }

    // Validate required tables exist
    const hasRuns = await this.db.schema.hasTable('payroll_runs');
    const hasPayslips = await this.db.schema.hasTable('payslips');
    if (!hasRuns || !hasPayslips) {
      const err = new Error('Payroll tables missing. Please run migrations for this tenant database.');
      err.statusCode = 500;
      throw err;
    }
  }

  /**
   * Generate the next sequential run number for the given year
   * Format: PR-YYYY-NNN (e.g. PR-2024-001, PR-2024-002)
   */
  async generateRunNumber(year) {
    // Find the highest existing run number for this year
    const lastRun = await this.db('payroll_runs')
      .where('period_year', year)
      .whereNotNull('run_number')
      .orderBy('run_number', 'desc')
      .first();

    let nextNumber = 1;
    if (lastRun && lastRun.run_number) {
      // Extract the number from format PR-YYYY-NNN
      const match = lastRun.run_number.match(/PR-(\d{4})-(\d{3})$/);
      if (match && parseInt(match[1]) === year) {
        nextNumber = parseInt(match[2]) + 1;
      }
    }

    return `PR-${year}-${String(nextNumber).padStart(3, '0')}`;
  }

  /**
   * Resolve a run identifier (run number or UUID) to a UUID
   * @param {string} identifier - Either a run number (PR-2024-001) or UUID
   * @returns {Promise<string|null>} - The UUID if found, null otherwise
   */
  async resolveRunId(identifier) {
    if (!identifier) return null;
    
    // Check if it's already a UUID (36 characters with hyphens)
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier)) {
      // Verify UUID exists in database
      const run = await this.db('payroll_runs').where('id', identifier).first();
      return run ? identifier : null;
    }
    
    // Check if it's a run number (PR-YYYY-NNN format)
    if (/^PR-\d{4}-\d{3}$/i.test(identifier)) {
      const run = await this.db('payroll_runs').where('run_number', identifier.toUpperCase()).first();
      return run ? run.id : null;
    }
    
    return null;
  }

  async computePayslips(employees, { year, month }) {
    const totals = {
      count: 0,
      gross: new Decimal(0),
      net: new Decimal(0),
      deductions: new Decimal(0),
      paye: new Decimal(0),
      napsaEmp: new Decimal(0),
      nhimaEmp: new Decimal(0),
      napsaEr: new Decimal(0),
      nhimaEr: new Decimal(0),
      employerCosts: new Decimal(0),
    };

    // Load adjustments for all employees in this period
    const empIds = employees.map((e) => e.id);
    const adjustments = empIds.length > 0 ? await this.db('payroll_adjustments')
      .whereIn('employee_id', empIds)
      .andWhere({ period_year: year, period_month: month }) : [];
    const adjByEmp = new Map();
    for (const a of adjustments) {
      const key = a.employee_id;
      if (!adjByEmp.has(key)) adjByEmp.set(key, []);
      adjByEmp.get(key).push(a);
    }

    const payslips = await Promise.all(employees.map(async (emp) => {
      const basic = new Decimal(emp.basic_salary || 0);
      const empAdjs = adjByEmp.get(emp.id) || [];
      const allowTaxable = empAdjs.filter((a) => a.type === 'allowance' && a.taxable !== false).reduce((acc, a) => acc.plus(new Decimal(a.amount || 0)), new Decimal(0));
      const allowNonTax = empAdjs.filter((a) => a.type === 'allowance' && a.taxable === false).reduce((acc, a) => acc.plus(new Decimal(a.amount || 0)), new Decimal(0));
      const otherDeductions = empAdjs.filter((a) => a.type === 'deduction').reduce((acc, a) => acc.plus(new Decimal(a.amount || 0)), new Decimal(0));

      // Taxable base includes taxable allowances
      const taxableBase = basic.plus(allowTaxable);

      const statutory = await this.tax.calculateStatutoryDeductions(taxableBase.toNumber(), { year });
      const paye = new Decimal(statutory.paye?.totalTax || 0);
      const napsaEmp = new Decimal(statutory.napsa?.employeeContribution || 0);
      const nhimaEmp = new Decimal(statutory.nhima?.employeeContribution || 0);
      const napsaEr = new Decimal(statutory.napsa?.employerContribution || 0);
      const nhimaEr = new Decimal(statutory.nhima?.employerContribution || 0);
      const totalDeds = paye.plus(napsaEmp).plus(nhimaEmp).plus(otherDeductions);
      const totalEarnings = basic.plus(allowTaxable).plus(allowNonTax);
      const net = totalEarnings.minus(totalDeds);

      totals.count += 1;
      totals.gross = totals.gross.plus(totalEarnings);
      totals.net = totals.net.plus(net);
      totals.deductions = totals.deductions.plus(totalDeds);
      totals.paye = totals.paye.plus(paye);
      totals.napsaEmp = totals.napsaEmp.plus(napsaEmp);
      totals.nhimaEmp = totals.nhimaEmp.plus(nhimaEmp);
      totals.napsaEr = totals.napsaEr.plus(napsaEr);
      totals.nhimaEr = totals.nhimaEr.plus(nhimaEr);
      totals.employerCosts = totals.employerCosts.plus(napsaEr).plus(nhimaEr);

      return {
        id: uuidv4(),
        employee_id: emp.id,
        period_year: year,
        period_month: month,
        earnings: {
          basic: basic.toNumber(),
          allowances: allowTaxable.plus(allowNonTax).toNumber(),
          allowances_breakdown: {
            taxable: allowTaxable.toNumber(),
            non_taxable: allowNonTax.toNumber(),
          },
        },
        deductions: {
          paye: paye.toNumber(),
          napsa_employee: napsaEmp.toNumber(),
          nhima_employee: nhimaEmp.toNumber(),
          other: otherDeductions.toNumber(),
        },
        gross: totalEarnings.toNumber(),
        taxable: taxableBase.toNumber(),
        net: net.toNumber(),
        details: {
          employee: {
            id: emp.id,
            first_name: emp.first_name,
            last_name: emp.last_name,
          },
          statutory,
          employerContributions: {
            napsa: napsaEr.toNumber(),
            nhima: nhimaEr.toNumber(),
            total: napsaEr.plus(nhimaEr).toNumber(),
          },
          adjustments: empAdjs.map((a) => ({
            id: a.id, type: a.type, code: a.code, amount: Number(a.amount || 0), taxable: !!a.taxable,
          })),
        },
      };
    }));

    return { payslips, totals };
  }

  async runPayroll({
    year, month, employeeIds = [], options = {},
  }) {
    const startTime = Date.now();
    Decimal.set({ precision: 28, rounding: 4 });

    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
      const err = new Error('Invalid period: year and month are required.');
      err.statusCode = 400;
      throw err;
    }

    await this.ensureSchemas();

    // Idempotency: block if a finalized run exists for this period
    const existingFinalized = await this.db('payroll_runs')
      .where({ period_year: year, period_month: month, status: 'finalized' })
      .first();
    if (existingFinalized) {
      const err = new Error('A finalized payroll run already exists for this period.');
      err.statusCode = 409;
      throw err;
    }

    // Fetch employees in scope
    let empQuery = this.db('employees')
      .select('id', 'first_name', 'last_name', 'basic_salary', 'employment_status');

    if (employeeIds && employeeIds.length > 0) {
      empQuery = empQuery.whereIn('id', employeeIds);
    } else {
      // Default scope: active employees
      empQuery = empQuery.where('employment_status', 'active');
    }

    const employees = await empQuery;

    // Nothing to process
    if (!employees || employees.length === 0) {
      // For dry-run: just return a summary without persisting
      if (options.dryRun) {
        return {
          dryRun: true,
          period: { year, month },
          runId: null,
          totals: {
            count: 0,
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
          payslips: [],
        };
      }
      // Not a dry-run: persist an empty run record so approvals/finalization workflow can proceed
      let runId = null;
      await this.db.transaction(async (trx) => {
        const now = new Date();
        const runNumber = await this.generateRunNumber(year);
        const runRow = {
          id: uuidv4(),
          run_number: runNumber,
          period_year: year,
          period_month: month,
          status: 'running',
          employee_count: 0,
          total_gross: 0,
          total_net: 0,
          total_deductions: 0,
          total_paye: 0,
          total_napsa_employee: 0,
          total_nhima_employee: 0,
          total_napsa_employer: 0,
          total_nhima_employer: 0,
          total_employer_costs: 0,
          description: options.description || null,
          metadata: options.metadata || null,
          created_by: uuidValidate(this.user?.id) ? this.user.id : null,
          workflow_status: options.workflow_status || 'draft',
          submitted_by: options.workflow_status === 'pending_approval' ? (uuidValidate(this.user?.id) ? this.user.id : null) : null,
          submitted_at: options.workflow_status === 'pending_approval' ? now : null,
          started_at: now,
          created_at: now,
          updated_at: now,
        };
        await trx('payroll_runs').insert(runRow);
        runId = runRow.id;

        const finishedAt = new Date();
        const shouldFinalize = !!options.finalize && runRow.workflow_status === 'approved';
        const status = shouldFinalize ? 'finalized' : 'completed';
        const update = {
          status,
          finished_at: finishedAt,
          updated_at: finishedAt,
        };
        if (shouldFinalize) {
          update.finalized_at = finishedAt;
          update.finalized_by = uuidValidate(this.user?.id) ? this.user.id : null;
        }
        await trx('payroll_runs').where({ id: runId }).update(update);
      });

      auditLog('PAYROLL_RUN_COMPLETED', this.user, 'payroll_run', {
        tenantId: this.tenantId, runId, year, month, count: 0, finalized: !!options.finalize,
      });

      return {
        dryRun: false,
        period: { year, month },
        runId,
        totals: {
          count: 0,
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

    // Compute payslips
    const { payslips, totals } = await this.computePayslips(employees, { year, month });

    // For dry-run, return computed result without persisting
    if (options.dryRun) {
      performanceLog('PAYROLL_DRY_RUN', Date.now() - startTime, {
        tenantId: this.tenantId, year, month, count: totals.count,
      });
      return {
        dryRun: true,
        period: { year, month },
        runId: null,
        totals: {
          count: totals.count,
          gross: totals.gross.toNumber(),
          net: totals.net.toNumber(),
          deductions: totals.deductions.toNumber(),
          paye: totals.paye.toNumber(),
          napsa_employee: totals.napsaEmp.toNumber(),
          nhima_employee: totals.nhimaEmp.toNumber(),
          napsa_employer: totals.napsaEr.toNumber(),
          nhima_employer: totals.nhimaEr.toNumber(),
          employer_costs: totals.employerCosts.toNumber(),
        },
        payslips,
      };
    }

    // Persist run + payslips in a transaction
    let runId = null;
    await this.db.transaction(async (trx) => {
      const now = new Date();
      const runNumber = await this.generateRunNumber(year);
      const runRow = {
        id: uuidv4(),
        run_number: runNumber,
        period_year: year,
        period_month: month,
        status: 'running',
        employee_count: totals.count,
        total_gross: totals.gross.toNumber(),
        total_net: totals.net.toNumber(),
        total_deductions: totals.deductions.toNumber(),
        total_paye: totals.paye.toNumber(),
        total_napsa_employee: totals.napsaEmp.toNumber(),
        total_nhima_employee: totals.nhimaEmp.toNumber(),
        total_napsa_employer: totals.napsaEr.toNumber(),
        total_nhima_employer: totals.nhimaEr.toNumber(),
        total_employer_costs: totals.employerCosts.toNumber(),
        description: options.description || null,
        metadata: options.metadata || null,
        created_by: uuidValidate(this.user?.id) ? this.user.id : null,
        // Approvals workflow: default to draft; approval required to finalize
        workflow_status: options.workflow_status || 'draft',
        submitted_by: options.workflow_status === 'pending_approval' ? (uuidValidate(this.user?.id) ? this.user.id : null) : null,
        submitted_at: options.workflow_status === 'pending_approval' ? now : null,
        started_at: now,
        created_at: now,
        updated_at: now,
      };

      await trx('payroll_runs').insert(runRow);
      runId = runRow.id;

      // Attach run_id to payslips and bulk insert
      const payslipRows = payslips.map((p) => ({
        id: p.id,
        run_id: runId,
        employee_id: p.employee_id,
        period_year: p.period_year,
        period_month: p.period_month,
        earnings: p.earnings,
        deductions: p.deductions,
        gross: p.gross,
        taxable: p.taxable,
        net: p.net,
        details: p.details,
        created_at: now,
        updated_at: now,
      }));

      if (payslipRows.length > 0) {
        // Insert in chunks to avoid parameter limits
        const chunkSize = 500;
        for (let i = 0; i < payslipRows.length; i += chunkSize) {
          const chunk = payslipRows.slice(i, i + chunkSize);
          // eslint-disable-next-line no-await-in-loop
          await trx.batchInsert('payslips', chunk, chunkSize);
        }
      }

      // Finalize status
      const finishedAt = new Date();
      const shouldFinalize = !!options.finalize && runRow.workflow_status === 'approved';
      const status = shouldFinalize ? 'finalized' : 'completed';
      const update = {
        status,
        finished_at: finishedAt,
        updated_at: finishedAt,
      };
      if (shouldFinalize) {
        update.finalized_at = finishedAt;
        update.finalized_by = uuidValidate(this.user?.id) ? this.user.id : null;
      }

      await trx('payroll_runs').where({ id: runId }).update(update);
    });

    auditLog('PAYROLL_RUN_COMPLETED', this.user, 'payroll_run', {
      tenantId: this.tenantId, runId, year, month, count: totals.count, finalized: !!options.finalize,
    });
    performanceLog('PAYROLL_RUN', Date.now() - startTime, {
      tenantId: this.tenantId, year, month, count: totals.count,
    });

    return {
      dryRun: false,
      period: { year, month },
      runId,
      totals: {
        count: totals.count,
        gross: totals.gross.toNumber(),
        net: totals.net.toNumber(),
        deductions: totals.deductions.toNumber(),
        paye: totals.paye.toNumber(),
        napsa_employee: totals.napsaEmp.toNumber(),
        nhima_employee: totals.nhimaEmp.toNumber(),
        napsa_employer: totals.napsaEr.toNumber(),
        nhima_employer: totals.nhimaEr.toNumber(),
        employer_costs: totals.employerCosts.toNumber(),
      },
    };
  }

  async listRuns({
    year, month, status, page = 1, pageSize = 20,
  }) {
    await this.ensureSchemas();

    const p = Math.max(1, parseInt(page, 10) || 1);
    const ps = Math.min(100, Math.max(1, parseInt(pageSize, 10) || 20));

    let q = this.db('payroll_runs');
    if (year) q = q.where('period_year', Number(year));
    if (month) q = q.where('period_month', Number(month));
    if (status) q = q.where('status', status);

    const [{ count }] = await q.clone().count('*');
    const total = Number(count);

    const rows = await q
      .orderBy('created_at', 'desc')
      .limit(ps)
      .offset((p - 1) * ps);

    return {
      results: rows, total, page: p, pageSize: ps, totalPages: Math.max(1, Math.ceil(total / ps)),
    };
  }

  async getRunById(id) {
    await this.ensureSchemas();
    const run = await this.db('payroll_runs').where({ id }).first();
    return run || null;
  }

  async listRunPayslips(runId, { page = 1, pageSize = 20 }) {
    await this.ensureSchemas();

    const p = Math.max(1, parseInt(page, 10) || 1);
    const ps = Math.min(100, Math.max(1, parseInt(pageSize, 10) || 20));

    const [{ count }] = await this.db('payslips').where({ run_id: runId }).count('*');
    const total = Number(count);

    const rows = await this.db('payslips')
      .where({ run_id: runId })
      .orderBy('created_at', 'desc')
      .limit(ps)
      .offset((p - 1) * ps);

    return {
      results: rows, total, page: p, pageSize: ps, totalPages: Math.max(1, Math.ceil(total / ps)),
    };
  }

  async getPayslipById(id) {
    await this.ensureSchemas();
    const slip = await this.db('payslips').where({ id }).first();
    return slip || null;
  }

  async finalizeRun(id) {
    await this.ensureSchemas();
    const run = await this.db('payroll_runs').where({ id }).first();
    if (!run) {
      const err = new Error('Payroll run not found');
      err.statusCode = 404;
      throw err;
    }
    if (run.status === 'finalized') {
      const err = new Error('Run is already finalized');
      err.statusCode = 409;
      throw err;
    }
    if (run.workflow_status && run.workflow_status !== 'approved') {
      const err = new Error('Run must be approved before finalization');
      err.statusCode = 409;
      throw err;
    }

    const now = new Date();
    await this.db('payroll_runs').where({ id }).update({
      status: 'finalized',
      finalized_at: now,
      finalized_by: uuidValidate(this.user?.id) ? this.user.id : null,
      updated_at: now,
    });

    auditLog('PAYROLL_RUN_FINALIZED', this.user, 'payroll_run', { tenantId: this.tenantId, runId: id });
    return this.getRunById(id);
  }

  async submitForApproval(id) {
    await this.ensureSchemas();
    const run = await this.db('payroll_runs').where({ id }).first();
    if (!run) {
      const err = new Error('Payroll run not found');
      err.statusCode = 404;
      throw err;
    }
    if (run.workflow_status === 'approved') {
      return run; // already approved
    }
    const now = new Date();
    await this.db('payroll_runs').where({ id }).update({
      workflow_status: 'pending_approval',
      submitted_by: uuidValidate(this.user?.id) ? this.user.id : null,
      submitted_at: now,
      updated_at: now,
    });
    return this.getRunById(id);
  }

  async approveRun(id) {
    await this.ensureSchemas();
    const run = await this.db('payroll_runs').where({ id }).first();
    if (!run) {
      const err = new Error('Payroll run not found');
      err.statusCode = 404;
      throw err;
    }
    const now = new Date();
    await this.db('payroll_runs').where({ id }).update({
      workflow_status: 'approved',
      approved_by: uuidValidate(this.user?.id) ? this.user.id : null,
      approved_at: now,
      updated_at: now,
      rejection_reason: null,
      rejected_by: null,
      rejected_at: null,
    });
    return this.getRunById(id);
  }

  async rejectRun(id, reason = null) {
    await this.ensureSchemas();
    const run = await this.db('payroll_runs').where({ id }).first();
    if (!run) {
      const err = new Error('Payroll run not found');
      err.statusCode = 404;
      throw err;
    }
    const now = new Date();
    await this.db('payroll_runs').where({ id }).update({
      workflow_status: 'rejected',
      rejected_by: uuidValidate(this.user?.id) ? this.user.id : null,
      rejected_at: now,
      updated_at: now,
      rejection_reason: reason,
    });
    return this.getRunById(id);
  }
}

module.exports = PayrollRunService;
