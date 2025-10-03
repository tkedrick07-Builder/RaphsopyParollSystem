/**
 * Migration: Create adjustment_templates table
 * 
 * This table stores company-wide adjustment templates that define
 * standard rules for allowances and deductions.
 */

exports.up = function(knex) {
  return knex.schema.createTable('adjustment_templates', function(table) {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    
    // Basic template info
    table.string('name', 100).notNullable();
    table.string('code', 50).notNullable().unique(); // Internal code like 'HOUSING_ALLOW'
    table.text('description');
    
    // Type: allowance or deduction
    table.enu('type', ['allowance', 'deduction']).notNullable();
    
    // Calculation method: percentage of basic pay or fixed amount
    table.enu('calculation_method', ['percentage', 'fixed']).notNullable();
    
    // Default value (percentage rate or fixed amount)
    table.decimal('default_value', 10, 4).notNullable(); // e.g., 25.0000 for 25% or 500.0000 for ZMW 500
    
    // Frequency: recurring (applied every payroll) or once-off (manual only)
    table.enu('frequency', ['recurring', 'once-off']).notNullable().defaultTo('once-off');
    
    // Tax settings
    table.boolean('is_taxable').notNullable().defaultTo(true);
    
    // Status and metadata
    table.boolean('is_active').notNullable().defaultTo(true);
    table.integer('sort_order').defaultTo(0); // For display ordering
    
    // Category for UI grouping (matches existing SimpleAdjustments categories)
    table.string('category', 50); // 'Pay Additions' or 'Pay Deductions'
    
    // Audit fields
    table.uuid('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.uuid('updated_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true); // created_at, updated_at
    
    // Indexes
    table.index(['type', 'is_active']);
    table.index(['frequency', 'is_active']);
    table.index('category');
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('adjustment_templates');
};
