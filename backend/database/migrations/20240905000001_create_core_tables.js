/**
 * Initial database migration for Rapsody Payroll System
 * Creates core tables: tenants, users, employees, departments, positions
 */

exports.up = async function(knex) {
  // Create tenants table (multi-tenant architecture)
  await knex.schema.createTable('tenants', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('name', 100).notNullable();
    table.string('slug', 50).notNullable().unique();
    table.string('email', 255).notNullable();
    table.string('phone', 20);
    table.text('address');
    table.string('city', 100);
    table.string('country', 100).defaultTo('Zambia');
    table.string('tax_number', 50);
    table.string('logo_url', 500);
    table.enum('status', ['active', 'inactive', 'suspended']).defaultTo('active');
    table.integer('license_limit').defaultTo(50);
    table.integer('current_users').defaultTo(0);
    table.jsonb('settings').defaultTo('{}');
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();
    
    // Indexes
    table.index(['status']);
    table.index(['slug']);
  });

  // Create departments table
  await knex.schema.createTable('departments', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('name', 100).notNullable();
    table.string('code', 20).notNullable();
    table.text('description');
    table.uuid('manager_id').nullable(); // Will add foreign key later
    table.string('cost_center', 50);
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();
    
    // Composite unique constraint
    table.unique(['tenant_id', 'code']);
    table.index(['tenant_id', 'is_active']);
  });

  // Create positions table
  await knex.schema.createTable('positions', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.uuid('department_id').notNullable().references('id').inTable('departments').onDelete('CASCADE');
    table.string('title', 100).notNullable();
    table.string('code', 20).notNullable();
    table.text('description');
    table.string('level', 50); // Junior, Mid, Senior, etc.
    table.decimal('min_salary', 12, 2);
    table.decimal('max_salary', 12, 2);
    table.enum('employment_type', ['full_time', 'part_time', 'contract', 'temporary']).defaultTo('full_time');
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();
    
    table.unique(['tenant_id', 'code']);
    table.index(['tenant_id', 'department_id']);
  });

  // Create users table (system users with authentication)
  await knex.schema.createTable('users', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('email', 255).notNullable();
    table.string('password_hash', 255).notNullable();
    table.enum('role', ['admin', 'hr_manager', 'payroll_officer', 'supervisor', 'employee']).notNullable();
    table.string('first_name', 100).notNullable();
    table.string('last_name', 100).notNullable();
    table.string('phone_primary', 20);
    table.string('phone_secondary', 20);
    table.boolean('is_active').defaultTo(true);
    table.integer('failed_login_attempts').defaultTo(0);
    table.timestamp('locked_until').nullable();
    table.timestamp('last_login').nullable();
    table.boolean('two_factor_enabled').defaultTo(false);
    table.string('two_factor_secret', 255).nullable();
    table.string('avatar_url', 500);
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();
    
    // Composite unique constraint for email per tenant
    table.unique(['tenant_id', 'email']);
    table.index(['tenant_id', 'role']);
    table.index(['tenant_id', 'is_active']);
  });

  // Create employees table (detailed employee information)
  await knex.schema.createTable('employees', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.uuid('user_id').nullable().references('id').inTable('users').onDelete('SET NULL');
    table.string('employee_id', 50).notNullable(); // Company employee number
    table.string('first_name', 100).notNullable();
    table.string('last_name', 100).notNullable();
    table.string('middle_name', 100);
    table.string('email', 255);
    table.string('phone_primary', 20);
    table.string('phone_secondary', 20);
    table.date('date_of_birth');
    table.enum('gender', ['male', 'female', 'other']);
    table.enum('marital_status', ['single', 'married', 'divorced', 'widowed']);
    table.string('national_id', 50);
    table.string('passport_number', 50);
    table.text('address');
    table.string('city', 100);
    table.string('postal_code', 20);
    table.string('emergency_contact_name', 100);
    table.string('emergency_contact_phone', 20);
    table.string('emergency_contact_relationship', 50);
    
    // Employment details
    table.uuid('department_id').notNullable().references('id').inTable('departments').onDelete('RESTRICT');
    table.uuid('position_id').notNullable().references('id').inTable('positions').onDelete('RESTRICT');
    table.uuid('supervisor_id').nullable().references('id').inTable('employees').onDelete('SET NULL');
    table.date('hire_date').notNullable();
    table.date('termination_date').nullable();
    table.enum('employment_status', ['active', 'terminated', 'suspended', 'on_leave']).defaultTo('active');
    table.enum('employment_type', ['full_time', 'part_time', 'contract', 'temporary']).defaultTo('full_time');
    table.decimal('basic_salary', 12, 2).notNullable();
    table.enum('salary_frequency', ['monthly', 'bi_weekly', 'weekly']).defaultTo('monthly');
    
    // Tax and statutory information
    table.string('paye_number', 50);
    table.string('napsa_number', 50);
    table.string('nhima_number', 50);
    table.decimal('tax_exempt_amount', 12, 2).defaultTo(0);
    table.boolean('is_tax_exempt').defaultTo(false);
    
    // Bank details
    table.string('bank_name', 100);
    table.string('bank_account_number', 50);
    table.string('bank_branch', 100);
    table.string('bank_swift_code', 20);
    
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();
    
    // Unique constraints
    table.unique(['tenant_id', 'employee_id']);
    table.unique(['tenant_id', 'national_id']);
    table.unique(['tenant_id', 'email']);
    
    // Indexes
    table.index(['tenant_id', 'employment_status']);
    table.index(['tenant_id', 'department_id']);
    table.index(['tenant_id', 'supervisor_id']);
    table.index(['hire_date', 'termination_date']);
  });

  // Create employee_documents table for storing document references
  await knex.schema.createTable('employee_documents', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.uuid('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    table.string('document_type', 50).notNullable(); // 'cv', 'contract', 'id_copy', etc.
    table.string('document_name', 255).notNullable();
    table.string('file_path', 500).notNullable();
    table.string('file_type', 20);
    table.bigInteger('file_size');
    table.uuid('uploaded_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
    
    table.index(['tenant_id', 'employee_id']);
    table.index(['document_type']);
  });

  // Add foreign key constraint for department manager after users table is created
  await knex.schema.alterTable('departments', (table) => {
    table.foreign('manager_id').references('id').inTable('users').onDelete('SET NULL');
    table.index(['manager_id']);
  });
};

exports.down = async function(knex) {
  // Drop tables in reverse order due to foreign key constraints
  await knex.schema.dropTableIfExists('employee_documents');
  await knex.schema.dropTableIfExists('employees');
  await knex.schema.dropTableIfExists('users');
  await knex.schema.dropTableIfExists('positions');
  await knex.schema.dropTableIfExists('departments');
  await knex.schema.dropTableIfExists('tenants');
};
