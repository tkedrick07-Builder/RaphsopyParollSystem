// Quick debug script to test API endpoints
// Run this in browser console to see what's happening

async function debugAPI() {
  console.log('🔍 Debugging API endpoints...');
  
  try {
    // Test 1: Check if backend is responding
    console.log('1. Testing backend health...');
    const health = await fetch('http://localhost:3001/health');
    console.log('Health check:', health.status, health.ok ? '✅' : '❌');
    
    // Test 2: Check adjustment templates
    console.log('2. Testing adjustment templates...');
    const templatesResponse = await fetch('http://localhost:3001/api/payroll/adjustment-templates', {
      credentials: 'include'
    });
    console.log('Templates response:', templatesResponse.status, templatesResponse.ok ? '✅' : '❌');
    
    if (templatesResponse.ok) {
      const templatesData = await templatesResponse.json();
      console.log('Templates data:', templatesData);
      console.log('Number of templates found:', templatesData?.data?.length || 0);
    } else {
      console.error('Templates error:', await templatesResponse.text());
    }
    
    // Test 3: Check employees
    console.log('3. Testing employees...');
    const employeesResponse = await fetch('http://localhost:3001/api/employees?status=active', {
      credentials: 'include'
    });
    console.log('Employees response:', employeesResponse.status, employeesResponse.ok ? '✅' : '❌');
    
    if (employeesResponse.ok) {
      const employeesData = await employeesResponse.json();
      console.log('Employees data:', employeesData);
      console.log('Number of employees found:', employeesData?.results?.length || employeesData?.data?.length || 0);
    } else {
      console.error('Employees error:', await employeesResponse.text());
    }
    
    // Test 4: Check authentication
    console.log('4. Testing current user...');
    const userResponse = await fetch('http://localhost:3001/api/auth/me', {
      credentials: 'include'
    });
    console.log('User response:', userResponse.status, userResponse.ok ? '✅' : '❌');
    
    if (userResponse.ok) {
      const userData = await userResponse.json();
      console.log('Current user:', userData);
    } else {
      console.error('Not authenticated or auth error');
    }
    
  } catch (error) {
    console.error('Debug API error:', error);
  }
}

// Run the debug
debugAPI();

console.log('📋 Debug script loaded. Check the logs above for issues.');
console.log('💡 If you see 401/403 errors, you might need to log in again.');
console.log('💡 If you see 0 templates/employees, the database might be empty.');
