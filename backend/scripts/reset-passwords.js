require('dotenv').config();
const bcrypt = require('bcryptjs');

async function resetPasswords() {
  console.log('🔑 Resetting user passwords...');
  
  const knex = require('knex');
  const knexConfig = require('../knexfile');
  const db = knex(knexConfig.development);
  
  const newPassword = 'password123'; // Simple known password
  
  try {
    // Get all users
    const users = await db('users').select('*');
    console.log(`👥 Found ${users.length} users to reset:`);
    
    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);
    
    // Update all users with the new password
    for (const user of users) {
      await db('users')
        .where('id', user.id)
        .update({
          password_hash: hashedPassword,
          failed_login_attempts: 0,
          locked_until: null,
          updated_at: new Date()
        });
        
      console.log(`✅ Reset password for: ${user.email}`);
    }
    
    console.log(`\\n🎉 All passwords reset successfully!`);
    console.log(`\\n🔑 Login Credentials:`);
    
    users.forEach(user => {
      console.log(`   📧 Email: ${user.email}`);
      console.log(`   🔒 Password: ${newPassword}`);
      console.log('');
    });
    
    console.log('\\n🎯 Next Steps:');
    console.log('1. Go to: http://localhost:3000/login');
    console.log('2. Use any of the email addresses above');
    console.log(`3. Use password: ${newPassword}`);
    console.log('4. The system should automatically handle tenant routing');
    
    console.log('\\n💡 Recommended account to try first:');
    const preferredUser = users.find(u => u.email.includes('admin@acme')) || users[0];
    if (preferredUser) {
      console.log(`   📧 ${preferredUser.email}`);
      console.log(`   🔒 ${newPassword}`);
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await db.destroy();
  }
}

resetPasswords().catch(console.error);
