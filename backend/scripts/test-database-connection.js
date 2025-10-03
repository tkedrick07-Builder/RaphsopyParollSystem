#!/usr/bin/env node

/**
 * Database Connection Diagnostic Script
 * Diagnoses database connectivity issues for Rapsody Payroll System
 * 
 * Usage: node scripts/test-database-connection.js
 */

require('dotenv').config();

const knex = require('knex');
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  reset: '\x1b[0m'
};

function log(color, message) {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

async function testDatabaseConnection() {
  log('cyan', '\n🔍 RAPSODY PAYROLL SYSTEM - DATABASE CONNECTION DIAGNOSTIC');
  log('cyan', '=' .repeat(60));

  // 1. Check Environment Variables
  log('blue', '\n📋 STEP 1: Environment Variables');
  const requiredVars = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'];
  const envVars = {};
  
  requiredVars.forEach(varName => {
    envVars[varName] = process.env[varName];
    if (envVars[varName]) {
      log('green', `  ✅ ${varName}: ${varName === 'DB_PASSWORD' ? '*'.repeat(envVars[varName].length) : envVars[varName]}`);
    } else {
      log('red', `  ❌ ${varName}: NOT SET (will use default)`);
    }
  });

  // 2. Database Configuration
  log('blue', '\n⚙️  STEP 2: Database Configuration');
  const environment = process.env.NODE_ENV || 'development';
  
  const dbConfig = {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT) || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      database: process.env.DB_NAME || `rapsody_payroll_${environment}`,
    },
    pool: {
      min: 1,
      max: 2
    }
  };

  log('green', `  Environment: ${environment}`);
  log('green', `  Host: ${dbConfig.connection.host}`);
  log('green', `  Port: ${dbConfig.connection.port}`);
  log('green', `  User: ${dbConfig.connection.user}`);
  log('green', `  Database: ${dbConfig.connection.database}`);

  // 3. Test Basic Connection
  log('blue', '\n🔌 STEP 3: Testing Basic Connection');
  let db;
  
  try {
    db = knex(dbConfig);
    log('green', '  ✅ Knex instance created successfully');
  } catch (error) {
    log('red', `  ❌ Failed to create Knex instance: ${error.message}`);
    return;
  }

  try {
    await db.raw('SELECT 1 as test');
    log('green', '  ✅ Database connection successful');
  } catch (error) {
    log('red', `  ❌ Database connection failed: ${error.message}`);
    
    // Provide specific error guidance
    if (error.code === 'ECONNREFUSED') {
      log('yellow', '\n💡 TROUBLESHOOTING TIPS:');
      log('yellow', '  - Check if PostgreSQL is running');
      log('yellow', '  - Verify the host and port are correct');
      log('yellow', '  - For Windows: Check if PostgreSQL service is started');
      log('yellow', '  - For macOS: Try `brew services start postgresql`');
      log('yellow', '  - For Linux: Try `sudo systemctl start postgresql`');
    } else if (error.code === 'ENOTFOUND') {
      log('yellow', '\n💡 TROUBLESHOOTING TIPS:');
      log('yellow', '  - Check if the database host is correct');
      log('yellow', '  - Verify network connectivity');
    } else if (error.message.includes('authentication failed')) {
      log('yellow', '\n💡 TROUBLESHOOTING TIPS:');
      log('yellow', '  - Check your username and password');
      log('yellow', '  - Verify user has access to the database');
      log('yellow', '  - Check pg_hba.conf for authentication settings');
    } else if (error.message.includes('does not exist')) {
      log('yellow', '\n💡 DATABASE CREATION NEEDED:');
      log('yellow', `  The database '${dbConfig.connection.database}' does not exist.`);
      log('yellow', '  You can create it using:');
      log('white', `  createdb -h ${dbConfig.connection.host} -p ${dbConfig.connection.port} -U ${dbConfig.connection.user} ${dbConfig.connection.database}`);
    }
    
    await db.destroy();
    return;
  }

  // 4. Test Database Information
  log('blue', '\n📊 STEP 4: Database Information');
  try {
    const versionResult = await db.raw('SELECT version()');
    const version = versionResult.rows[0].version.split(' ').slice(0, 2).join(' ');
    log('green', `  PostgreSQL Version: ${version}`);
  } catch (error) {
    log('red', `  ❌ Could not get PostgreSQL version: ${error.message}`);
  }

  try {
    const dbResult = await db.raw('SELECT current_database(), current_user');
    const { current_database, current_user } = dbResult.rows[0];
    log('green', `  Current Database: ${current_database}`);
    log('green', `  Current User: ${current_user}`);
  } catch (error) {
    log('red', `  ❌ Could not get database info: ${error.message}`);
  }

  // 5. Test Connection Pool
  log('blue', '\n🏊 STEP 5: Connection Pool Status');
  try {
    const pool = db.client.pool;
    log('green', `  Pool Min: ${pool.min}`);
    log('green', `  Pool Max: ${pool.max}`);
    log('green', `  Pool Size: ${pool.size}`);
    log('green', `  Pool Available: ${pool.available}`);
    log('green', `  Pool Pending: ${pool.pending}`);
  } catch (error) {
    log('yellow', `  ⚠️  Could not get pool status: ${error.message}`);
  }

  // 6. Test Schema Queries
  log('blue', '\n📋 STEP 6: Schema Information');
  try {
    const tablesResult = await db.raw(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    
    if (tablesResult.rows.length === 0) {
      log('yellow', '  ⚠️  No tables found in public schema (this is expected for a new database)');
    } else {
      log('green', `  ✅ Found ${tablesResult.rows.length} table(s):`);
      tablesResult.rows.forEach(row => {
        log('green', `    - ${row.table_name}`);
      });
    }
  } catch (error) {
    log('red', `  ❌ Could not query schema: ${error.message}`);
  }

  // 7. Test Permissions
  log('blue', '\n🔐 STEP 7: Testing Permissions');
  try {
    // Test SELECT permission
    await db.raw('SELECT 1');
    log('green', '  ✅ SELECT permission: OK');

    // Test CREATE TABLE permission (in a transaction that rolls back)
    await db.transaction(async (trx) => {
      await trx.raw('CREATE TEMPORARY TABLE test_permissions (id SERIAL PRIMARY KEY)');
      await trx.raw('INSERT INTO test_permissions VALUES (DEFAULT)');
      await trx.raw('SELECT * FROM test_permissions');
      await trx.raw('DROP TABLE test_permissions');
    });
    log('green', '  ✅ CREATE/INSERT/DROP permissions: OK');

  } catch (error) {
    log('red', `  ❌ Permission test failed: ${error.message}`);
  }

  // 8. Connection Cleanup
  log('blue', '\n🧹 STEP 8: Cleanup');
  try {
    await db.destroy();
    log('green', '  ✅ Database connection closed successfully');
  } catch (error) {
    log('yellow', `  ⚠️  Warning during cleanup: ${error.message}`);
  }

  // 9. Summary
  log('cyan', '\n📋 SUMMARY');
  log('green', '✅ Database connection test completed successfully!');
  log('green', '✅ Your database is ready for the Rapsody Payroll System');
  
  log('blue', '\n📚 NEXT STEPS:');
  log('white', '1. Run database migrations: npm run migrate:up');
  log('white', '2. Seed initial data: npm run seed');
  log('white', '3. Start the application: npm run dev');

  log('cyan', '\n' + '='.repeat(60));
}

async function main() {
  try {
    await testDatabaseConnection();
  } catch (error) {
    log('red', '\n💥 UNEXPECTED ERROR:');
    log('red', error.message);
    log('red', '\nStack trace:');
    log('red', error.stack);
    process.exit(1);
  }
}

// Check if PostgreSQL is likely installed
async function checkPostgreSQL() {
  const { exec } = require('child_process');
  
  return new Promise((resolve) => {
    exec('psql --version', (error, stdout) => {
      if (error) {
        log('yellow', '\n⚠️  PostgreSQL CLI not found in PATH');
        log('yellow', '   Make sure PostgreSQL is installed and accessible');
      } else {
        log('green', `\n✅ PostgreSQL CLI found: ${stdout.trim()}`);
      }
      resolve();
    });
  });
}

// Run the diagnostic
(async () => {
  await checkPostgreSQL();
  await main();
})();
