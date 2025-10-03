require('dotenv').config();

async function createRiskAllowanceTemplate() {
  console.log('🎯 Creating Risk Allowance template...');
  
  const knex = require('knex');
  const knexConfig = require('../knexfile');
  const db = knex(knexConfig.development);
  
  try {
    // Create the Risk Allowance template
    const riskAllowanceTemplate = {
      id: require('crypto').randomUUID(),
      name: 'Risk Allowance',
      code: 'RISK_ALLOWANCE',
      description: 'Risk allowance for employees in high-risk roles',
      type: 'allowance',
      calculation_method: 'percentage',
      default_value: 10.0, // 10%
      frequency: 'recurring',
      is_taxable: true,
      is_active: true,
      category: 'Pay Additions',
      sort_order: 10,
      created_at: new Date(),
      updated_at: new Date()
    };
    
    const [created] = await db('adjustment_templates').insert(riskAllowanceTemplate).returning('*');
    console.log('✅ Risk Allowance template created:', created);
    
    // Also update employees with basic pay and employee numbers
    const employees = await db('employees').select('*');
    console.log(`🔧 Updating ${employees.length} employees with basic pay and employee numbers...`);
    
    for (let i = 0; i < employees.length; i++) {
      const employee = employees[i];
      const basicPay = 15000.00 + (i * 5000); // Vary basic pay: 15000, 20000, 25000, etc.
      
      await db('employees').where('id', employee.id).update({ basic_pay: basicPay });
      console.log(`  Updated ${employee.first_name} ${employee.last_name}: Basic Pay ZMW ${basicPay}`);
    }
    
    console.log('\n🎉 Setup Complete!');
    console.log('📋 Created:');
    console.log('  ✅ Risk Allowance template (10% of basic pay)');
    console.log('  ✅ Updated employee basic pay amounts');
    console.log('\n💡 Now try the Employee Overrides page again!');
    console.log('   🔗 http://localhost:3000/employee-overrides');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await db.destroy();
  }
}

createRiskAllowanceTemplate().catch(console.error);
