#!/usr/bin/env node
require('dotenv').config();
const { getTenantDb } = require('./src/config/database');

const TENANTS = [
  { slug: 'tenant_acme', id: '27f4a58b-8a01-4e7e-a1be-ffa5bc678103' },
  { slug: '550e8400-e29b-41d4-a716-446655440000', id: '550e8400-e29b-41d4-a716-446655440000' },
  { slug: 'test_tenant', id: '0096b583-d4aa-4f67-a848-63dbe7169385' }
];

(async () => {
  console.log('🔍 Checking tenant data...\n');

  for (const tenant of TENANTS) {
    try {
      console.log(`📋 Tenant: ${tenant.slug} (${tenant.id})`);
      const tenantDb = getTenantDb(tenant.id);
      
      // Check users
      const users = await tenantDb('users').select('email', 'role', 'is_active');
      console.log(`   👥 Users: ${users.length}`);
      users.forEach(user => {
        console.log(`      - ${user.email} (${user.role}) ${user.is_active ? '✅' : '❌'}`);
      });
      
      // Check payroll runs
      const runs = await tenantDb('payroll_runs').select('run_number', 'period_year', 'period_month', 'status', 'employee_count');
      console.log(`   📊 Payroll Runs: ${runs.length}`);
      runs.forEach(run => {
        console.log(`      - ${run.run_number || 'No number'} (${run.period_year}-${String(run.period_month).padStart(2, '0')}) - ${run.status} - ${run.employee_count} employees`);
      });
      
      console.log('');
    } catch (error) {
      console.log(`   ❌ Error: ${error.message}\n`);
    }
  }
})();
