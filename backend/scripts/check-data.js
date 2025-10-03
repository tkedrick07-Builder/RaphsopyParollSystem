require('dotenv').config();

async function checkData() {
  console.log('🔍 Checking database for employees and templates...');
  
  const knex = require('knex');
  const knexConfig = require('../knexfile');
  
  const db = knex(knexConfig.development);
  
  try {
    // Check if we have any tenants
    const tenants = await db('tenants').select('*');
    console.log(`📊 Found ${tenants.length} tenants`);
    
    if (tenants.length === 0) {
      console.log('❌ No tenants found. You need to set up tenants and seed data first.');
      return;
    }
    
    const tenant = tenants[0]; // Use first tenant
    console.log('📋 Full tenant data:', tenant);
    
    // Check what tables exist in public schema
    console.log('\n📋 Checking available tables...');
    const tables = await db.raw(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name;
    `);
    console.log('Available tables:', tables.rows.map(r => r.table_name));
    
    // Check employees in public schema
    try {
      const employees = await db('employees').select('*');
      console.log(`👥 Found ${employees.length} employees`);
      
      if (employees.length > 0) {
        console.log('📋 Sample employees:');
        employees.slice(0, 3).forEach(emp => {
          console.log(`  - ${emp.first_name} ${emp.last_name} (${emp.employee_number}) - Basic Pay: ${emp.basic_pay || 'Not set'}`);
        });
      }
    } catch (e) {
      console.log('❌ No employees table or no access');
    }
    
    // Check templates in public schema
    try {
      const templates = await db('adjustment_templates').select('*');
      console.log(`📝 Found ${templates.length} adjustment templates`);
      
      if (templates.length > 0) {
        console.log('📋 Sample templates:');
        templates.forEach(tmpl => {
          console.log(`  - ${tmpl.name} (${tmpl.code}): ${tmpl.default_value}${tmpl.calculation_method === 'percentage' ? '%' : ' ZMW'} - ${tmpl.frequency}`);
        });
      }
    } catch (e) {
      console.log('❌ No adjustment_templates table or no access');
    }
    
    // Check users for authentication
    const users = await db('users').select('*');
    console.log(`👤 Found ${users.length} users`);
    
  } catch (error) {
    console.error('❌ Database error:', error.message);
  } finally {
    await db.destroy();
  }
}

checkData().catch(console.error);
