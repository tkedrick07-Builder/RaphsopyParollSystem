require('dotenv').config();

async function updateBasicPay() {
  console.log('💰 Updating employee basic pay...');
  
  const knex = require('knex');
  const knexConfig = require('../knexfile');
  const db = knex(knexConfig.development);
  
  try {
    const employees = await db('employees').select('*');
    console.log(`🔧 Updating ${employees.length} employees with basic pay...`);
    
    for (let i = 0; i < employees.length; i++) {
      const employee = employees[i];
      const basicPay = 15000.00 + (i * 5000); // Vary basic pay: 15000, 20000, 25000, etc.
      
      await db('employees').where('id', employee.id).update({ basic_pay: basicPay });
      console.log(`  ✅ ${employee.first_name} ${employee.last_name}: ZMW ${basicPay.toLocaleString()}`);
    }
    
    // Check templates
    const templates = await db('adjustment_templates').select('*');
    console.log(`\n📝 Found ${templates.length} templates:`);
    templates.forEach(tmpl => {
      console.log(`  - ${tmpl.name} (${tmpl.code}): ${tmpl.default_value}% - ${tmpl.frequency}`);
    });
    
    console.log('\n🎉 Ready to test!');
    console.log('🔗 Go to: http://localhost:3000/employee-overrides');
    console.log('📋 You should now see:');
    console.log('   ✅ Employees with basic pay amounts');
    console.log('   ✅ Risk Allowance template available');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await db.destroy();
  }
}

updateBasicPay().catch(console.error);
