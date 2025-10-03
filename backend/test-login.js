#!/usr/bin/env node
const axios = require('axios');

const API_BASE = 'http://localhost:3001/api';

const testCredentials = [
  // Acme tenant options
  { email: 'admin@acme.example', password: 'admin123', tenantId: 'tenant_acme' },
  { email: 'admin@acme.example', password: 'password', tenantId: 'tenant_acme' },
  { email: 'admin@acme.example', password: 'admin', tenantId: 'tenant_acme' },
  { email: 'admin@acme.example', password: 'Admin@123', tenantId: 'tenant_acme' },
  { email: 'test@example.com', password: 'test123', tenantId: 'tenant_acme' },
  { email: 'test@example.com', password: 'Admin@1234', tenantId: 'tenant_acme' },
  
  // Test tenant
  { email: 'test@example.com', password: 'test123', tenantId: 'test_tenant' }
];

(async () => {
  console.log('🔐 Testing login credentials...\n');
  
  for (const cred of testCredentials) {
    try {
      console.log(`Trying: ${cred.email} with tenant ${cred.tenantId}...`);
      const response = await axios.post(`${API_BASE}/auth/login`, cred);
      
      if (response.data.status === 'success') {
        console.log('✅ SUCCESS! Working credentials:');
        console.log(`   Email: ${cred.email}`);
        console.log(`   Password: ${cred.password}`);
        console.log(`   Tenant ID: ${cred.tenantId}`);
        console.log(`   Tenant Name: ${response.data.data.tenant.name}`);
        console.log(`   User Role: ${response.data.data.user.role}`);
        console.log('');
        break;
      }
    } catch (error) {
      console.log(`❌ Failed: ${error.response?.data?.message || error.message}`);
    }
  }
  
  console.log('🏁 Login test completed');
})();
