/**
 * Create tax tables for PAYE (tax_brackets), NAPSA (napsa_rates), and NHIMA (nhima_rates)
 */

exports.up = async function up(knex) {
  // tax_brackets: progressive tax bands per year
  const hasTax = await knex.schema.hasTable('tax_brackets');
  if (!hasTax) {
    await knex.schema.createTable('tax_brackets', (table) => {
      table.integer('year').notNullable();
      table.decimal('min_amount', 12, 2).notNullable();
      table.decimal('max_amount', 12, 2).nullable();
      table.decimal('tax_rate', 6, 4).notNullable(); // e.g., 0.2500 for 25%
      table.boolean('is_active').defaultTo(true);
      table.timestamps(true, true);
      table.unique(['year', 'min_amount', 'max_amount']);
      table.index(['year', 'is_active']);
    });
  }

  // napsa_rates: pension contribution rates per year
  const hasNapsa = await knex.schema.hasTable('napsa_rates');
  if (!hasNapsa) {
    await knex.schema.createTable('napsa_rates', (table) => {
      table.integer('year').notNullable();
      table.decimal('employee_rate', 6, 4).notNullable();
      table.decimal('employer_rate', 6, 4).notNullable();
      table.decimal('min_salary', 12, 2).nullable();
      table.decimal('max_salary', 12, 2).nullable();
      table.boolean('is_active').defaultTo(true);
      table.timestamps(true, true);
      table.unique(['year']);
      table.index(['year', 'is_active']);
    });
  }

  // nhima_rates: health insurance contribution rates per year
  const hasNhima = await knex.schema.hasTable('nhima_rates');
  if (!hasNhima) {
    await knex.schema.createTable('nhima_rates', (table) => {
      table.integer('year').notNullable();
      table.decimal('employee_rate', 6, 4).notNullable();
      table.decimal('employer_rate', 6, 4).notNullable();
      table.decimal('min_salary', 12, 2).nullable();
      table.decimal('max_salary', 12, 2).nullable();
      table.boolean('is_active').defaultTo(true);
      table.timestamps(true, true);
      table.unique(['year']);
      table.index(['year', 'is_active']);
    });
  }

  // Seed basic default rates for the current year if absent
  const year = new Date().getFullYear();

  // Seed tax brackets only if none exist for this year
  const existingBrackets = await knex('tax_brackets').where({ year }).first().catch(() => null);
  if (!existingBrackets) {
    // Example progressive brackets (for development use; adjust to real rates in production)
    const brackets = [
      { min_amount: 0,     max_amount: 4500,  tax_rate: 0.0000 },
      { min_amount: 4501,  max_amount: 36000, tax_rate: 0.2500 },
      { min_amount: 36001, max_amount: 56400, tax_rate: 0.3000 },
      { min_amount: 56401, max_amount: null,  tax_rate: 0.3750 },
    ];
    await knex('tax_brackets').insert(brackets.map((b) => ({
      year,
      min_amount: b.min_amount,
      max_amount: b.max_amount,
      tax_rate: b.tax_rate,
      is_active: true,
      created_at: knex.fn.now(),
      updated_at: knex.fn.now(),
    })));
  }

  // Seed NAPSA default if absent
  const existingNapsa = await knex('napsa_rates').where({ year }).first().catch(() => null);
  if (!existingNapsa) {
    await knex('napsa_rates').insert({
      year,
      employee_rate: 0.0500, // 5%
      employer_rate: 0.0500, // 5%
      min_salary: null,
      max_salary: null,
      is_active: true,
      created_at: knex.fn.now(),
      updated_at: knex.fn.now(),
    });
  }

  // Seed NHIMA default if absent
  const existingNhima = await knex('nhima_rates').where({ year }).first().catch(() => null);
  if (!existingNhima) {
    await knex('nhima_rates').insert({
      year,
      employee_rate: 0.0100, // 1%
      employer_rate: 0.0100, // 1%
      min_salary: null,
      max_salary: null,
      is_active: true,
      created_at: knex.fn.now(),
      updated_at: knex.fn.now(),
    });
  }
};

exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('nhima_rates');
  await knex.schema.dropTableIfExists('napsa_rates');
  await knex.schema.dropTableIfExists('tax_brackets');
};

