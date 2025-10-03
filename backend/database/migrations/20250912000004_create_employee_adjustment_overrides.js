/**
 * Migration: Create employee_adjustment_overrides table
 * 
 * This table stores employee-specific adjustment overrides that
 * supersede company-wide template defaults. For example, a manager
 * might get 35% housing allowance instead of the standard 25%.
 */

exports.up = function(knex) {
  return knex.schema.createTable('employee_adjustment_overrides', function(table) {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    
    // Foreign keys
    table.uuid('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    table.uuid('template_id').notNullable().references('id').inTable('adjustment_templates').onDelete('CASCADE');
    
    // Override values
    table.decimal('custom_value', 10, 4).notNullable(); // Override percentage or fixed amount
    table.boolean('is_taxable_override').nullable(); // NULL means use template default, true/false overrides it
    
    // Date range for the override (especially important for loans/temporary adjustments)
    table.date('start_date').notNullable().defaultTo(knex.fn.now());
    table.date('end_date').nullable(); // NULL means no end date (permanent)
    table.integer('duration_months').nullable(); // Alternative to end_date, system calculates end_date
    
    // Status
    table.boolean('is_active').notNullable().defaultTo(true);
    
    // Notes for HR reference
    table.text('notes'); // e.g., "Manager level housing allowance", "24-month loan agreement"
    
    // Audit fields
    table.uuid('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.uuid('updated_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true); // created_at, updated_at
    
    // Constraints and indexes
    table.unique(['employee_id', 'template_id', 'start_date'], 'unique_employee_template_date');
    table.index(['employee_id', 'is_active']);
    table.index(['template_id', 'is_active']);
    table.index(['start_date', 'end_date']);
    table.index('is_active');
    
    // Note: Business logic will enforce that either end_date OR duration_months is provided, not both
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('employee_adjustment_overrides');
};
