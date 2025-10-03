/*
  Knex migration to create payroll_runs and payslips with indexes and partial unique index
*/

exports.up = async function up(knex) {
  const hasRuns = await knex.schema.hasTable('payroll_runs');
  if (!hasRuns) {
    await knex.schema.createTable('payroll_runs', (t) => {
      t.uuid('id').primary().notNullable();
      t.integer('period_year').notNullable();
      t.integer('period_month').notNullable();
      t.string('status', 24).notNullable().defaultTo('completed');
      t.integer('employee_count').notNullable().defaultTo(0);
      t.decimal('total_gross', 14, 2).notNullable().defaultTo(0);
      t.decimal('total_net', 14, 2).notNullable().defaultTo(0);
      t.decimal('total_deductions', 14, 2).notNullable().defaultTo(0);
      t.decimal('total_paye', 14, 2).notNullable().defaultTo(0);
      t.decimal('total_napsa_employee', 14, 2).notNullable().defaultTo(0);
      t.decimal('total_nhima_employee', 14, 2).notNullable().defaultTo(0);
      t.decimal('total_napsa_employer', 14, 2).notNullable().defaultTo(0);
      t.decimal('total_nhima_employer', 14, 2).notNullable().defaultTo(0);
      t.decimal('total_employer_costs', 14, 2).notNullable().defaultTo(0);
      t.text('description');
      t.jsonb('metadata');
      t.uuid('created_by');
      t.uuid('finalized_by');
      t.timestamp('finalized_at');
      t.timestamp('started_at').defaultTo(knex.fn.now());
      t.timestamp('finished_at');
      t.timestamp('created_at').defaultTo(knex.fn.now());
      t.timestamp('updated_at').defaultTo(knex.fn.now());
      // Approvals workflow
      t.string('workflow_status', 32).notNullable().defaultTo('approved'); // draft|pending_approval|approved|rejected
      t.uuid('submitted_by');
      t.timestamp('submitted_at');
      t.uuid('approved_by');
      t.timestamp('approved_at');
      t.uuid('rejected_by');
      t.timestamp('rejected_at');
      t.text('rejection_reason');
    });
    await knex.schema.alterTable('payroll_runs', (t) => {
      t.index(['period_year', 'period_month']);
      t.index(['status']);
      t.index(['workflow_status']);
      t.index(['created_at']);
    });
  } else {
    // Ensure approvals columns exist
    const addIfMissing = async (col, cb) => {
      const exists = await knex.schema.hasColumn('payroll_runs', col);
      if (!exists) await knex.schema.alterTable('payroll_runs', cb);
    };
    await addIfMissing('total_napsa_employer', (t) => t.decimal('total_napsa_employer', 14, 2).notNullable().defaultTo(0));
    await addIfMissing('total_nhima_employer', (t) => t.decimal('total_nhima_employer', 14, 2).notNullable().defaultTo(0));
    await addIfMissing('total_employer_costs', (t) => t.decimal('total_employer_costs', 14, 2).notNullable().defaultTo(0));
    await addIfMissing('workflow_status', (t) => t.string('workflow_status', 32).notNullable().defaultTo('approved'));
    await addIfMissing('submitted_by', (t) => t.uuid('submitted_by'));
    await addIfMissing('submitted_at', (t) => t.timestamp('submitted_at'));
    await addIfMissing('approved_by', (t) => t.uuid('approved_by'));
    await addIfMissing('approved_at', (t) => t.timestamp('approved_at'));
    await addIfMissing('rejected_by', (t) => t.uuid('rejected_by'));
    await addIfMissing('rejected_at', (t) => t.timestamp('rejected_at'));
    await addIfMissing('rejection_reason', (t) => t.text('rejection_reason'));
  }

  const hasPayslips = await knex.schema.hasTable('payslips');
  if (!hasPayslips) {
    await knex.schema.createTable('payslips', (t) => {
      t.uuid('id').primary().notNullable();
      t.uuid('run_id').notNullable().references('id').inTable('payroll_runs').onDelete('CASCADE');
      t.uuid('employee_id').notNullable();
      t.integer('period_year').notNullable();
      t.integer('period_month').notNullable();
      t.jsonb('earnings').notNullable().defaultTo('{}');
      t.jsonb('deductions').notNullable().defaultTo('{}');
      t.decimal('gross', 14, 2).notNullable().defaultTo(0);
      t.decimal('taxable', 14, 2).notNullable().defaultTo(0);
      t.decimal('net', 14, 2).notNullable().defaultTo(0);
      t.jsonb('details');
      t.timestamp('created_at').defaultTo(knex.fn.now());
      t.timestamp('updated_at').defaultTo(knex.fn.now());
    });
    await knex.schema.alterTable('payslips', (t) => {
      t.index(['run_id']);
      t.index(['employee_id']);
      t.index(['period_year', 'period_month']);
    });
  }

  // Add partial unique index: one finalized run per period
  await knex.raw("CREATE UNIQUE INDEX IF NOT EXISTS ux_payroll_runs_period_finalized ON payroll_runs (period_year, period_month) WHERE status = 'finalized'");
};

exports.down = async function down(knex) {
  // We won't drop tables in down for safety; optionally drop indexes
  await knex.raw('DROP INDEX IF EXISTS ux_payroll_runs_period_finalized');
};

