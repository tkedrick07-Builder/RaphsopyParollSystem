#!/usr/bin/env node
/**
 * Test script to verify export functionality
 * This simulates the API calls that the frontend would make
 */

const axios = require('axios');

const API_BASE = 'http://localhost:3001/api';

// Test user credentials (you may need to adjust these)
const TEST_CREDENTIALS = {
  email: 'test@example.com',
  password: 'test123'
};

// Test tenant ID (alphanumeric format as required by auth validation)
const TEST_TENANT_ID = 'test_tenant';

async function testExportsFunctionality() {
  try {
    console.log('🧪 Testing Export Templates Functionality\n');

    // Step 1: Login to get auth token
    console.log('1️⃣ Testing login...');
    const loginData = {
      ...TEST_CREDENTIALS,
      tenantId: TEST_TENANT_ID  // This should be the tenant slug, not UUID
    };
    const loginResponse = await axios.post(`${API_BASE}/auth/login`, loginData);
    
    if (loginResponse.data.status === 'success') {
      const accessToken = loginResponse.data.data.tokens?.accessToken;
      const tenantUUID = loginResponse.data.data.tenant.id;
      console.log('✅ Login successful');
      console.log(`🏢 Tenant: ${loginResponse.data.data.tenant.name} (${loginResponse.data.data.tenant.slug})`);
      
      // Set up headers for authenticated requests (use tenant UUID for API calls)
      const headers = {
        'Authorization': `Bearer ${accessToken}`,
        'X-Tenant-Id': tenantUUID,
        'Content-Type': 'application/json'
      };

      // Step 2: Test export profiles endpoint
      console.log('\n2️⃣ Testing export profiles endpoint...');
      try {
        const profilesResponse = await axios.get(`${API_BASE}/payroll/export-profiles`, { headers });
        console.log('✅ Export profiles endpoint accessible');
        console.log(`📊 Found ${profilesResponse.data.results?.length || 0} export profiles`);
      } catch (error) {
        console.log('⚠️ Export profiles endpoint:', error.response?.data?.message || error.message);
      }

      // Step 3: Test payroll runs endpoint
      console.log('\n3️⃣ Testing payroll runs endpoint...');
      try {
        const runsResponse = await axios.get(`${API_BASE}/payroll/runs?page=1&pageSize=5`, { headers });
        console.log('✅ Payroll runs endpoint accessible');
        const runs = runsResponse.data.results || [];
        console.log(`📊 Found ${runs.length} payroll runs`);
        
        if (runs.length > 0) {
          const testRun = runs[0];
          console.log(`🎯 Using test run: ${testRun.id} (${testRun.period_year}-${String(testRun.period_month).padStart(2, '0')})`);
          
          // Step 4: Test export functionality
          console.log('\n4️⃣ Testing export functionality...');
          const exportFormats = ['bank', 'statutory', 'gl'];
          
          for (const format of exportFormats) {
            try {
              console.log(`   Testing ${format} export...`);
              const exportResponse = await axios.get(
                `${API_BASE}/payroll/runs/${testRun.id}/export/${format}.csv`,
                {
                  headers,
                  params: {
                    format: 'generic',
                    delimiter: 'csv',
                    ref: 'Test Export'
                  },
                  responseType: 'text',
                  timeout: 10000
                }
              );
              
              if (exportResponse.status === 200) {
                console.log(`   ✅ ${format} export successful (${exportResponse.data.length} bytes)`);
              }
            } catch (error) {
              console.log(`   ⚠️ ${format} export:`, error.response?.data?.message || error.message);
            }
          }
        } else {
          console.log('⚠️ No payroll runs found for testing exports');
        }
      } catch (error) {
        console.log('⚠️ Payroll runs endpoint:', error.response?.data?.message || error.message);
      }

      console.log('\n✨ Export functionality test completed!');
      
    } else {
      console.log('❌ Login failed:', loginResponse.data.message);
    }

  } catch (error) {
    console.log('❌ Test failed:', error.response?.data?.message || error.message);
  }
}

// Run the test
testExportsFunctionality();
