#!/usr/bin/env node
require('dotenv').config();
const { getTenantDb } = require('./src/config/database');

const TENANT_UUID = '27f4a58b-8a01-4e7e-a1be-ffa5bc678103'; // tenant_acme
const EMAIL = 'test@example.com';

(async () => {
  try {
    console.log('🔓 Resetting account lockout...\n');
    
    const tenantDb = getTenantDb(TENANT_UUID);
    
    // Check current lockout status
    const user = await tenantDb('users').where({ email: EMAIL.toLowerCase() }).first();
    
    if (!user) {
      console.log('❌ User not found');
      process.exit(1);
    }
    
    console.log('📋 Current user status:');
    console.log(`   Email: ${user.email}`);
    console.log(`   Role: ${user.role}`);
    console.log(`   Active: ${user.is_active ? '✅' : '❌'}`);
    console.log(`   Failed Attempts: ${user.failed_login_attempts || 0}`);
    console.log(`   Locked Until: ${user.locked_until ? new Date(user.locked_until).toLocaleString() : 'Not locked'}`);
    
    // Reset the lockout
    const result = await tenantDb('users')
      .where({ email: EMAIL.toLowerCase() })
      .update({
        failed_login_attempts: 0,
        locked_until: null,
        updated_at: new Date()
      });
    
    if (result > 0) {
      console.log('\n✅ Account lockout has been reset!');
      console.log('🎉 You can now try logging in again with:');
      console.log(`   Email: ${EMAIL}`);
      console.log(`   Password: test123`);
      console.log(`   Tenant ID: tenant_acme`);
    } else {
      console.log('\n❌ Failed to reset lockout');
    }
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error resetting lockout:', error.message);
    process.exit(1);
  }
})();
