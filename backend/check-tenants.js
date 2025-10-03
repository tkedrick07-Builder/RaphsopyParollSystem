#!/usr/bin/env node
require('dotenv').config();
const { db } = require('./src/config/database');

(async () => {
  try {
    const tenants = await db('tenants').select('id', 'slug', 'name', 'status');
    console.log('🏢 Tenants in database:');
    tenants.forEach(tenant => {
      console.log(`  - ${tenant.name} (slug: "${tenant.slug}", id: "${tenant.id}", status: "${tenant.status}")`);
    });
  } catch (error) {
    console.error('Error:', error.message);
  }
  process.exit(0);
})();
