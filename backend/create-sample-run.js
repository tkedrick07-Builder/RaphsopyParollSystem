#!/usr/bin/env node
require('dotenv').config();
const { getTenantDb } = require('./src/config/database');
const { v4: uuidv4 } = require('uuid');

const TENANT_UUID = '0096b583-d4aa-4f67-a848-63dbe7169385';

(async () => {
  try {
    const tenantDb = getTenantDb(TENANT_UUID);
    
    // Create a simple payroll run for testing
    const runData = {
      id: uuidv4(),
      run_number: 'PR-2025-001',
      period_year: 2025,
      period_month: 1,
      status: 'completed',
      employee_count: 2,
      total_gross: 15000.00,
      total_net: 12000.00,
      total_deductions: 3000.00,
      total_paye: 2000.00,
      total_napsa_employee: 500.00,
      total_nhima_employee: 500.00,
      total_napsa_employer: 750.00,
      total_nhima_employer: 375.00,
      total_employer_costs: 1125.00,
      description: 'Sample payroll run for testing',
      workflow_status: 'approved',
      created_at: new Date(),
      updated_at: new Date(),
      started_at: new Date(),
      finished_at: new Date()
    };
    
    await tenantDb('payroll_runs').insert(runData);
    console.log(`✅ Created sample payroll run: ${runData.run_number} (${runData.id})`);
    
    // Create a few sample payslips
    const payslips = [
      {
        id: uuidv4(),
        run_id: runData.id,
        employee_id: uuidv4(),
        period_year: 2025,
        period_month: 1,
        earnings: { basic: 7500, allowances: 0 },
        deductions: { paye: 1000, napsa_employee: 250, nhima_employee: 250, other: 0 },
        gross: 7500.00,
        taxable: 7500.00,
        net: 6000.00,
        details: {
          employee: { id: uuidv4(), first_name: 'John', last_name: 'Doe' },
          employerContributions: { napsa: 375, nhima: 187.5, total: 562.5 }
        },
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: uuidv4(),
        run_id: runData.id,
        employee_id: uuidv4(),
        period_year: 2025,
        period_month: 1,
        earnings: { basic: 7500, allowances: 0 },
        deductions: { paye: 1000, napsa_employee: 250, nhima_employee: 250, other: 0 },
        gross: 7500.00,
        taxable: 7500.00,
        net: 6000.00,
        details: {
          employee: { id: uuidv4(), first_name: 'Jane', last_name: 'Smith' },
          employerContributions: { napsa: 375, nhima: 187.5, total: 562.5 }
        },
        created_at: new Date(),
        updated_at: new Date()
      }
    ];
    
    await tenantDb('payslips').insert(payslips);
    console.log(`✅ Created ${payslips.length} sample payslips`);
    
    console.log(`\n🎉 Test data created successfully!`);
    console.log(`📝 You can now test with:`);
    console.log(`   - Run Number: ${runData.run_number}`);
    console.log(`   - Run UUID: ${runData.id}`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error creating test data:', error.message);
    process.exit(1);
  }
})();
