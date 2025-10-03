/**
 * Migration: Add basic_pay field to employees table
 * 
 * In Zambia, "Basic Pay" is the foundation salary used for calculating
 * percentage-based allowances (e.g., Housing Allowance = 25% of Basic Pay).
 * This field can be position-based but individualized through negotiation.
 */

exports.up = function(knex) {
  return knex.schema.alterTable('employees', function(table) {
    // Basic pay field - foundation for percentage calculations
    table.decimal('basic_pay', 12, 2).nullable(); // e.g., 15000.00 ZMW
    
    // Optional: Track when basic pay was last updated
    table.timestamp('basic_pay_updated_at').nullable();
    
    // Optional: Track who updated the basic pay for audit
    table.uuid('basic_pay_updated_by').references('id').inTable('users').onDelete('SET NULL');
    
    // Add index for performance when calculating adjustments
    table.index('basic_pay');
  });
};

exports.down = function(knex) {
  return knex.schema.alterTable('employees', function(table) {
    table.dropColumn('basic_pay');
    table.dropColumn('basic_pay_updated_at');
    table.dropColumn('basic_pay_updated_by');
  });
};
