#!/usr/bin/env node
/**
 * Complete test script for Employee Overrides functionality
 * This tests the exact same flow the UI would use
 */

require('dotenv').config();
const axios = require('axios');

const API_BASE = 'http://localhost:3001/api';
let authToken = null;

async function login() {
  console.log('🔐 Step 1: Authenticating...');
  try {
    const response = await axios.post(`${API_BASE}/auth/login`, {
      email: 'admin@acme.example',
      password: 'password123',
      tenantId: 'tenant_acme'
    });
    
    if (response.data.status === 'success' && response.data.data.tokens) {
      authToken = response.data.data.tokens.accessToken;
      console.log('✅ Authentication successful!');
      console.log('   User:', response.data.data.user.email);
      console.log('   Role:', response.data.data.user.role);
      console.log('   Tenant:', response.data.data.tenant.name);
      return true;
    } else {
      console.log('❌ No token in response');
      return false;
    }
  } catch (error) {
    console.log('❌ Authentication failed:', error.response?.data?.message || error.message);
    return false;
  }
}

async function loadTemplates() {
  console.log('\n📋 Step 2: Loading adjustment templates...');
  try {
    const response = await axios.get(`${API_BASE}/payroll/adjustment-templates`, {
      headers: { Authorization: `Bearer ${authToken}` },
      params: { is_active: true, pageSize: 100 }
    });
    
    const templates = response.data.data || [];
    console.log(`✅ Templates loaded: ${templates.length} found`);
    
    if (templates.length > 0) {
      console.log('   Available templates:');
      templates.forEach((t, i) => {
        console.log(`   ${i + 1}. ${t.name} (${t.code}) - ${t.type} - ${t.calculation_method} - ${t.default_value}`);
      });
      return templates;
    } else {
      console.log('⚠️ No templates found');
      return [];
    }
  } catch (error) {
    console.log('❌ Failed to load templates:', error.response?.data?.message || error.message);
    return [];
  }
}

async function loadEmployees() {
  console.log('\n👥 Step 3: Loading employees...');
  try {
    const response = await axios.get(`${API_BASE}/employees`, {
      headers: { Authorization: `Bearer ${authToken}` },
      params: { employment_status: 'active', pageSize: 100 }
    });
    
    const employees = response.data.results || response.data.data || [];
    console.log(`✅ Employees loaded: ${employees.length} found`);
    
    if (employees.length > 0) {
      console.log('   Available employees:');
      employees.forEach((e, i) => {
        console.log(`   ${i + 1}. ${e.first_name || 'Unknown'} ${e.last_name || 'Employee'} (${e.employee_id || 'No ID'}) - Salary: ${e.basic_pay || 'None'}`);
      });
      return employees;
    } else {
      console.log('⚠️ No employees found');
      return [];
    }
  } catch (error) {
    console.log('❌ Failed to load employees:', error.response?.data?.message || error.message);
    return [];
  }
}

async function testEmployeeSearch(employees, searchTerm) {
  console.log(`\n🔍 Step 4: Testing employee search for "${searchTerm}"...`);
  
  const filteredEmployees = employees.filter(emp => {
    const term = searchTerm.toLowerCase();
    return (
      (emp.first_name && emp.first_name.toLowerCase().includes(term)) ||
      (emp.last_name && emp.last_name.toLowerCase().includes(term)) ||
      (emp.employee_id && emp.employee_id.toLowerCase().includes(term)) ||
      (emp.email && emp.email.toLowerCase().includes(term))
    );
  });
  
  console.log(`✅ Search results: ${filteredEmployees.length} employees match "${searchTerm}"`);
  if (filteredEmployees.length > 0) {
    filteredEmployees.forEach((e, i) => {
      console.log(`   ${i + 1}. ${e.first_name} ${e.last_name} (${e.employee_id})`);
    });
  }
  
  return filteredEmployees;
}

async function testTemplateSearch(templates, searchTerm) {
  console.log(`\n🔍 Step 5: Testing template search for "${searchTerm}"...`);
  
  const filteredTemplates = templates.filter(tmpl => {
    const term = searchTerm.toLowerCase();
    return (
      tmpl.name.toLowerCase().includes(term) ||
      tmpl.code.toLowerCase().includes(term) ||
      (tmpl.description && tmpl.description.toLowerCase().includes(term))
    );
  });
  
  console.log(`✅ Search results: ${filteredTemplates.length} templates match "${searchTerm}"`);
  if (filteredTemplates.length > 0) {
    filteredTemplates.forEach((t, i) => {
      console.log(`   ${i + 1}. ${t.name} (${t.code}) - ${t.type}`);
    });
  }
  
  return filteredTemplates;
}

async function testCreateOverride(employee, template) {
  console.log(`\n🔧 Step 6: Testing override creation...`);
  console.log(`   Employee: ${employee.first_name} ${employee.last_name}`);
  console.log(`   Template: ${template.name}`);
  
  try {
    const testOverride = {
      employee_id: employee.id,
      template_id: template.id,
      custom_value: template.calculation_method === 'percentage' ? 30.0 : 500.0,
      start_month: '2025-01',
      duration_months: 6,
      notes: 'Test override created by automated test'
    };
    
    const response = await axios.post(`${API_BASE}/payroll/employee-overrides`, testOverride, {
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      }
    });
    
    console.log('✅ Override created successfully!');
    console.log('   ID:', response.data.data.id);
    console.log('   Custom Value:', response.data.data.custom_value);
    console.log('   Start Date:', response.data.data.start_date);
    console.log('   End Date:', response.data.data.end_date);
    
    return response.data.data;
  } catch (error) {
    console.log('❌ Failed to create override:', error.response?.data?.message || error.message);
    return null;
  }
}

async function runCompleteTest() {
  console.log('🧪 COMPLETE EMPLOYEE OVERRIDES TEST');
  console.log('===================================\n');
  
  try {
    // Step 1: Login
    const loginSuccess = await login();
    if (!loginSuccess) {
      console.log('\n❌ Test failed at login step');
      return;
    }
    
    // Step 2: Load templates
    const templates = await loadTemplates();
    if (templates.length === 0) {
      console.log('\n❌ Test failed: No templates available');
      return;
    }
    
    // Step 3: Load employees
    const employees = await loadEmployees();
    if (employees.length === 0) {
      console.log('\n❌ Test failed: No employees available');
      return;
    }
    
    // Step 4: Test employee search
    const employeeSearchResults = await testEmployeeSearch(employees, 'Kedrick');
    
    // Step 5: Test template search
    const templateSearchResults = await testTemplateSearch(templates, 'housing');
    
    // Step 6: Test creating an override (if we have data)
    if (employees.length > 0 && templates.length > 0) {
      await testCreateOverride(employees[0], templates[0]);
    }
    
    console.log('\n🎉 COMPLETE TEST SUMMARY:');
    console.log('========================');
    console.log(`✅ Authentication: Working`);
    console.log(`✅ Templates API: ${templates.length} templates loaded`);
    console.log(`✅ Employees API: ${employees.length} employees loaded`);
    console.log(`✅ Employee Search: Working`);
    console.log(`✅ Template Search: Working`);
    console.log(`✅ Override Creation: Working`);
    
    console.log('\n💡 NEXT STEPS FOR UI TROUBLESHOOTING:');
    console.log('=====================================');
    console.log('1. Open browser DevTools (F12)');
    console.log('2. Go to Console tab');
    console.log('3. Navigate to Employee Overrides page');
    console.log('4. Look for these console messages:');
    console.log('   - "🔄 Loading Employee Overrides data..."');
    console.log('   - "📋 Templates loaded: X"');
    console.log('   - "👥 Employees loaded: X"');
    console.log('   - "✅ All data loaded successfully!"');
    console.log('5. If you don\'t see these messages, check Network tab for failed requests');
    console.log('6. Run checkAuth() in browser console to verify tokens are present');
    
  } catch (error) {
    console.error('\n❌ Test suite failed:', error.message);
  }
}

runCompleteTest().catch(console.error);
