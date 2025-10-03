require('dotenv').config();

async function testLogin() {
  console.log('🔐 Testing login flow...');
  
  const API_BASE = 'http://localhost:3001/api';
  
  try {
    // Test the health endpoint first
    console.log('1. Testing health endpoint...');
    const healthResponse = await fetch(`${API_BASE}/../health`);
    console.log(`   Health: ${healthResponse.status} ${healthResponse.statusText}`);
    
    // Test login with both accounts
    const accounts = [
      { email: 'test@example.com', tenant: 'test_tenant' },
      { email: 'admin@acme.example', tenant: 'tenant_acme' }
    ];
    
    for (const account of accounts) {
      console.log(`\\n2. Testing login for ${account.email}...`);
      
      const loginPayload = {
        email: account.email,
        password: 'password' // Try common passwords
      };
      
      try {
        const loginResponse = await fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Tenant-ID': account.tenant
          },
          body: JSON.stringify(loginPayload)
        });
        
        console.log(`   Login response: ${loginResponse.status} ${loginResponse.statusText}`);
        
        if (loginResponse.ok) {
          const loginData = await loginResponse.json();
          console.log(`   ✅ Login successful for ${account.email}`);
          console.log(`   Token: ${loginData.token ? 'Present' : 'Missing'}`);
        } else {
          const errorData = await loginResponse.text();
          console.log(`   ❌ Login failed: ${errorData}`);
        }
      } catch (error) {
        console.log(`   ❌ Login error: ${error.message}`);
      }
    }
    
    // Test what happens when accessing protected routes
    console.log('\\n3. Testing protected route access...');
    try {
      const templatesResponse = await fetch(`${API_BASE}/payroll/adjustment-templates`, {
        headers: {
          'X-Tenant-ID': 'tenant_acme'
        }
      });
      
      console.log(`   Templates (no auth): ${templatesResponse.status} ${templatesResponse.statusText}`);
      
      if (!templatesResponse.ok) {
        const errorText = await templatesResponse.text();
        console.log(`   Error details: ${errorText}`);
      }
    } catch (error) {
      console.log(`   ❌ Protected route error: ${error.message}`);
    }
    
    console.log('\\n💡 Try these troubleshooting steps:');
    console.log('1. Clear browser cookies and localStorage');
    console.log('2. Try login in incognito/private mode');
    console.log('3. Check browser console for detailed errors');
    console.log('4. Verify the password you\\'re using');
    
    console.log('\\n🔑 If you forgot the password, we can reset it');
    
  } catch (error) {
    console.error('❌ Test error:', error.message);
  }
}

testLogin().catch(console.error);
