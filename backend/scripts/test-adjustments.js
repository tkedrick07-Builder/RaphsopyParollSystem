require('dotenv').config();

// Test script to create sample adjustments
async function testAdjustmentNumbers() {
  const knex = require('knex');
  const knexConfig = require('../knexfile');
  
  const db = knex(knexConfig.development);
  
  // Get a sample tenant
  const tenant = await db('tenants').first();
  if (!tenant) {
    console.log('No tenants found. Please run seed data first.');
    return;
  }
  
  console.log(`Using tenant: ${tenant.name} (${tenant.slug})`);
  
  // Switch to tenant database
  const tenantDb = db.withSchema(tenant.database_name);
  
  // Get a sample employee
  const employee = await tenantDb('employees').first();
  if (!employee) {
    console.log('No employees found in tenant database.');
    return;
  }
  
  console.log(`Using employee: ${employee.id}`);
  
  // Create sample adjustments to test number generation
  const adjustments = [
    {
      employee_id: employee.id,
      period_year: 2025,
      period_month: 1,
      type: 'allowance',
      code: 'OVERTIME',
      description: 'Overtime pay for extra hours',
      amount: 500.00,
      taxable: true,
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      employee_id: employee.id,
      period_year: 2025,
      period_month: 1,
      type: 'deduction',
      code: 'LOAN',
      description: 'Employee loan repayment',
      amount: 200.00,
      taxable: false,
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      employee_id: employee.id,
      period_year: 2025,
      period_month: 2,
      type: 'allowance',
      code: 'BONUS',
      description: 'Performance bonus',
      amount: 1000.00,
      taxable: true,
      created_at: new Date(),
      updated_at: new Date()
    }
  ];
  
  // Generate adjustment numbers for each
  for (let i = 0; i < adjustments.length; i++) {
    const adjustment = adjustments[i];
    const year = adjustment.period_year;
    
    // Get latest adjustment number for the year
    const latestAdjustment = await tenantDb('payroll_adjustments')
      .whereRaw('adjustment_number LIKE ?', [`ADJ-${year}-%`])
      .orderBy('adjustment_number', 'desc')
      .first();
    
    let nextSequence = 1;
    if (latestAdjustment && latestAdjustment.adjustment_number) {
      const match = latestAdjustment.adjustment_number.match(/ADJ-(\\d{4})-(\\d{3})/);
      if (match && parseInt(match[1]) === year) {
        nextSequence = parseInt(match[2]) + 1;
      }
    }
    
    adjustment.adjustment_number = `ADJ-${year}-${String(nextSequence).padStart(3, '0')}`;
    
    console.log(`Creating adjustment ${adjustment.adjustment_number}: ${adjustment.description}`);
    
    const [created] = await tenantDb('payroll_adjustments').insert(adjustment).returning('*');
    console.log(`Created: ${created.adjustment_number} - ${created.description} (ZMW ${created.amount})`);
  }
  
  // List all adjustments to verify
  const allAdjustments = await tenantDb('payroll_adjustments')
    .orderBy('adjustment_number', 'asc');
    
  console.log('\\nAll adjustments:');
  allAdjustments.forEach(adj => {
    console.log(`${adj.adjustment_number}: ${adj.description} - ZMW ${adj.amount} (${adj.type})`);
  });
  
  process.exit(0);
}

testAdjustmentNumbers().catch(console.error);
