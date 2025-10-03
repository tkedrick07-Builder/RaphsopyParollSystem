/*
  Knex migration to create payroll_adjustments table for per-period allowances and deductions
*/

exports.up = async function up(knex) {
  const has = await knex.schema.hasTable('payroll_adjustments');
  if (!has) {
    await knex.schema.createTable('payroll_adjustments', (t) => {
      t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      t.uuid('employee_id').notNullable();
      t.integer('period_year').notNullable();
      t.integer('period_month').notNullable();
      t.enu('type', ['allowance', 'deduction'], { useNative: true, enumName: 'payroll_adjustment_type' }).notNullable();
      t.string('code', 50).notNullable();
      t.text('description');
      t.decimal('amount', 14, 2).notNullable();
      t.boolean('taxable').notNullable().defaultTo(true); // when allowance, indicates taxable allowance; for deductions, ignored (post-tax by default)
      t.jsonb('metadata');
      t.uuid('created_by');
      t.timestamp('created_at').defaultTo(knex.fn.now());
      t.timestamp('updated_at').defaultTo(knex.fn.now());

      // Indexes and uniqueness
      t.index(['employee_id']);
      t.index(['period_year', 'period_month']);
      t.index(['type']);
      t.index(['code']);
      t.unique(['employee_id', 'period_year', 'period_month', 'type', 'code']);
    });
  }

  // Ensure unique index exists even if table was created previously without it
  await knex.raw(
    "CREATE UNIQUE INDEX IF NOT EXISTS ux_payroll_adjustments_emp_period_type_code ON payroll_adjustments (employee_id, period_year, period_month, type, code)"
  );
};

exports.down = async function down(knex) {
  try {
    await knex.schema.dropTableIfExists('payroll_adjustments');
  } finally {
    try { await knex.raw("DROP TYPE IF EXISTS payroll_adjustment_type"); } catch (_) {}
  }
};

