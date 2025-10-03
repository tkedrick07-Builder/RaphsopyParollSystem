#!/usr/bin/env node
require('dotenv').config();
const { getTenantDb } = require('./src/config/database');

(async () => {
  try {
    console.log('🔍 Checking tenant_acme (27f4a58b-8a01-4e7e-a1be-ffa5bc678103)...\n');
    
    const tenantDb = getTenantDb('27f4a58b-8a01-4e7e-a1be-ffa5bc678103');
    
    // Check users
    const users = await tenantDb('users').select('email', 'role', 'is_active');
    console.log(`👥 Users found: ${users.length}`);
    users.forEach(user => {
      console.log(`   - ${user.email} (${user.role}) ${user.is_active ? '✅ Active' : '❌ Inactive'}`);
    });
    
    // Check payroll runs
    console.log('\n📊 Checking payroll runs...');
    const runs = await tenantDb('payroll_runs').select('run_number', 'period_year', 'period_month', 'status', 'employee_count').limit(10);
    console.log(`Payroll runs found: ${runs.length}`);
    runs.forEach(run => {
      console.log(`   - ${run.run_number || 'No number'} (${run.period_year}-${String(run.period_month).padStart(2, '0')}) - ${run.status} - ${run.employee_count} employees`);
    });
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error accessing tenant:', error.message);
    console.log('\nThis could mean:');
    console.log('- The tenant database doesn\'t exist');
    console.log('- Database connection issues');
    console.log('- The tenant ID is incorrect');
    process.exit(1);
  }
})();
