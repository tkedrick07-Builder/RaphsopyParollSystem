/**
 * Create Test User Script for Rapsody Payroll System
 * Creates a tenant and admin user for testing/demo purposes
 */

const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const knex = require('knex')({
  client: 'postgresql',
  connection: {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_NAME || 'rapsody_payroll_dev',
  }
});

async function createTestUser() {
  try {
    console.log('🔧 Creating test tenant and admin user...\n');

    // User credentials
    const email = 'testadmin@acme.example';
    const password = 'acme1234';
    const tenantSlug = 'tenant-acme';

    // Check if tenant already exists by slug
    const existingTenant = await knex('tenants').where('slug', tenantSlug).first();
    
    let tenant;
    if (existingTenant) {
      console.log(`ℹ️  Tenant '${tenantSlug}' already exists`);
      tenant = existingTenant;
    } else {
      // Create tenant
      const [newTenant] = await knex('tenants').insert({
        name: 'ACME Corporation',
        slug: tenantSlug,
        email: email,
        phone: '+260-97-123-4567',
        address: '123 Business Street, Lusaka, Zambia',
        city: 'Lusaka',
        country: 'Zambia',
        license_limit: 100,
        status: 'active',
        settings: {
          timezone: 'Africa/Lusaka',
          currency: 'ZMW',
          date_format: 'DD/MM/YYYY',
          payroll_frequency: 'monthly'
        },
        created_at: new Date(),
        updated_at: new Date()
      }).returning('*');
      
      tenant = newTenant;
      console.log(`✅ Tenant '${tenantSlug}' created successfully`);
    }

    // Check if user already exists
    const existingUser = await knex('users').where({ email, tenant_id: existingTenant ? existingTenant.id : tenant?.id }).first();
    
    if (existingUser) {
      console.log(`ℹ️  User '${email}' already exists`);
      
      // Update password_hash if needed (schema uses password_hash)
      const hashedPassword = await bcrypt.hash(password, 12);
      await knex('users')
        .where({ email, tenant_id: existingUser.tenant_id })
        .update({
          password_hash: hashedPassword,
          updated_at: new Date()
        });
      console.log(`✅ Password updated for user '${email}'`);
    } else {
      // Create admin user
      const hashedPassword = await bcrypt.hash(password, 12);
      
      const user = {
        id: uuidv4(),
        tenant_id: (existingTenant ? existingTenant.id : tenant.id),
        email: email,
        password_hash: hashedPassword,
        first_name: 'Test',
        last_name: 'Administrator',
        role: 'admin',
        is_active: true,
        two_factor_enabled: false,
        created_at: new Date(),
        updated_at: new Date()
      };

      await knex('users').insert(user);
      console.log(`✅ Admin user '${email}' created successfully`);
    }

    // Create tenant database if it doesn't exist
    try {
      const tenantDbName = `tenant_acme`; // Use a readable name for the tenant database
      
      // Connect to postgres default database to create tenant database
      const adminKnex = require('knex')({
        client: 'postgresql',
        connection: {
          host: process.env.DB_HOST || 'localhost',
          port: process.env.DB_PORT || 5432,
          user: process.env.DB_USER || 'postgres',
          password: process.env.DB_PASSWORD || 'password',
          database: 'postgres'
        }
      });

      try {
        await adminKnex.raw(`CREATE DATABASE "${tenantDbName}"`);
        console.log(`✅ Tenant database '${tenantDbName}' created successfully`);
      } catch (dbError) {
        if (dbError.code === '42P04') {
          console.log(`ℹ️  Tenant database '${tenantDbName}' already exists`);
        } else {
          console.error('⚠️  Error creating tenant database:', dbError.message);
        }
      }

      await adminKnex.destroy();
    } catch (error) {
      console.error('⚠️  Error with tenant database setup:', error.message);
    }

    console.log('\n🎉 Test user setup completed successfully!');
    console.log('\n📋 LOGIN CREDENTIALS:');
    console.log('========================');
    console.log(`Email:     ${email}`);
    console.log(`Password:  ${password}`);
    console.log(`Tenant ID: ${tenantSlug}`);
    console.log('========================');
    console.log('\n💡 NOTE: Use the Tenant ID exactly as shown above to log in.');
    console.log('\n🚀 You can now log in to the system with these credentials.');

  } catch (error) {
    console.error('❌ Error creating test user:', error.message);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  } finally {
    await knex.destroy();
  }
}

// Run the script
createTestUser();