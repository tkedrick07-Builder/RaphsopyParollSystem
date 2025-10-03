# Development Mode Authentication Bypass

This document outlines the changes made to bypass authentication for development purposes.

## 🚀 Changes Made

### 1. Frontend Changes

#### `src/App.jsx`
- **ProtectedRoute Component**: Modified to always allow access instead of checking for tokens
- **Navbar**: Added "DEV MODE" indicator and removed login requirement
- **Navigation Links**: Added quick access to main sections (Employees, Payroll, Departments, Users)

#### `src/lib/api/client.js`
- **Authentication Headers**: Bypassed token requirements and uses mock headers
  - Uses `tenant-acme` as default tenant ID
  - Uses `mock-token` as authorization token
- **Error Handling**: 401 errors are ignored and return mock successful responses

#### `src/lib/auth/AuthContext.jsx`
- **Mock User**: Provides a development user instead of fetching from API
  ```javascript
  {
    id: 'mock-user-id',
    email: 'dev@example.com',
    first_name: 'Development',
    last_name: 'User',
    role: 'admin',
    tenant_id: 'tenant-acme'
  }
  ```

### 2. Backend Changes

#### `src/middleware/authMiddleware.js`
- **Development Bypass**: Authentication is bypassed in non-production environments
- **Mock User**: Provides admin-level access for development
  ```javascript
  {
    id: 'dev-user-id',
    email: 'dev@example.com',
    role: 'admin',
    tenantId: 'tenant-acme'
  }
  ```

#### `src/middleware/tenantMiddleware.js`
- **Tenant Validation Bypass**: Skips tenant validation in development
- **Mock Tenant**: Uses main database instead of tenant-specific database
  ```javascript
  {
    id: 'tenant-acme-uuid',
    slug: 'tenant-acme',
    name: 'ACME Corporation',
    status: 'active'
  }
  ```

## 🎯 How to Use

### Starting the Application

1. **Backend** (Terminal 1):
   ```powershell
   cd C:\AppProjects\rapsody-payroll-system\rapsody-payroll-system\backend
   npm run dev
   ```

2. **Frontend** (Terminal 2):
   ```powershell
   cd C:\AppProjects\rapsody-payroll-system\rapsody-payroll-system\frontend
   npm start
   ```

3. **Access**: Open http://localhost:3000 - No login required!

### What You'll See

- ✅ **Immediate Access**: App loads directly to dashboard
- ✅ **DEV MODE Indicator**: Orange "DEV MODE" text in navbar
- ✅ **Full Navigation**: All sections accessible via navbar
- ✅ **Admin Privileges**: Full access to all features
- ✅ **No Auth Errors**: API calls work without authentication

## 🔄 Re-enabling Authentication

To re-enable authentication when ready:

### Frontend
1. In `src/App.jsx`: Restore original `ProtectedRoute` logic
2. In `src/lib/api/client.js`: Set `DEV_MODE = false`
3. In `src/lib/auth/AuthContext.jsx`: Set `DEV_MODE = false`

### Backend
1. In `src/middleware/authMiddleware.js`: Set `DEV_MODE = false` or `NODE_ENV = 'production'`
2. In `src/middleware/tenantMiddleware.js`: Set `DEV_MODE = false` or `NODE_ENV = 'production'`

## 📝 Notes

- **Environment**: Development mode is enabled when `NODE_ENV !== 'production'`
- **Security**: This bypass should NEVER be used in production
- **Data**: Uses main database instead of tenant-specific databases
- **Logging**: Console logs indicate when dev mode bypasses are active
- **User Role**: All dev mode users have `admin` role with full access

## 🎉 Benefits

- ✅ **Quick Testing**: Immediate access to all app features
- ✅ **UI Development**: Focus on interface without auth complexity
- ✅ **Feature Testing**: Test all functionality without login flow
- ✅ **Bug Fixing**: Easier access to problematic areas
- ✅ **Demo Ready**: Quick demos without credential setup

---

**Happy Development!** 🚀