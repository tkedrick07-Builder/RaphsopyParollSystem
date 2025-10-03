/**
 * Seed Sample Data for Employee Testing
 * Creates sample departments and positions for the tenant
 */

const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const knex = require('knex')({
  client: 'postgresql',
  connection: {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_NAME || 'rapsody_payroll_dev',
  }
});

async function seedSampleData() {
  try {
    console.log('🌱 Seeding sample data...\n');

    const tenantSlug = 'tenant-acme';

    // Get tenant ID
    const tenant = await knex('tenants').where('slug', tenantSlug).first();
    if (!tenant) {
      console.error('❌ Tenant not found. Please run create-test-user.js first.');
      process.exit(1);
    }

    console.log(`✅ Found tenant: ${tenant.name} (ID: ${tenant.id})`);

    // Sample departments
    const departments = [
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        name: 'Human Resources',
        code: 'HR',
        description: 'Manages employee relations, recruitment, and policies',
        cost_center: 'CC-HR-001',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        name: 'Finance & Accounting',
        code: 'FIN',
        description: 'Financial management and accounting operations',
        cost_center: 'CC-FIN-001',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        name: 'Information Technology',
        code: 'IT',
        description: 'Technology infrastructure and support',
        cost_center: 'CC-IT-001',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        name: 'Operations',
        code: 'OPS',
        description: 'Daily operations and logistics',
        cost_center: 'CC-OPS-001',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        name: 'Sales & Marketing',
        code: 'SALES',
        description: 'Sales and marketing activities',
        cost_center: 'CC-SALES-001',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      }
    ];

    // Insert departments (skip if exists)
    for (const dept of departments) {
      const existing = await knex('departments')
        .where({ tenant_id: tenant.id, code: dept.code })
        .first();
      
      if (!existing) {
        await knex('departments').insert(dept);
        console.log(`✅ Created department: ${dept.name} (${dept.code})`);
      } else {
        console.log(`ℹ️  Department already exists: ${dept.name} (${dept.code})`);
        dept.id = existing.id; // Use existing ID for positions
      }
    }

    // Sample positions for each department
    const positions = [
      // HR Positions
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        department_id: departments[0].id,
        title: 'HR Manager',
        code: 'HR-MGR',
        description: 'Manages HR operations and strategy',
        level: 'Manager',
        min_salary: 8000.00,
        max_salary: 12000.00,
        employment_type: 'full_time',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        department_id: departments[0].id,
        title: 'HR Officer',
        code: 'HR-OFF',
        description: 'Handles recruitment and employee relations',
        level: 'Officer',
        min_salary: 4000.00,
        max_salary: 6000.00,
        employment_type: 'full_time',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      // Finance Positions
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        department_id: departments[1].id,
        title: 'Finance Manager',
        code: 'FIN-MGR',
        description: 'Oversees financial operations',
        level: 'Manager',
        min_salary: 10000.00,
        max_salary: 15000.00,
        employment_type: 'full_time',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        department_id: departments[1].id,
        title: 'Accountant',
        code: 'ACC',
        description: 'Handles accounting and bookkeeping',
        level: 'Professional',
        min_salary: 5000.00,
        max_salary: 8000.00,
        employment_type: 'full_time',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      // IT Positions
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        department_id: departments[2].id,
        title: 'IT Manager',
        code: 'IT-MGR',
        description: 'Manages IT infrastructure and team',
        level: 'Manager',
        min_salary: 12000.00,
        max_salary: 18000.00,
        employment_type: 'full_time',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        department_id: departments[2].id,
        title: 'Software Developer',
        code: 'DEV',
        description: 'Develops and maintains software applications',
        level: 'Professional',
        min_salary: 7000.00,
        max_salary: 12000.00,
        employment_type: 'full_time',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      // Operations Positions
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        department_id: departments[3].id,
        title: 'Operations Manager',
        code: 'OPS-MGR',
        description: 'Oversees daily operations',
        level: 'Manager',
        min_salary: 9000.00,
        max_salary: 13000.00,
        employment_type: 'full_time',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        department_id: departments[3].id,
        title: 'Operations Officer',
        code: 'OPS-OFF',
        description: 'Handles operational tasks',
        level: 'Officer',
        min_salary: 3500.00,
        max_salary: 5500.00,
        employment_type: 'full_time',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      // Sales Positions
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        department_id: departments[4].id,
        title: 'Sales Manager',
        code: 'SALES-MGR',
        description: 'Manages sales team and strategy',
        level: 'Manager',
        min_salary: 8000.00,
        max_salary: 15000.00,
        employment_type: 'full_time',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: uuidv4(),
        tenant_id: tenant.id,
        department_id: departments[4].id,
        title: 'Sales Representative',
        code: 'SALES-REP',
        description: 'Handles customer sales and relations',
        level: 'Professional',
        min_salary: 3000.00,
        max_salary: 6000.00,
        employment_type: 'full_time',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      }
    ];

    // Insert positions (skip if exists)
    for (const pos of positions) {
      const existing = await knex('positions')
        .where({ tenant_id: tenant.id, code: pos.code })
        .first();
      
      if (!existing) {
        await knex('positions').insert(pos);
        console.log(`✅ Created position: ${pos.title} (${pos.code})`);
      } else {
        console.log(`ℹ️  Position already exists: ${pos.title} (${pos.code})`);
      }
    }

    console.log('\n🎉 Sample data seeded successfully!');
    console.log('\n📋 SUMMARY:');
    console.log('========================');
    console.log(`Departments: ${departments.length}`);
    console.log(`Positions: ${positions.length}`);
    console.log('========================');
    console.log('\n🚀 You can now create employees with these departments and positions.');

  } catch (error) {
    console.error('❌ Error seeding sample data:', error.message);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  } finally {
    await knex.destroy();
  }
}

// Run the script
seedSampleData();