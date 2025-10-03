#!/usr/bin/env node
/*
 * Seed standard export profiles for a tenant.
 * Usage:
 *   node scripts/seed-export-profiles.js --tenant=<tenantId>
 *   TENANT_ID=<tenantId> node scripts/seed-export-profiles.js
 */

const { getTenantDb, closeTenantDb } = require('../src/config/database');

const PROFILES = [
  // Bank: Stanbic
  {
    category: 'bank', format_key: 'stanbic', delimiter: 'tab',
    columns: [
      { header: 'AccountNumber', source: 'bank.account' },
      { header: 'BeneficiaryName', source: 'employee.first_name' },
      { header: 'Amount', source: 'net' },
      { header: 'Reference', source: 'ref' }
    ],
    validation: { accountValidation: '^[0-9]{6,}$' },
  },
  // Bank: Zanaco
  {
    category: 'bank', format_key: 'zanaco', delimiter: 'csv',
    columns: [
      { header: 'ACCOUNT_NO', source: 'bank.account' },
      { header: 'BENEFICIARY', source: 'employee.first_name' },
      { header: 'AMOUNT', source: 'net' },
      { header: 'Reference', source: 'ref' }
    ],
    validation: { accountValidation: '^[0-9]{6,}$' },
  },
  // Bank: Standard Chartered
  {
    category: 'bank', format_key: 'standard', delimiter: 'csv',
    columns: [
      { header: 'ACC_NO', source: 'bank.account' },
      { header: 'NAME', source: 'employee.first_name' },
      { header: 'AMT', source: 'net' },
      { header: 'NARRATION', source: 'ref' }
    ],
    validation: { accountValidation: '^[0-9]{6,}$' },
  },
  // Statutory: ZRA (simplified)
  {
    category: 'statutory', format_key: 'zra', delimiter: 'csv',
    columns: [
      { header: 'TPIN', source: 'employee.id' },
      { header: 'EMPLOYEE', source: 'employee.first_name' },
      { header: 'PAYE', source: 'paye' }
    ]
  },
  // GL: Sage (simplified header mapping driven at export-time)
  {
    category: 'gl', format_key: 'sage', delimiter: 'csv',
    columns: [
      { header: 'Account', source: 'ref' },
      { header: 'Type', source: 'ref' },
      { header: 'Amount', source: 'ref' },
      { header: 'Reference', source: 'ref' }
    ]
  },
];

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
  const args = parseArgs();
  const tenantId = args.tenant || process.env.TENANT_ID;
  if (!tenantId) {
    console.error('Error: tenant id required. Pass --tenant=<id> or TENANT_ID env');
    process.exit(1);
  }
  const db = getTenantDb(tenantId);
  try {
    for (const p of PROFILES) {
      const existing = await db('export_profiles').where({ category: p.category, format_key: p.format_key }).first();
      if (existing) {
        await db('export_profiles').where({ id: existing.id }).update({ ...p, updated_at: new Date() });
        console.log(`Updated profile ${p.category}:${p.format_key}`);
      } else {
        await db('export_profiles').insert({ ...p, created_at: new Date(), updated_at: new Date() });
        console.log(`Created profile ${p.category}:${p.format_key}`);
      }
    }
    await closeTenantDb(tenantId);
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
})();

