// Debug helper for Employee Overrides UI
// Run this in browser console to test data loading

window.debugEmployeeOverrides = async function() {
  console.log('🔍 Employee Overrides UI Debug');
  console.log('===============================');
  
  // Check authentication
  const accessToken = localStorage.getItem('accessToken');
  const tenantId = localStorage.getItem('tenantId');
  
  console.log('📱 Authentication Status:');
  console.log('  accessToken:', accessToken ? `${accessToken.substring(0, 50)}...` : 'None');
  console.log('  tenantId:', tenantId || 'None');
  
  if (!accessToken) {
    console.log('❌ No access token found. Please login first.');
    return;
  }
  
  const headers = {
    'Authorization': `Bearer ${accessToken}`,
    'Content-Type': 'application/json'
  };
  
  try {
    // Test Templates API
    console.log('\\n📋 Testing Templates API...');
    const templatesResponse = await fetch('/api/payroll/adjustment-templates?is_active=true&pageSize=100', {
      headers: headers
    });
    
    console.log('Templates Response Status:', templatesResponse.status);
    
    if (templatesResponse.ok) {
      const templatesData = await templatesResponse.json();
      console.log('Templates Data Structure:', Object.keys(templatesData));
      console.log('Templates Array:', templatesData.data);
      console.log('Templates Count:', templatesData.data?.length || 0);
      
      if (templatesData.data && templatesData.data.length > 0) {
        console.log('Sample Template:', templatesData.data[0]);
      }
    } else {
      const errorData = await templatesResponse.text();
      console.log('Templates Error:', errorData);
    }
    
    // Test Employees API
    console.log('\\n👥 Testing Employees API...');
    const employeesResponse = await fetch('/api/employees?employment_status=active&pageSize=100', {
      headers: headers
    });
    
    console.log('Employees Response Status:', employeesResponse.status);
    
    if (employeesResponse.ok) {
      const employeesData = await employeesResponse.json();
      console.log('Employees Data Structure:', Object.keys(employeesData));
      console.log('Employees Array:', employeesData.results || employeesData.data);
      console.log('Employees Count:', (employeesData.results || employeesData.data || []).length);
      
      const employees = employeesData.results || employeesData.data || [];
      if (employees.length > 0) {
        console.log('Sample Employee:', employees[0]);
        console.log('Employee Fields Available:', Object.keys(employees[0]));
      }
    } else {
      const errorData = await employeesResponse.text();
      console.log('Employees Error:', errorData);
    }
    
  } catch (error) {
    console.log('❌ Network Error:', error.message);
  }
  
  console.log('\\n💡 Next: Check the browser Network tab to see actual requests made by the component.');
};

console.log('🔧 Employee Overrides debug helper loaded.');
console.log('📋 Run window.debugEmployeeOverrides() to test UI data loading.');
