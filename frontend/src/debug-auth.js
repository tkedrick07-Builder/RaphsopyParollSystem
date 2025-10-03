// Debug script to check frontend authentication status
// Run in browser console: window.debugAuth()

window.debugAuth = function() {
  console.log('🔍 Frontend Authentication Debug');
  console.log('================================');
  
  // Check localStorage tokens
  const accessToken = localStorage.getItem('accessToken');
  const refreshToken = localStorage.getItem('refreshToken');
  const tenantId = localStorage.getItem('tenantId');
  
  console.log('📱 LocalStorage Status:');
  console.log('  accessToken:', accessToken ? `${accessToken.substring(0, 50)}...` : 'None');
  console.log('  refreshToken:', refreshToken ? `${refreshToken.substring(0, 50)}...` : 'None');
  console.log('  tenantId:', tenantId || 'None');
  
  // Check if tokens are expired
  if (accessToken) {
    try {
      const payload = JSON.parse(atob(accessToken.split('.')[1]));
      const now = Math.floor(Date.now() / 1000);
      const isExpired = payload.exp < now;
      
      console.log('🔑 Access Token Details:');
      console.log('  userId:', payload.userId);
      console.log('  email:', payload.email);
      console.log('  role:', payload.role);
      console.log('  tenantId:', payload.tenantId);
      console.log('  expires:', new Date(payload.exp * 1000).toLocaleString());
      console.log('  isExpired:', isExpired);
    } catch (e) {
      console.log('❌ Failed to parse access token');
    }
  }
  
  // Test API call
  console.log('🧪 Testing API call...');
  
  return fetch('/api/payroll/adjustment-templates?pageSize=5', {
    headers: {
      'Authorization': accessToken ? `Bearer ${accessToken}` : '',
      'X-Tenant-ID': tenantId || '',
      'Content-Type': 'application/json'
    }
  })
  .then(response => {
    console.log('📡 API Response Status:', response.status);
    return response.json();
  })
  .then(data => {
    console.log('📊 API Response Data:', data);
    return data;
  })
  .catch(error => {
    console.log('❌ API Error:', error.message);
    return error;
  });
};

console.log('🔧 Debug function loaded. Run window.debugAuth() to check authentication status.');
