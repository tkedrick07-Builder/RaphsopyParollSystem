#!/usr/bin/env node
/*
 * Create a tenant database and ensure required extensions exist.
 * Usage:
 *   node scripts/create-tenant-db.js --tenant=<tenantId>
 */

require('dotenv').config();
const { Client } = require('pg');

function parseArgs() {
  const args = process.argv.slice(2);
  const out = {};
  for (const a of args) {
    const m = a.match(/^--([^=]+)=(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

async function ensureDbExists({ host, port, user, password, dbName }) {
  // Connect to the default 'postgres' database to run CREATE DATABASE
  const admin = new Client({ host, port, user, password, database: 'postgres' });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${dbName}"`);
    console.log(`Created database ${dbName}`);
  } catch (err) {
    // 42P04 = duplicate_database
    if (err && err.code === '42P04') {
      console.log(`Database ${dbName} already exists`);
    } else {
      throw err;
    }
  } finally {
    await admin.end();
  }
}

async function ensureExtensions({ host, port, user, password, dbName }) {
  const db = new Client({ host, port, user, password, database: dbName });
  await db.connect();
  try {
    await db.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');
    console.log(`Ensured extension pgcrypto on ${dbName}`);
  } finally {
    await db.end();
  }
}

(async () => {
  try {
    const args = parseArgs();
    const tenantId = args.tenant || process.env.TENANT_ID;
    if (!tenantId) {
      console.error('Error: tenant id required. Pass --tenant=<id> or TENANT_ID env');
      process.exit(1);
    }

    const host = process.env.DB_HOST || 'localhost';
    const port = Number(process.env.DB_PORT || 5432);
    const user = process.env.DB_USER || 'postgres';
    const password = String(process.env.DB_PASSWORD ?? 'password');

    const base = process.env.DB_NAME || 'rapsody_payroll';
    const dbName = `${base}_${tenantId}`;

    await ensureDbExists({ host, port, user, password, dbName });
    await ensureExtensions({ host, port, user, password, dbName });

    console.log(`Tenant database ready: ${dbName}`);
    process.exit(0);
  } catch (err) {
    console.error('Create tenant DB failed:', err.message || err);
    process.exit(1);
  }
})();
