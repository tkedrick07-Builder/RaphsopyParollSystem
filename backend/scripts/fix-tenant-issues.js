require('dotenv').config();

async function fixTenantIssues() {
  console.log('🏢 Fixing tenant issues...');
  
  const knex = require('knex');
  const knexConfig = require('../knexfile');
  const db = knex(knexConfig.development);
  
  try {
    // Check current tenants
    const tenants = await db('tenants').select('*');
    console.log(`🏢 Found ${tenants.length} tenants:`);
    
    tenants.forEach(tenant => {
      console.log(`  - ${tenant.name} (${tenant.slug})`);
      console.log(`    ID: ${tenant.id}`);
      console.log(`    Status: ${tenant.status}`);
      console.log(`    Email: ${tenant.email}`);
      console.log('');
    });
    
    // Check users and their tenant associations
    const users = await db('users').select('*');
    console.log(`👥 Found ${users.length} users:`);
    
    users.forEach(user => {
      console.log(`  - ${user.email}`);
      console.log(`    Tenant ID: ${user.tenant_id || 'NOT SET'}`);
      console.log(`    Role: ${user.role || 'NOT SET'}`);
      console.log('');
    });
    
    // Fix tenant issues
    console.log('🔧 Fixing tenant issues...');
    
    // Ensure all tenants are active
    const tenantUpdateResult = await db('tenants')
      .update({
        status: 'active',
        updated_at: new Date()
      });
    
    console.log(`✅ Updated ${tenantUpdateResult} tenants to active status`);
    
    // Fix users without tenant associations
    let fixedUsers = 0;
    if (tenants.length > 0) {
      const defaultTenant = tenants[0]; // Use first tenant as default
      
      const usersWithoutTenant = await db('users')
        .whereNull('tenant_id')
        .orWhere('tenant_id', '');
      
      if (usersWithoutTenant.length > 0) {
        console.log(`🔧 Found ${usersWithoutTenant.length} users without tenant association`);
        
        const userUpdateResult = await db('users')
          .whereNull('tenant_id')
          .orWhere('tenant_id', '')
          .update({
            tenant_id: defaultTenant.id,
            updated_at: new Date()
          });
        
        fixedUsers = userUpdateResult;
        console.log(`✅ Associated ${userUpdateResult} users with tenant: ${defaultTenant.name}`);
      }
    }
    
    // Show final status
    console.log('\n📋 Final Status:');
    const finalTenants = await db('tenants').select('*');
    const finalUsers = await db('users').select('email', 'tenant_id', 'role');
    
    console.log('\n🏢 Tenants:');
    finalTenants.forEach(tenant => {
      console.log(`  ✅ ${tenant.name} (${tenant.slug}) - Status: ${tenant.status}`);
      console.log(`     ID: ${tenant.id}`);
    });
    
    console.log('\n👥 Users:');
    finalUsers.forEach(user => {
      const tenant = finalTenants.find(t => t.id === user.tenant_id);
      console.log(`  ✅ ${user.email} - Tenant: ${tenant ? tenant.name : 'NONE'} - Role: ${user.role || 'user'}`);
    });
    
    console.log('\n🎉 Tenant issues fixed!');
    console.log('💡 You should now be able to log in.');
    console.log('🔗 Try login at: http://localhost:3000/login');
    
    // Show recommended login credentials
    if (finalTenants.length > 0 && finalUsers.length > 0) {
      console.log('\n🔑 Recommended login credentials:');
      console.log(`   📧 Email: ${finalUsers[0].email}`);
      console.log(`   🏢 Tenant: ${finalTenants[0].name} (${finalTenants[0].slug})`);
      console.log('   🔒 Use the password you set during setup');
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await db.destroy();
  }
}

fixTenantIssues().catch(console.error);
