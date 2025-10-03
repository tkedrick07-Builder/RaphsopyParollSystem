/**
 * Database Creation Script for Rapsody Payroll System
 * This script creates the required PostgreSQL databases
 */

const { Client } = require('pg');
require('dotenv').config();

async function createDatabase() {
  // Connect to postgres default database first
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: 'postgres' // Connect to default postgres database
  });

  try {
    await client.connect();
    console.log('Connected to PostgreSQL server');

    // Create development database
    const devDbName = process.env.DB_NAME || 'rapsody_payroll_dev';
    try {
      await client.query(`CREATE DATABASE "${devDbName}"`);
      console.log(`✅ Database '${devDbName}' created successfully`);
    } catch (error) {
      if (error.code === '42P04') {
        console.log(`ℹ️  Database '${devDbName}' already exists`);
      } else {
        console.error(`❌ Error creating database '${devDbName}':`, error.message);
      }
    }

    // Create test database
    const testDbName = 'rapsody_payroll_test';
    try {
      await client.query(`CREATE DATABASE "${testDbName}"`);
      console.log(`✅ Database '${testDbName}' created successfully`);
    } catch (error) {
      if (error.code === '42P04') {
        console.log(`ℹ️  Database '${testDbName}' already exists`);
      } else {
        console.error(`❌ Error creating database '${testDbName}':`, error.message);
      }
    }

  } catch (error) {
    console.error('❌ Connection failed:', error.message);
    console.log('\n🔧 Please check your database configuration in .env file:');
    console.log('   - DB_HOST=' + (process.env.DB_HOST || 'localhost'));
    console.log('   - DB_PORT=' + (process.env.DB_PORT || 5432));
    console.log('   - DB_USER=' + (process.env.DB_USER || 'postgres'));
    console.log('   - DB_PASSWORD=[hidden]');
    process.exit(1);
  } finally {
    await client.end();
  }
}

createDatabase();