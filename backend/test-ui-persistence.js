#!/usr/bin/env node
/**
 * Test script to monitor database changes when testing UI functionality
 * This script helps verify that data entered in the UI is persisted to the database
 */

require('dotenv').config();
const axios = require('axios');
const knex = require('knex');

// Database configuration
const dbConfig = {
  client: 'postgresql',
  connection: {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  }
};

const db = knex(dbConfig);

// API Configuration
const API_BASE = 'http://localhost:3001/api';
let authToken = null;
let tenantId = 'tenant_acme';

// Login and get auth token
async function authenticate() {
  try {
    console.log('🔐 Authenticating...');
    const response = await axios.post(`${API_BASE}/auth/login`, {
      email: 'admin@acme.example',
      password: 'password123',
      tenantId: tenantId
    });
    
    if (response.data.status === 'success' && response.data.data.tokens) {
      authToken = response.data.data.tokens.accessToken;
      console.log('✅ Authentication successful!');
      return true;
    } else {
      console.log('❌ No token in response:', JSON.stringify(response.data, null, 2));
      return false;
    }
  } catch (error) {
    console.log('❌ Authentication failed:', error.response?.data?.message || error.message);
    return false;
  }
}

// Get current adjustment templates count and latest entries
async function getAdjustmentTemplatesSnapshot() {
  try {
    const templates = await db('adjustment_templates')
      .select('*')
      .orderBy('created_at', 'desc');
    
    return {
      count: templates.length,
      latest: templates.slice(0, 3), // Get last 3 entries
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    console.error('Error getting snapshot:', error.message);
    return null;
  }
}

// Test API endpoint directly
async function testAPIEndpoint() {
  if (!authToken) {
    console.log('⚠️ Not authenticated, skipping API test');
    return;
  }

  try {
    console.log('\n🧪 Testing API endpoint...');
    
    // Test GET endpoint
    const getResponse = await axios.get(`${API_BASE}/payroll/adjustment-templates`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'X-Tenant-ID': tenantId
      }
    });
    
    console.log('✅ GET /api/payroll/adjustment-templates successful');
    console.log(`   Found ${getResponse.data.data.length} templates`);
    
    // Test POST endpoint with sample data
    const testTemplate = {
      name: `Test Template ${Date.now()}`,
      code: `TEST_${Date.now()}`,
      description: 'Created via API test',
      type: 'allowance',
      calculation_method: 'fixed',
      default_value: 100.00,
      frequency: 'recurring',
      is_taxable: true,
      is_active: true,
      category: 'Test Category'
    };
    
    const postResponse = await axios.post(`${API_BASE}/payroll/adjustment-templates`, testTemplate, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'X-Tenant-ID': tenantId,
        'Content-Type': 'application/json'
      }
    });
    
    console.log('✅ POST /api/payroll/adjustment-templates successful');
    console.log(`   Created template ID: ${postResponse.data.data.id}`);
    
    return postResponse.data.data.id;
    
  } catch (error) {
    console.log('❌ API test failed:', error.response?.data?.message || error.message);
    if (error.response?.data) {
      console.log('   Full error:', JSON.stringify(error.response.data, null, 2));
    }
    return null;
  }
}

// Compare snapshots
function compareSnapshots(before, after) {
  if (!before || !after) return;
  
  console.log('\n📊 DATABASE COMPARISON:');
  console.log('=======================');
  console.log(`Before: ${before.count} templates`);
  console.log(`After:  ${after.count} templates`);
  
  const newTemplates = after.count - before.count;
  if (newTemplates > 0) {
    console.log(`✅ ${newTemplates} new template(s) detected!`);
    
    // Show new entries
    const newEntries = after.latest.filter(t => 
      new Date(t.created_at) > new Date(before.timestamp)
    );
    
    newEntries.forEach((template, i) => {
      console.log(`\n🆕 New Template ${i + 1}:`);
      console.log(`   ID: ${template.id}`);
      console.log(`   Name: ${template.name}`);
      console.log(`   Code: ${template.code}`);
      console.log(`   Type: ${template.type}`);
      console.log(`   Default Value: ${template.default_value}`);
      console.log(`   Category: ${template.category}`);
      console.log(`   Created: ${new Date(template.created_at).toLocaleString()}`);
    });
  } else if (newTemplates === 0) {
    console.log('⚠️ No new templates detected');
  } else {
    console.log(`⚠️ ${Math.abs(newTemplates)} template(s) were removed`);
  }
}

// Main test function
async function runTest() {
  console.log('🧪 ADJUSTMENT TEMPLATE UI PERSISTENCE TEST');
  console.log('==========================================\n');
  
  try {
    // Get initial snapshot
    console.log('📸 Taking initial database snapshot...');
    const beforeSnapshot = await getAdjustmentTemplatesSnapshot();
    
    if (beforeSnapshot) {
      console.log(`   Current templates: ${beforeSnapshot.count}`);
      if (beforeSnapshot.latest.length > 0) {
        console.log(`   Latest: "${beforeSnapshot.latest[0].name}" created at ${new Date(beforeSnapshot.latest[0].created_at).toLocaleString()}`);
      }
    }
    
    // Authenticate
    const authSuccess = await authenticate();
    
    if (authSuccess) {
      // Test API endpoints
      const createdId = await testAPIEndpoint();
      
      if (createdId) {
        console.log('\n⏱️ Waiting 2 seconds for database to sync...');
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Get final snapshot
        console.log('📸 Taking final database snapshot...');
        const afterSnapshot = await getAdjustmentTemplatesSnapshot();
        
        // Compare snapshots
        compareSnapshots(beforeSnapshot, afterSnapshot);
      }
    }
    
    console.log('\n🎯 NEXT STEPS FOR UI TESTING:');
    console.log('=============================');
    console.log('1. Open browser to: http://localhost:3000');
    console.log('2. Login with:');
    console.log('   Email: admin@acme.example');
    console.log('   Password: password123');
    console.log('3. Navigate to Adjustment Templates');
    console.log('4. Create a new template through the UI');
    console.log('5. Run this script again to verify persistence');
    
    console.log('\n💡 To monitor changes in real-time, run:');
    console.log('   node test-ui-persistence.js --monitor');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    await db.destroy();
  }
}

// Monitor mode
async function runMonitor() {
  console.log('👁️ MONITORING DATABASE FOR CHANGES...');
  console.log('=====================================\n');
  console.log('Press Ctrl+C to stop monitoring\n');
  
  let lastSnapshot = await getAdjustmentTemplatesSnapshot();
  console.log(`Initial count: ${lastSnapshot?.count || 0} templates\n`);
  
  const interval = setInterval(async () => {
    try {
      const currentSnapshot = await getAdjustmentTemplatesSnapshot();
      
      if (currentSnapshot && lastSnapshot && currentSnapshot.count !== lastSnapshot.count) {
        console.log(`🔄 ${new Date().toLocaleTimeString()} - Change detected!`);
        compareSnapshots(lastSnapshot, currentSnapshot);
        console.log('\n👁️ Continuing to monitor...\n');
        lastSnapshot = currentSnapshot;
      }
    } catch (error) {
      console.error('Monitor error:', error.message);
    }
  }, 2000); // Check every 2 seconds
  
  // Handle Ctrl+C
  process.on('SIGINT', async () => {
    clearInterval(interval);
    console.log('\n\n👋 Monitoring stopped');
    await db.destroy();
    process.exit(0);
  });
}

// Check command line arguments
const args = process.argv.slice(2);
const isMonitorMode = args.includes('--monitor');

if (isMonitorMode) {
  runMonitor();
} else {
  runTest();
}
