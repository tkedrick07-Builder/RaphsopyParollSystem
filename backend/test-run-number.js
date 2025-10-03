#!/usr/bin/env node
const axios = require('axios');

const API_BASE = 'http://localhost:3001/api';
const TEST_CREDENTIALS = {
  email: 'test@example.com',
  password: 'test123',
  tenantId: 'test_tenant'
};

(async () => {
  try {
    console.log('🧪 Testing Run Number Functionality\n');

    // Login
    const loginResponse = await axios.post(`${API_BASE}/auth/login`, TEST_CREDENTIALS);
    const accessToken = loginResponse.data.data.tokens?.accessToken;
    const tenantUUID = loginResponse.data.data.tenant.id;
    
    console.log('✅ Login successful');
    console.log(`🏢 Using tenant UUID: ${tenantUUID}\n`);
    
    const headers = {
      'Authorization': `Bearer ${accessToken}`,
      'X-Tenant-Id': tenantUUID,
      'Content-Type': 'application/json'
    };

    // Test 1: Get run by run number
    console.log('1️⃣ Testing run lookup by run number (PR-2025-001)...');
    try {
      const runResponse = await axios.get(`${API_BASE}/payroll/runs/PR-2025-001`, { headers });
      console.log('✅ Run found by run number!');
      console.log(`   Run Number: ${runResponse.data.data.run_number}`);
      console.log(`   UUID: ${runResponse.data.data.id}`);
      console.log(`   Period: ${runResponse.data.data.period_year}-${String(runResponse.data.data.period_month).padStart(2, '0')}`);
      console.log(`   Status: ${runResponse.data.data.status}`);
      console.log(`   Employee Count: ${runResponse.data.data.employee_count}`);
      
      // Test 2: Export using run number
      console.log('\n2️⃣ Testing export with run number...');
      const exportResponse = await axios.get(
        `${API_BASE}/payroll/runs/PR-2025-001/export/bank.csv`,
        {
          headers,
          params: {
            format: 'generic',
            delimiter: 'csv',
            ref: 'Test Export with Run Number'
          },
          responseType: 'text'
        }
      );
      
      if (exportResponse.status === 200) {
        console.log('✅ Export successful with run number!');
        console.log(`   Export size: ${exportResponse.data.length} bytes`);
        console.log(`   First line: ${exportResponse.data.split('\n')[0]}`);
      }
      
    } catch (error) {
      console.log('⚠️ Run lookup failed:', error.response?.data?.message || error.message);
    }

    // Test 3: Test with UUID too
    console.log('\n3️⃣ Testing run lookup by UUID...');
    try {
      const runsResponse = await axios.get(`${API_BASE}/payroll/runs`, { headers });
      const runs = runsResponse.data.data.results || [];
      if (runs.length > 0) {
        const testRun = runs[0];
        const runByUuidResponse = await axios.get(`${API_BASE}/payroll/runs/${testRun.id}`, { headers });
        console.log('✅ Run found by UUID!');
        console.log(`   Run Number: ${runByUuidResponse.data.data.run_number}`);
        console.log(`   Same as run number lookup: ${runByUuidResponse.data.data.run_number === 'PR-2025-001' ? '✅' : '❌'}`);
      }
    } catch (error) {
      console.log('⚠️ UUID lookup test failed:', error.response?.data?.message || error.message);
    }

    console.log('\n✨ Run number testing completed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error.response?.data?.message || error.message);
  }
})();
