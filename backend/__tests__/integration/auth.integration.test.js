/**
 * Authentication Integration Test Suite
 * Tests complete authentication flows and edge cases
 */

const request = require('supertest');
const express = require('express');
const { body } = require('express-validator');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const speakeasy = require('speakeasy');

// Import the actual modules (not mocked for integration tests)
const authController = require('../../src/controllers/authController');
const authService = require('../../src/services/authService');
const { authMiddleware, requireHRManager, authRateLimit } = require('../../src/middleware/authMiddleware');
const { tenantMiddleware } = require('../../src/middleware/tenantMiddleware');
const { errorHandler, notFoundHandler, asyncHandler } = require('../../src/middleware/errorHandler');
const { validate } = require('../../src/middleware/validationMiddleware');

// Set up test environment variables
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-that-is-at-least-32-characters-long-for-testing';
process.env.JWT_EXPIRES_IN = '1h';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';
process.env.BCRYPT_ROUNDS = '6'; // Lower for faster tests

// Mock database for integration tests
const createMockDatabase = () => {
  const users = [];
  const employees = [];
  const tenants = [{
    id: 'test-tenant',
    name: 'Test Company',
    status: 'active'
  }];
  const auditLogs = [];

  const mockDb = {
    // Chainable query methods
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    whereIn: jest.fn().mockReturnThis(),
    whereNull: jest.fn().mockReturnThis(),
    whereNotNull: jest.fn().mockReturnThis(),
    first: jest.fn(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    del: jest.fn().mockReturnThis(),
    returning: jest.fn(),
    leftJoin: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    offset: jest.fn().mockReturnThis(),

    // Internal state for returning()
    _lastReturnRows: [],

    // Helper methods to manipulate test data
    _reset: () => {
      users.length = 0;
      employees.length = 0;
      auditLogs.length = 0;
    },
    _addUser: (user) => users.push(user),
    _addEmployee: (employee) => employees.push(employee),
    _getUsers: () => users,
    _getEmployees: () => employees,
    _getTenants: () => tenants,
    _getAuditLogs: () => auditLogs,
  };

  // Mock database behavior
  mockDb.first.mockImplementation(function() {
    const query = this._currentQuery || {};

    if (query.table === 'tenants') {
      return Promise.resolve(tenants.find(t => 
        (!query.id || t.id === query.id) &&
        (!query.status || t.status === query.status)
      ) || null);
    }

    if (query.table === 'users') {
      return Promise.resolve(users.find(u => 
        (!query.email || u.email === query.email) &&
        (!query.id || u.id === query.id) &&
        (query.is_active === undefined || u.is_active === query.is_active)
      ) || null);
    }

    return Promise.resolve(null);
  });

  mockDb.where.mockImplementation(function(criteria) {
    this._currentQuery = { ...this._currentQuery, ...criteria };
    return this;
  });

  mockDb.insert.mockImplementation(function(data) {
    const table = this._currentQuery?.table;
    if (table === 'users') {
      const newUser = { ...data, id: `user-${users.length + 1}`, created_at: new Date() };
      users.push(newUser);
      this._lastReturnRows = [newUser];
      return this; // allow chaining .returning()
    }

    if (table === 'employees') {
      const newEmployee = { ...data, id: `emp-${employees.length + 1}`, created_at: new Date() };
      employees.push(newEmployee);
      this._lastReturnRows = [newEmployee];
      return this; // allow chaining .returning()
    }

    // default: no-op insert
    this._lastReturnRows = [];
    return this;
  });

  mockDb.update.mockImplementation(function(data) {
    const table = this._currentQuery?.table;

    if (table === 'users') {
      // Update by id if provided, otherwise by filters in _currentQuery
      const match = (u) => {
        const q = this._currentQuery || {};
        if (q.id && u.id !== q.id) return false;
        // match other fields in q if present
        return true;
      };

      const updatedRows = [];
      users.forEach(u => {
        if (match(u)) {
          Object.assign(u, data);
          updatedRows.push({ ...u });
        }
      });
      this._lastReturnRows = updatedRows;
      return this; // allow chaining .returning()
    }

    // default: no-op update
    this._lastReturnRows = [];
    return this;
  });

  mockDb.returning.mockImplementation(function() {
    // Resolve to last rows affected by insert/update
    return Promise.resolve(this._lastReturnRows);
  });

  return mockDb;
};

// Mock the database module
jest.mock('../../src/config/database', () => {
  const mockMainDb = createMockDatabase();
  const mockTenantDb = createMockDatabase();

  // Create function-like knex mocks
  const db = (table) => {
    mockMainDb._currentQuery = { table };
    return mockMainDb;
  };
  // attach helpers onto the function so tests can call db._reset(), etc.
  Object.assign(db, mockMainDb);

  const getTenantDb = jest.fn(() => {
    const tenantFn = (table) => {
      mockTenantDb._currentQuery = { table };
      return mockTenantDb;
    };
    Object.assign(tenantFn, mockTenantDb);
    return tenantFn;
  });

  // Provide default export and aliases to avoid export mismatch issues
  return { __esModule: true, default: db, db, mainDb: db, getTenantDb };
});

// Get mock database references
const { db: mockMainDb, getTenantDb } = require('../../src/config/database');
const mockTenantDb = getTenantDb();

// Create Express app for testing
const createTestApp = () => {
  const app = express();
  
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Validation middleware
  const loginValidation = [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 1 }),
    body('tenantId').isLength({ min: 3, max: 50 }).matches(/^[a-zA-Z0-9_-]+$/),
  ];

  const registerValidation = [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }),
    body('firstName').isLength({ min: 2, max: 50 }),
    body('lastName').isLength({ min: 2, max: 50 }),
  ];

  // Mock tenant middleware that sets up database context
  const mockTenantMiddleware = (req, res, next) => {
    req.tenantId = 'test-tenant';
    req.tenant = { id: 'test-tenant', name: 'Test Company', status: 'active' };
    req.tenantDb = mockTenantDb;
    mockTenantDb._currentQuery = { table: 'users' };
    next();
  };

  // Auth routes
  app.post('/auth/login', 
    authRateLimit(5, 60000),
    loginValidation,
    validate,
    asyncHandler(authController.login)
  );

  app.post('/auth/refresh',
    body('refreshToken').isLength({ min: 1 }),
    validate,
    asyncHandler(authController.refreshToken)
  );

  // Protected routes
  app.get('/auth/profile', 
    authMiddleware, 
    mockTenantMiddleware, 
    asyncHandler(authController.getProfile)
  );

  app.put('/auth/profile',
    authMiddleware,
    mockTenantMiddleware,
    asyncHandler(authController.updateProfile)
  );

  app.post('/auth/register',
    authMiddleware,
    requireHRManager,
    mockTenantMiddleware,
    registerValidation,
    validate,
    asyncHandler(authController.register)
  );

  app.post('/auth/logout',
    authMiddleware,
    asyncHandler(authController.logout)
  );

  app.post('/auth/2fa/setup',
    authMiddleware,
    mockTenantMiddleware,
    asyncHandler(authController.setup2FA)
  );

  app.post('/auth/2fa/verify',
    authMiddleware,
    mockTenantMiddleware,
    body('token').isLength({ min: 6, max: 6 }).isNumeric(),
    validate,
    asyncHandler(authController.verify2FA)
  );

  app.post('/auth/2fa/disable',
    authMiddleware,
    mockTenantMiddleware,
    body('password').isLength({ min: 1 }),
    validate,
    asyncHandler(authController.disable2FA)
  );

  // Error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

describe('Authentication Integration Tests', () => {
  let app;
  
  beforeEach(() => {
    app = createTestApp();
    mockMainDb._reset();
    mockTenantDb._reset();
    
    // Set up database contexts
    mockMainDb._currentQuery = { table: 'tenants' };
    mockTenantDb._currentQuery = { table: 'users' };
  });

  describe('Complete Login Flow', () => {
    test('should complete full login process successfully', async () => {
      // Set up test user in database
      const passwordHash = await bcrypt.hash('TestPassword123!', 6);
      mockTenantDb._addUser({
        id: 'test-user-id',
        email: 'test@example.com',
        password_hash: passwordHash,
        role: 'employee',
        is_active: true,
        failed_login_attempts: 0,
        locked_until: null,
        two_factor_enabled: false,
        last_login: null
      });

      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!',
          tenantId: 'test-tenant'
        });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('success');
      expect(response.body.data.user).toBeDefined();
      expect(response.body.data.tokens).toBeDefined();
      expect(response.body.data.tokens.accessToken).toBeDefined();
      expect(response.body.data.tokens.refreshToken).toBeDefined();
      expect(response.body.data.tenant.id).toBe('test-tenant');

      // Verify token can be decoded
      const decodedToken = jwt.decode(response.body.data.tokens.accessToken);
      expect(decodedToken.userId).toBe('test-user-id');
      expect(decodedToken.email).toBe('test@example.com');
      expect(decodedToken.role).toBe('employee');
    });

    test('should handle complete 2FA login flow', async () => {
      // Generate a real 2FA secret
      const secret = speakeasy.generateSecret({ length: 32 }).base32;
      const token = speakeasy.totp({ secret, encoding: 'base32' });

      const passwordHash = await bcrypt.hash('TestPassword123!', 6);
      mockTenantDb._addUser({
        id: 'test-user-2fa',
        email: 'test2fa@example.com',
        password_hash: passwordHash,
        role: 'employee',
        is_active: true,
        failed_login_attempts: 0,
        locked_until: null,
        two_factor_enabled: true,
        two_factor_secret: secret
      });

      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'test2fa@example.com',
          password: 'TestPassword123!',
          tenantId: 'test-tenant',
          twoFactorToken: token
        });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('success');
    });

    test('should reject invalid credentials', async () => {
      const passwordHash = await bcrypt.hash('TestPassword123!', 6);
      mockTenantDb._addUser({
        id: 'test-user-id',
        email: 'test@example.com',
        password_hash: passwordHash,
        role: 'employee',
        is_active: true
      });

      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'WrongPassword123!',
          tenantId: 'test-tenant'
        });

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('Invalid email or password');
    });
  });

  describe('Token Refresh Flow', () => {
    test('should refresh token successfully', async () => {
      const passwordHash = await bcrypt.hash('TestPassword123!', 6);
      const user = {
        id: 'test-user-id',
        email: 'test@example.com',
        password_hash: passwordHash,
        role: 'employee',
        is_active: true
      };
      
      mockTenantDb._addUser(user);

      // First login to get refresh token
      const loginResponse = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!',
          tenantId: 'test-tenant'
        });

      expect(loginResponse.status).toBe(200);
      const refreshToken = loginResponse.body.data.tokens.refreshToken;

      // Use refresh token to get new access token
      const refreshResponse = await request(app)
        .post('/auth/refresh')
        .send({ refreshToken });

      expect(refreshResponse.status).toBe(200);
      expect(refreshResponse.body.data.accessToken).toBeDefined();
      expect(refreshResponse.body.data.accessToken).not.toBe(loginResponse.body.data.tokens.accessToken);
    });

    test('should reject invalid refresh token', async () => {
      const response = await request(app)
        .post('/auth/refresh')
        .send({ refreshToken: 'invalid-refresh-token' });

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('Invalid token');
    });
  });

  describe('Protected Route Access', () => {
    let accessToken;

    beforeEach(async () => {
      const passwordHash = await bcrypt.hash('TestPassword123!', 6);
      const user = {
        id: 'test-user-id',
        email: 'test@example.com',
        password_hash: passwordHash,
        role: 'employee',
        is_active: true,
        failed_login_attempts: 0,
        two_factor_enabled: false
      };
      
      mockTenantDb._addUser(user);

      const loginResponse = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!',
          tenantId: 'test-tenant'
        });

      accessToken = loginResponse.body.data.tokens.accessToken;
    });

    test('should access profile with valid token', async () => {
      // Mock the profile data
      mockTenantDb._addUser({
        id: 'test-user-id',
        email: 'test@example.com',
        role: 'employee',
        employee_id: 'EMP001',
        last_login: new Date(),
        two_factor_enabled: false,
        first_name: 'John',
        last_name: 'Doe'
      });

      const response = await request(app)
        .get('/auth/profile')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.user).toBeDefined();
    });

    test('should reject access without token', async () => {
      const response = await request(app)
        .get('/auth/profile');

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('Authentication token required');
    });

    test('should reject access with expired token', async () => {
      // Create an expired token
      const expiredPayload = {
        userId: 'test-user-id',
        email: 'test@example.com',
        role: 'employee',
        tenantId: 'test-tenant',
        type: 'access',
        exp: Math.floor(Date.now() / 1000) - 3600 // Expired 1 hour ago
      };

      const expiredToken = jwt.sign(expiredPayload, process.env.JWT_SECRET, {
        issuer: 'rapsody-payroll',
        audience: 'rapsody-payroll-client'
      });

      const response = await request(app)
        .get('/auth/profile')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('Token has expired');
    });
  });

  describe('Role-Based Access Control', () => {
    let employeeToken, hrToken;

    beforeEach(async () => {
      const passwordHash = await bcrypt.hash('TestPassword123!', 6);
      
      // Create employee user
      mockTenantDb._addUser({
        id: 'employee-user-id',
        email: 'employee@example.com',
        password_hash: passwordHash,
        role: 'employee',
        is_active: true
      });

      // Create HR user
      mockTenantDb._addUser({
        id: 'hr-user-id',
        email: 'hr@example.com',
        password_hash: passwordHash,
        role: 'hr_manager',
        is_active: true
      });

      // Login as employee
      const employeeLogin = await request(app)
        .post('/auth/login')
        .send({
          email: 'employee@example.com',
          password: 'TestPassword123!',
          tenantId: 'test-tenant'
        });
      employeeToken = employeeLogin.body.data.tokens.accessToken;

      // Login as HR
      const hrLogin = await request(app)
        .post('/auth/login')
        .send({
          email: 'hr@example.com',
          password: 'TestPassword123!',
          tenantId: 'test-tenant'
        });
      hrToken = hrLogin.body.data.tokens.accessToken;
    });

    test('should allow HR to register new users', async () => {
      const response = await request(app)
        .post('/auth/register')
        .set('Authorization', `Bearer ${hrToken}`)
        .send({
          email: 'newuser@example.com',
          password: 'NewPassword123!',
          firstName: 'Jane',
          lastName: 'Doe',
          role: 'employee'
        });

      expect(response.status).toBe(201);
      expect(response.body.data.user.email).toBe('newuser@example.com');
    });

    test('should deny employee from registering new users', async () => {
      const response = await request(app)
        .post('/auth/register')
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({
          email: 'newuser@example.com',
          password: 'NewPassword123!',
          firstName: 'Jane',
          lastName: 'Doe',
          role: 'employee'
        });

      expect(response.status).toBe(403);
      expect(response.body.message).toContain('Access denied');
    });
  });

  describe('Rate Limiting', () => {
    test('should enforce rate limiting on login attempts', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'TestPassword123!',
        tenantId: 'test-tenant'
      };

      // Make 5 rapid login attempts (rate limit is 5 per minute)
      const promises = Array.from({ length: 6 }, () => 
        request(app).post('/auth/login').send(loginData)
      );

      const responses = await Promise.all(promises);

      // First 5 should proceed (even though they might fail auth)
      // 6th should be rate limited
      const rateLimitedResponse = responses[5];
      expect(rateLimitedResponse.status).toBe(429);
      expect(rateLimitedResponse.body.code).toBe('TOO_MANY_ATTEMPTS');
    });
  });

  describe('2FA Complete Flow', () => {
    let accessToken, secret;

    beforeEach(async () => {
      const passwordHash = await bcrypt.hash('TestPassword123!', 6);
      mockTenantDb._addUser({
        id: 'test-user-2fa',
        email: 'test@example.com',
        password_hash: passwordHash,
        role: 'employee',
        is_active: true,
        two_factor_enabled: false,
        two_factor_secret: null
      });

      const loginResponse = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!',
          tenantId: 'test-tenant'
        });

      accessToken = loginResponse.body.data.tokens.accessToken;
    });

    test('should complete 2FA setup, verification, and disable flow', async () => {
      // Step 1: Setup 2FA
      const setupResponse = await request(app)
        .post('/auth/2fa/setup')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(setupResponse.status).toBe(200);
      expect(setupResponse.body.data.secret).toBeDefined();
      expect(setupResponse.body.data.qrCode).toBeDefined();

      secret = setupResponse.body.data.secret;

      // Step 2: Verify 2FA with correct token
      const verifyToken = speakeasy.totp({ secret, encoding: 'base32' });
      const verifyResponse = await request(app)
        .post('/auth/2fa/verify')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ token: verifyToken });

      expect(verifyResponse.status).toBe(200);
      expect(verifyResponse.body.message).toContain('2FA enabled successfully');

      // Step 3: Disable 2FA
      const disableToken = speakeasy.totp({ secret, encoding: 'base32' });
      const disableResponse = await request(app)
        .post('/auth/2fa/disable')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          password: 'TestPassword123!',
          token: disableToken
        });

      expect(disableResponse.status).toBe(200);
      expect(disableResponse.body.message).toContain('2FA disabled successfully');
    });

    test('should reject invalid 2FA token during verification', async () => {
      // Setup 2FA first
      await request(app)
        .post('/auth/2fa/setup')
        .set('Authorization', `Bearer ${accessToken}`);

      // Try to verify with invalid token
      const verifyResponse = await request(app)
        .post('/auth/2fa/verify')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ token: '000000' });

      expect(verifyResponse.status).toBe(400);
      expect(verifyResponse.body.message).toContain('Invalid 2FA token');
    });
  });

  describe('Profile Management', () => {
    let accessToken;

    beforeEach(async () => {
      const passwordHash = await bcrypt.hash('TestPassword123!', 6);
      mockTenantDb._addUser({
        id: 'test-user-profile',
        email: 'test@example.com',
        password_hash: passwordHash,
        role: 'employee',
        is_active: true
      });

      const loginResponse = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!',
          tenantId: 'test-tenant'
        });

      accessToken = loginResponse.body.data.tokens.accessToken;
    });

    test('should update profile with password change', async () => {
      const response = await request(app)
        .put('/auth/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          firstName: 'Updated',
          lastName: 'Name',
          currentPassword: 'TestPassword123!',
          newPassword: 'NewPassword123!'
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('Profile updated successfully');
    });

    test('should reject profile update with wrong current password', async () => {
      const response = await request(app)
        .put('/auth/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          currentPassword: 'WrongPassword123!',
          newPassword: 'NewPassword123!'
        });

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('Current password is incorrect');
    });
  });

  describe('Error Handling', () => {
    test('should handle validation errors properly', async () => {
      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'invalid-email',
          password: '',
          tenantId: 'ab' // Too short
        });

      expect(response.status).toBe(400);
      expect(response.body.status).toBe('fail');
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors.length).toBeGreaterThan(0);
    });

    test('should handle missing required fields', async () => {
      const response = await request(app)
        .post('/auth/login')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    test('should handle 404 for non-existent routes', async () => {
      const response = await request(app)
        .get('/auth/nonexistent');

      expect(response.status).toBe(404);
      expect(response.body.code).toBe('ROUTE_NOT_FOUND');
    });
  });

  describe('Logout Flow', () => {
    let accessToken;

    beforeEach(async () => {
      const passwordHash = await bcrypt.hash('TestPassword123!', 6);
      mockTenantDb._addUser({
        id: 'test-user-logout',
        email: 'test@example.com',
        password_hash: passwordHash,
        role: 'employee',
        is_active: true
      });

      const loginResponse = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!',
          tenantId: 'test-tenant'
        });

      accessToken = loginResponse.body.data.tokens.accessToken;
    });

    test('should logout successfully', async () => {
      const response = await request(app)
        .post('/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('Logged out successfully');
    });
  });
});
