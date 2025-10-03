require('dotenv').config();

async function unlockAccount() {
  console.log('🔓 Unlocking user account...');
  
  const knex = require('knex');
  const knexConfig = require('../knexfile');
  const db = knex(knexConfig.development);
  
  try {
    // Check current users and their status
    const users = await db('users').select('*');
    console.log(`👥 Found ${users.length} users:`);
    
    users.forEach(user => {
      console.log(`  - ${user.email} (${user.first_name} ${user.last_name})`);
      console.log(`    Status: ${user.status || 'active'}`);
      console.log(`    Failed Attempts: ${user.failed_login_attempts || 0}`);
      console.log(`    Locked Until: ${user.locked_until || 'Not locked'}`);
      console.log(`    Last Login: ${user.last_login_at || 'Never'}`);
      console.log('');
    });
    
    // Unlock all accounts and reset failed attempts
    console.log('🔧 Unlocking all accounts...');
    
    const updateResult = await db('users')
      .update({
        failed_login_attempts: 0,
        locked_until: null,
        updated_at: new Date()
      });
      
    console.log(`✅ Updated ${updateResult} user accounts`);
    
    // Show updated status
    console.log('\n📋 Updated user status:');
    const updatedUsers = await db('users').select('email', 'first_name', 'last_name', 'failed_login_attempts', 'locked_until');
    
    updatedUsers.forEach(user => {
      console.log(`  ✅ ${user.email} - Failed Attempts: ${user.failed_login_attempts}, Locked Until: ${user.locked_until || 'Not locked'}`);
    });
    
    console.log('\n🎉 All accounts unlocked!');
    console.log('💡 You can now try logging in again.');
    console.log('🔗 Login at: http://localhost:3000/login');
    
    // Show login credentials for reference
    console.log('\n📋 Available login credentials:');
    updatedUsers.forEach(user => {
      console.log(`  📧 ${user.email}`);
      console.log(`     Name: ${user.first_name} ${user.last_name}`);
    });
    
    console.log('\n🔒 If you forgot the password, you may need to reset it.');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await db.destroy();
  }
}

unlockAccount().catch(console.error);
