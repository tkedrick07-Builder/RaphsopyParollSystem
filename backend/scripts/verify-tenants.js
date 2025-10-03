require('dotenv').config();

async function verifyTenants() {
  console.log('🔍 Verifying tenant setup...');
  
  const knex = require('knex');
  const knexConfig = require('../knexfile');
  const db = knex(knexConfig.development);
  
  try {
    // Check tenants
    const tenants = await db('tenants').select('*').where('status', 'active');
    console.log(`🏢 Found ${tenants.length} active tenants:`);
    
    tenants.forEach(tenant => {
      console.log(`  ✅ ${tenant.name} (${tenant.slug})`);
      console.log(`     ID: ${tenant.id}`);
      console.log(`     Email: ${tenant.email}`);
      console.log('');
    });
    
    // Check users with tenant associations
    const users = await db('users').select('*');
    console.log(`👥 Found ${users.length} users:`);
    
    for (const user of users) {
      const tenant = tenants.find(t => t.id === user.tenant_id);
      console.log(`  ✅ ${user.email}`);
      console.log(`     Tenant: ${tenant ? tenant.name + ' (' + tenant.slug + ')' : 'NOT FOUND'}`);
      console.log(`     Tenant ID: ${user.tenant_id}`);
      console.log(`     Role: ${user.role}`);
      console.log('');
    }
    
    // Test login flow for each user
    console.log('🔧 Testing login setup...');
    
    for (const user of users) {
      const tenant = tenants.find(t => t.id === user.tenant_id);
      if (tenant) {
        console.log(`✅ User ${user.email} can log in to tenant ${tenant.name}`);
        console.log(`   Tenant slug for headers: ${tenant.slug}`);
      } else {
        console.log(`❌ User ${user.email} has invalid tenant association`);
      }
    }
    
    console.log('\\n🎯 Login Instructions:');
    console.log('1. Go to: http://localhost:3000/login');
    console.log('\\n2. Use these credentials:');
    
    users.forEach(user => {
      const tenant = tenants.find(t => t.id === user.tenant_id);
      if (tenant) {
        console.log(`   📧 Email: ${user.email}`);
        console.log(`   🏢 Tenant: ${tenant.name} (${tenant.slug})`);
        console.log(`   🔑 Password: [Your setup password]`);
        console.log('');
      }
    });
    
    console.log('\\n💡 If still getting tenant errors:');
    console.log('- Clear browser cookies/cache');
    console.log('- Try incognito/private browsing mode'); 
    console.log('- Check browser console for detailed error messages');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await db.destroy();
  }
}

verifyTenants().catch(console.error);
