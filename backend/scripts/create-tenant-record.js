#!/usr/bin/env node
/*
 * Insert or upsert a tenant record into the main database (tenants table).
 * Usage:
 *   node scripts/create-tenant-record.js --id=<uuid> --slug=<slug> --name="Company Name" --status=active
 */

require('dotenv').config();
const crypto = require('crypto');
const { db } = require('../src/config/database');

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
    const id = args.id || crypto.randomUUID();
    const slug = args.slug || (args.name ? args.name.toLowerCase().replace(/\s+/g,'-') : `tenant-${id.slice(0,8)}`);
    const name = args.name || slug;
    const status = args.status || 'active';
    const email = args.email || `${slug}@example.com`;
    const phone = args.phone || null;

    // Upsert-like behavior
    const existing = await db('tenants').where({ id }).first();
    if (existing) {
      await db('tenants').where({ id }).update({ slug, name, status, email, phone, updated_at: new Date() });
      console.log(`Updated tenant ${id} (${slug})`);
    } else {
      await db('tenants').insert({ id, slug, name, status, email, phone, created_at: new Date(), updated_at: new Date() });
      console.log(`Inserted tenant ${id} (${slug})`);
    }

    console.log(JSON.stringify({ id, slug, name, status }));
    process.exit(0);
  } catch (err) {
    console.error('Create tenant record failed:', err.message || err);
    process.exit(1);
  }
})();
