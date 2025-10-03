#!/usr/bin/env node
/*
 * Seed a user into a tenant database
 * Usage:
 *   node scripts/seed-tenant-user.js --tenant=<tenantId> --email=<email> --password=<password> --role=admin
 */

require('dotenv').config();
const bcrypt = require('bcryptjs');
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
    const email = args.email || 'admin@example.com';
    const password = args.password || 'Admin@1234';
    const role = args.role || 'admin';
    const firstName = args.firstName || 'Admin';
    const lastName = args.lastName || 'User';

    const tenantDb = getTenantDb(tenantId);

    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS || '10', 10);
    const password_hash = await bcrypt.hash(password, saltRounds);

    // Ensure tenant row exists in the tenant database for FK integrity
    const tenantSlug = (args.tenantSlug || tenantId).toString().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 50);
    const tenantEmail = args.tenantEmail || `${tenantSlug}@example.com`;
    const tenantName = args.tenantName || tenantSlug;

    const existingTenant = await tenantDb('tenants').where({ id: tenantId }).first();
    if (existingTenant) {
      await tenantDb('tenants').where({ id: tenantId }).update({ slug: tenantSlug, name: tenantName, email: tenantEmail, status: 'active', updated_at: new Date() });
    } else {
      await tenantDb('tenants').insert({ id: tenantId, slug: tenantSlug, name: tenantName, email: tenantEmail, status: 'active', created_at: new Date(), updated_at: new Date() });
    }

    // Upsert by email
    const existing = await tenantDb('users').where({ email: email.toLowerCase() }).first();
    if (existing) {
      await tenantDb('users').where({ id: existing.id }).update({
        tenant_id: tenantId,
        role,
        first_name: firstName,
        last_name: lastName,
        is_active: true,
        updated_at: new Date(),
      });
      console.log(`Updated user ${email} in tenant ${tenantId}`);
    } else {
      await tenantDb('users').insert({
        tenant_id: tenantId,
        email: email.toLowerCase(),
        password_hash,
        role,
        first_name: firstName,
        last_name: lastName,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      });
      console.log(`Inserted user ${email} in tenant ${tenantId}`);
    }

    await closeTenantDb(tenantId);
    process.exit(0);
  } catch (err) {
    console.error('Seed tenant user failed:', err.message || err);
    process.exit(1);
  }
})();
