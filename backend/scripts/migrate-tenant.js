#!/usr/bin/env node
/*
 * Migrate a specific tenant database to the latest schema.
 * Usage:
 *   node scripts/migrate-tenant.js --tenant=<tenantId>
 *   TENANT_ID=<tenantId> node scripts/migrate-tenant.js
 */

const { getTenantDb, closeTenantDb } = require('../src/config/database');

function parseArgs() {
  const args = process.argv.slice(2);
  const out = {};
  for (const a of args) {
    const m = a.match(/^--([^=]+)=(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

(async () => {
  try {
    const args = parseArgs();
    const tenantId = args.tenant || process.env.TENANT_ID;
    if (!tenantId) {
      console.error('Error: tenant id required. Pass --tenant=<id> or TENANT_ID env');
      process.exit(1);
    }

    const db = getTenantDb(tenantId);
    console.log(`Applying migrations for tenant: ${tenantId} ...`);
    const [batch, log] = await db.migrate.latest();
    console.log(`Migrated to latest. Batch ${batch}. Applied:`, log);
    await closeTenantDb(tenantId);
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
})();

