/**
 * Authentication Controller Test Suite
 * Tests login, registration, profile management, and 2FA endpoints
 */

const request = require('supertest');
const express = require('express');
const authController = require('../../src/controllers/authController');
const authService = require('../../src/services/authService');
const { getTenantDb } = require('../../src/config/database');
const { 
  AuthenticationError, 
  ValidationError, 
  AuthorizationError,
  errorHandler,
  notFoundHandler
} = require('../../src/middleware/errorHandler');

// Mock dependencies
jest.mock('../../src/services/authService');
jest.mock('../../src/config/database', () => {
  // Create a mock query builder that supports both patterns: db('table') and db.select()
  const createMockQueryBuilder = () => {
    const queryBuilder = {
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      whereIn: jest.fn().mockReturnThis(),
      first: jest.fn(),
      insert: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      returning: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis()
    };
    return queryBuilder;
  };

  const mockMainDb = jest.fn((tableName) => {
    const queryBuilder = createMockQueryBuilder();
    queryBuilder._table = tableName;
    return queryBuilder;
  });

  const mockTenantDb = jest.fn((tableName) => {
    const queryBuilder = createMockQueryBuilder();
    queryBuilder._table = tableName;
    return queryBuilder;
  });

  // Add the query builder methods directly to the main functions too
  Object.assign(mockMainDb, createMockQueryBuilder());
  Object.assign(mockTenantDb, createMockQueryBuilder());

  return {
    db: mockMainDb,
    getTenantDb: jest.fn(() => mockTenantDb)
  };
});

// Get mock database references
const { db: mockMainDb, getTenantDb: getMockTenantDb } = require('../../src/config/database');
const mockTenantDb = getMockTenantDb();

// Shared test helper builders
const { createMockQueryBuilder } = require('../helpers/dbMock');

// Store references for easy access in tests
let mockTenantsQuery, mockUsersQuery, mockEmployeesQuery;

// Mock express app setup
const app = express();
app.use(express.json());

// Mock middleware
const mockAuthMiddleware = (req, res, next) => {
  req.user = {
    id: 'test-user-id',
    email: 'test@example.com',
    role: 'employee',
    tenantId: 'test-tenant'
  };
  next();
};

const mockTenantMiddleware = (req, res, next) => {
  req.tenantId = 'test-tenant';
  req.tenant = {
    id: 'test-tenant',
    name: 'Test Company',
    status: 'active'
  };
  req.tenantDb = mockTenantDb;
  next();
};

// Setup routes
app.post('/auth/login', authController.login);
app.post('/auth/register', mockAuthMiddleware, mockTenantMiddleware, authController.register);
app.post('/auth/refresh', authController.refreshToken);
app.post('/auth/logout', mockAuthMiddleware, authController.logout);
app.get('/auth/profile', mockAuthMiddleware, mockTenantMiddleware, authController.getProfile);
app.put('/auth/profile', mockAuthMiddleware, mockTenantMiddleware, authController.updateProfile);
app.post('/auth/2fa/setup', mockAuthMiddleware, mockTenantMiddleware, authController.setup2FA);
app.post('/auth/2fa/verify', mockAuthMiddleware, mockTenantMiddleware, authController.verify2FA);
app.post('/auth/2fa/disable', mockAuthMiddleware, mockTenantMiddleware, authController.disable2FA);

// Error handling middleware to format responses
app.use(notFoundHandler);
app.use(errorHandler);

describe('AuthController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Default mock implementations
    authService.validatePassword = jest.fn();
    authService.generateAccessToken = jest.fn();
    authService.generateRefreshToken = jest.fn();
    authService.validateToken = jest.fn();
    authService.hashPassword = jest.fn();
    authService.generate2FASecret = jest.fn();
    authService.generate2FAQRCode = jest.fn();
    authService.validate2FAToken = jest.fn();
    authService.logAuthEvent = jest.fn();
    authService.calculateTokenExpiry = jest.fn();
  });

  describe('POST /auth/login', () => {
    const validLoginData = {
      email: 'test@example.com',
      password: 'TestPassword123!',
      tenantId: 'test-tenant'
    };

    beforeEach(() => {
      jest.clearAllMocks();
      
      // Create mock query builders for this test
      mockTenantsQuery = {
        where: jest.fn().mockReturnThis(),
        first: jest.fn().mockResolvedValue({
          id: 'test-tenant',
          name: 'Test Company',
          status: 'active'
        })
      };
      
      mockUsersQuery = {
        where: jest.fn().mockReturnThis(),
        first: jest.fn().mockResolvedValue({
          id: 'test-user-id',
          email: 'test@example.com',
          password_hash: 'hashed-password',
          role: 'employee',
          is_active: true,
          failed_login_attempts: 0,
          locked_until: null,
          two_factor_enabled: false,
          two_factor_secret: null
        }),
        update: jest.fn().mockResolvedValue([])
      };
      
      // Setup table mocks
      mockMainDb.mockImplementation((table) => {
        if (table === 'tenants') return mockTenantsQuery;
        return createMockQueryBuilder();
      });
      
      mockTenantDb.mockImplementation((table) => {
        if (table === 'users') return mockUsersQuery;
        return createMockQueryBuilder();
      });
      
      authService.validatePassword.mockResolvedValue(true);
      authService.generateAccessToken.mockReturnValue('access-token');
      authService.generateRefreshToken.mockReturnValue('refresh-token');
      authService.calculateTokenExpiry.mockReturnValue(new Date());
      authService.logAuthEvent.mockImplementation(() => {});
    });

    test('should login successfully with valid credentials', async () => {
      const response = await request(app)
        .post('/auth/login')
        .send(validLoginData);

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('success');
      expect(response.body.data.user).toBeDefined();
      expect(response.body.data.tokens).toBeDefined();
      expect(response.body.data.tokens.accessToken).toBe('access-token');
      expect(response.body.data.tokens.refreshToken).toBe('refresh-token');
      expect(response.body.data.tenant.id).toBe('test-tenant');
      
      expect(authService.validatePassword).toHaveBeenCalledWith('TestPassword123!', 'hashed-password');
      expect(authService.generateAccessToken).toHaveBeenCalled();
      expect(authService.generateRefreshToken).toHaveBeenCalled();
    });

    test('should require email, password, and tenantId', async () => {
      const response = await request(app)
        .post('/auth/login')
        .send({ email: 'test@example.com' });

      expect(response.status).toBe(400);
      expect(response.body.status).toBe('fail');
      expect(response.body.message).toContain('Email, password, and tenant ID are required');
    });

    test('should reject invalid tenant', async () => {
      mockTenantsQuery.first.mockResolvedValue(null);

      const response = await request(app)
        .post('/auth/login')
        .send(validLoginData);

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('Invalid tenant or tenant is inactive');
      expect(authService.logAuthEvent).toHaveBeenCalledWith(
        'INVALID_TENANT',
        null,
        expect.objectContaining({ email: 'test@example.com', tenantId: 'test-tenant' }),
        expect.any(Object)
      );
    });

    test('should reject non-existent user', async () => {
      mockUsersQuery.first.mockResolvedValue(null);

      const response = await request(app)
        .post('/auth/login')
        .send(validLoginData);

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('Invalid email or password');
      expect(authService.logAuthEvent).toHaveBeenCalledWith(
        'USER_NOT_FOUND',
        null,
        expect.objectContaining({ email: 'test@example.com' }),
        expect.any(Object)
      );
    });

    test('should reject locked account', async () => {
      const lockedUser = {
        id: 'test-user-id',
        email: 'test@example.com',
        locked_until: new Date(Date.now() + 30 * 60 * 1000), // 30 minutes in future
        is_active: true
      };
      
mockUsersQuery.first.mockResolvedValue(lockedUser);

      const response = await request(app)
        .post('/auth/login')
        .send(validLoginData);

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('Account is locked');
      expect(authService.logAuthEvent).toHaveBeenCalledWith(
        'ACCOUNT_LOCKED',
        lockedUser,
        expect.objectContaining({ lockedUntil: lockedUser.locked_until }),
        expect.any(Object)
      );
    });

    test('should reject invalid password and increment failed attempts', async () => {
      const user = {
        id: 'test-user-id',
        email: 'test@example.com',
        password_hash: 'hashed-password',
        failed_login_attempts: 2,
        is_active: true
      };
      
mockUsersQuery.first.mockResolvedValue(user);
      authService.validatePassword.mockResolvedValue(false);

      const response = await request(app)
        .post('/auth/login')
        .send(validLoginData);

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('Invalid email or password');
      
expect(mockUsersQuery.update).toHaveBeenCalledWith({
        failed_login_attempts: 3
      });
      
      expect(authService.logAuthEvent).toHaveBeenCalledWith(
        'FAILED_LOGIN',
        user,
        expect.objectContaining({ failedAttempts: 3 }),
        expect.any(Object)
      );
    });

    test('should lock account after max failed attempts', async () => {
      const user = {
        id: 'test-user-id',
        email: 'test@example.com',
        password_hash: 'hashed-password',
        failed_login_attempts: 4,
        is_active: true
      };
      
mockUsersQuery.first.mockResolvedValue(user);
      authService.validatePassword.mockResolvedValue(false);

      const response = await request(app)
        .post('/auth/login')
        .send(validLoginData);

      expect(response.status).toBe(401);
      
expect(mockUsersQuery.update).toHaveBeenCalledWith(
        expect.objectContaining({
          failed_login_attempts: 5,
          locked_until: expect.any(Date)
        })
      );
    });

    test('should require 2FA token when enabled', async () => {
      const userWith2FA = {
        id: 'test-user-id',
        email: 'test@example.com',
        password_hash: 'hashed-password',
        role: 'employee',
        is_active: true,
        failed_login_attempts: 0,
        two_factor_enabled: true,
        two_factor_secret: '2fa-secret'
      };
      
mockUsersQuery.first.mockResolvedValue(userWith2FA);

      const response = await request(app)
        .post('/auth/login')
        .send(validLoginData);

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Two-factor authentication token required');
    });

    test('should validate 2FA token when provided', async () => {
      const userWith2FA = {
        id: 'test-user-id',
        email: 'test@example.com',
        password_hash: 'hashed-password',
        role: 'employee',
        is_active: true,
        failed_login_attempts: 0,
        two_factor_enabled: true,
        two_factor_secret: '2fa-secret'
      };
      
mockUsersQuery.first.mockResolvedValue(userWith2FA);
      authService.validate2FAToken.mockReturnValue(true);

      const response = await request(app)
        .post('/auth/login')
        .send({
          ...validLoginData,
          twoFactorToken: '123456'
        });

      expect(response.status).toBe(200);
      expect(authService.validate2FAToken).toHaveBeenCalledWith('123456', '2fa-secret');
    });

    test('should reject invalid 2FA token', async () => {
      const userWith2FA = {
        id: 'test-user-id',
        email: 'test@example.com',
        password_hash: 'hashed-password',
        role: 'employee',
        is_active: true,
        failed_login_attempts: 0,
        two_factor_enabled: true,
        two_factor_secret: '2fa-secret'
      };
      
mockUsersQuery.first.mockResolvedValue(userWith2FA);
      authService.validate2FAToken.mockReturnValue(false);

      const response = await request(app)
        .post('/auth/login')
        .send({
          ...validLoginData,
          twoFactorToken: '999999'
        });

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('Invalid two-factor authentication token');
    });
  });

  describe('POST /auth/register', () => {
    const validRegisterData = {
      email: 'newuser@example.com',
      password: 'NewPassword123!',
      firstName: 'John',
      lastName: 'Doe',
      role: 'employee',
      employeeId: 'EMP001'
    };

beforeEach(() => {
      // Users table builder
      mockUsersQuery = createMockQueryBuilder();
      mockUsersQuery.where.mockReturnValue(mockUsersQuery);
      mockUsersQuery.first.mockResolvedValue(null); // No existing user
      mockUsersQuery.insert.mockReturnValue(mockUsersQuery);
      mockUsersQuery.returning.mockResolvedValue([
        {
          id: 'new-user-id',
          email: 'newuser@example.com',
          role: 'employee',
          employee_id: 'EMP001',
          is_active: true,
          created_at: new Date()
        }
      ]);

      // Employees table builder
      mockEmployeesQuery = createMockQueryBuilder();
      mockEmployeesQuery.insert.mockReturnValue(mockEmployeesQuery);
      mockEmployeesQuery.returning.mockResolvedValue([{ id: 'emp-1' }]);

      // Map tenantDb tables
      mockTenantDb.mockImplementation((table) => {
        if (table === 'users') return mockUsersQuery;
        if (table === 'employees') return mockEmployeesQuery;
        return createMockQueryBuilder();
      });
      
      authService.hashPassword.mockResolvedValue('hashed-password');
      authService.logAuthEvent.mockImplementation(() => {});
    });
    test('should register new user successfully', async () => {
      const response = await request(app)
        .post('/auth/register')
        .send(validRegisterData);

      expect(response.status).toBe(201);
      expect(response.body.status).toBe('success');
      expect(response.body.data.user).toBeDefined();
      expect(response.body.data.user.email).toBe('newuser@example.com');
      
      expect(authService.hashPassword).toHaveBeenCalledWith('NewPassword123!');
expect(mockUsersQuery.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'newuser@example.com',
          password_hash: 'hashed-password',
          role: 'employee',
          employee_id: 'EMP001'
        })
      );
    });

    test('should require all mandatory fields', async () => {
      const response = await request(app)
        .post('/auth/register')
        .send({
          email: 'newuser@example.com'
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Email, password, first name, and last name are required');
    });

    test('should validate email format', async () => {
      const response = await request(app)
        .post('/auth/register')
        .send({
          ...validRegisterData,
          email: 'invalid-email'
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Invalid email format');
    });

    test('should enforce password length', async () => {
      const response = await request(app)
        .post('/auth/register')
        .send({
          ...validRegisterData,
          password: 'short'
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Password must be at least 8 characters long');
    });

    test('should reject duplicate email', async () => {
mockUsersQuery.first.mockResolvedValue({
        id: 'existing-user',
        email: 'newuser@example.com'
      });

      const response = await request(app)
        .post('/auth/register')
        .send(validRegisterData);

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Email already exists');
    });

    test('should reject duplicate employee ID', async () => {
mockUsersQuery.first
        .mockResolvedValueOnce(null) // Email check passes
        .mockResolvedValueOnce({ id: 'existing-employee', employee_id: 'EMP001' }); // Employee ID check fails

      const response = await request(app)
        .post('/auth/register')
        .send(validRegisterData);

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Employee ID already exists');
    });

    test('should create employee record for employee role', async () => {
      const response = await request(app)
        .post('/auth/register')
        .send(validRegisterData);

      expect(response.status).toBe(201);
      
// Should call insert twice: once for user, once for employee
      expect(mockUsersQuery.insert).toHaveBeenCalledTimes(1);
      expect(mockEmployeesQuery.insert).toHaveBeenCalledTimes(1);
      expect(mockEmployeesQuery.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          employee_number: 'EMP001',
          first_name: 'John',
          last_name: 'Doe',
          email_work: 'newuser@example.com'
        })
      );
    });
  });

describe('POST /auth/refresh', () => {
    beforeEach(() => {
      authService.validateToken.mockReturnValue({
        userId: 'test-user-id',
        tenantId: 'test-tenant'
      });

      // users builder
      mockUsersQuery = createMockQueryBuilder();
      mockUsersQuery.where.mockReturnValue(mockUsersQuery);
      mockUsersQuery.first.mockResolvedValue({
        id: 'test-user-id',
        email: 'test@example.com',
        role: 'employee',
        is_active: true
      });

      // tenants builder
      mockTenantsQuery = createMockQueryBuilder();
      mockTenantsQuery.where.mockReturnValue(mockTenantsQuery);
      mockTenantsQuery.first.mockResolvedValue({
        id: 'test-tenant',
        name: 'Test Company',
        status: 'active'
      });

      // map db calls
      mockTenantDb.mockImplementation((table) => {
        if (table === 'users') return mockUsersQuery;
        return createMockQueryBuilder();
      });
      mockMainDb.mockImplementation((table) => {
        if (table === 'tenants') return mockTenantsQuery;
        return createMockQueryBuilder();
      });
      
      authService.generateAccessToken.mockReturnValue('new-access-token');
      authService.calculateTokenExpiry.mockReturnValue(new Date());
    });

    test('should refresh token successfully', async () => {
      const response = await request(app)
        .post('/auth/refresh')
        .send({ refreshToken: 'valid-refresh-token' });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('success');
      expect(response.body.data.accessToken).toBe('new-access-token');
      
      expect(authService.validateToken).toHaveBeenCalledWith('valid-refresh-token', 'refresh');
      expect(authService.generateAccessToken).toHaveBeenCalled();
    });

    test('should require refresh token', async () => {
      const response = await request(app)
        .post('/auth/refresh')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Refresh token is required');
    });

    test('should reject invalid refresh token', async () => {
      authService.validateToken.mockImplementation(() => {
        throw new AuthenticationError('Invalid token');
      });

      const response = await request(app)
        .post('/auth/refresh')
        .send({ refreshToken: 'invalid-token' });

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('Invalid token');
    });

    test('should reject if user no longer exists', async () => {
mockUsersQuery.first.mockResolvedValue(null);

      const response = await request(app)
        .post('/auth/refresh')
        .send({ refreshToken: 'valid-refresh-token' });

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('User not found or inactive');
    });
  });

describe('GET /auth/profile', () => {
    beforeEach(() => {
      mockUsersQuery = createMockQueryBuilder();
      mockUsersQuery.leftJoin.mockReturnValue(mockUsersQuery);
      mockUsersQuery.select.mockReturnValue(mockUsersQuery);
      mockUsersQuery.where.mockReturnValue(mockUsersQuery);
      mockUsersQuery.first.mockResolvedValue({
        id: 'test-user-id',
        email: 'test@example.com',
        role: 'employee',
        employee_id: 'EMP001',
        last_login: new Date(),
        two_factor_enabled: false,
        first_name: 'John',
        last_name: 'Doe',
        phone_primary: '+1234567890'
      });

      mockTenantDb.mockImplementation((table) => {
        if (table === 'users') return mockUsersQuery;
        return createMockQueryBuilder();
      });
    });

    test('should return user profile successfully', async () => {
      const response = await request(app)
        .get('/auth/profile');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('success');
      expect(response.body.data.user).toBeDefined();
      expect(response.body.data.user.email).toBe('test@example.com');
    });

    test('should handle non-existent user', async () => {
mockUsersQuery.first.mockResolvedValue(null);

      const response = await request(app)
        .get('/auth/profile');

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('User not found');
    });
  });

describe('PUT /auth/profile', () => {
    beforeEach(() => {
      // Employees builder for profile fields
      mockEmployeesQuery = createMockQueryBuilder();
      mockEmployeesQuery.where.mockReturnValue(mockEmployeesQuery);
      mockEmployeesQuery.update.mockResolvedValue([]);

      // Users builder for password updates
      mockUsersQuery = createMockQueryBuilder();
      mockUsersQuery.where.mockReturnValue(mockUsersQuery);
      mockUsersQuery.first.mockResolvedValue(undefined);
      mockUsersQuery.update.mockResolvedValue([]);

      mockTenantDb.mockImplementation((table) => {
        if (table === 'employees') return mockEmployeesQuery;
        if (table === 'users') return mockUsersQuery;
        return createMockQueryBuilder();
      });

      authService.hashPassword.mockResolvedValue('new-hashed-password');
    });

    test('should update profile without password change', async () => {
      const response = await request(app)
        .put('/auth/profile')
        .send({
          firstName: 'Jane',
          lastName: 'Smith',
          phone: '+0987654321'
        });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('success');
      expect(response.body.message).toContain('Profile updated successfully');
      
expect(mockEmployeesQuery.update).toHaveBeenCalledWith(
        expect.objectContaining({
          first_name: 'Jane',
          last_name: 'Smith',
          phone_primary: '+0987654321'
        })
      );
    });

    test('should update password when provided', async () => {
      const user = {
        id: 'test-user-id',
        password_hash: 'old-hashed-password'
      };
      
mockUsersQuery.first.mockResolvedValue(user);
      authService.validatePassword.mockResolvedValue(true);

      const response = await request(app)
        .put('/auth/profile')
        .send({
          currentPassword: 'OldPassword123!',
          newPassword: 'NewPassword123!'
        });

      expect(response.status).toBe(200);
      expect(authService.validatePassword).toHaveBeenCalledWith('OldPassword123!', 'old-hashed-password');
      expect(authService.hashPassword).toHaveBeenCalledWith('NewPassword123!');
    });

    test('should require current password for password change', async () => {
      const response = await request(app)
        .put('/auth/profile')
        .send({
          newPassword: 'NewPassword123!'
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Current password is required to set new password');
    });

    test('should validate current password', async () => {
      const user = {
        id: 'test-user-id',
        password_hash: 'old-hashed-password'
      };
      
      mockUsersQuery.first.mockResolvedValue(user);
      authService.validatePassword.mockResolvedValue(false);

      const response = await request(app)
        .put('/auth/profile')
        .send({
          currentPassword: 'WrongPassword123!',
          newPassword: 'NewPassword123!'
        });

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('Current password is incorrect');
    });
  });

describe('2FA Operations', () => {
    describe('POST /auth/2fa/setup', () => {
      beforeEach(() => {
        // tenants builder for mainDb
        mockTenantsQuery = createMockQueryBuilder();
        mockTenantsQuery.where.mockReturnValue(mockTenantsQuery);
        mockTenantsQuery.first.mockResolvedValue({
          id: 'test-tenant',
          name: 'Test Company'
        });

        // users builder for tenantDb
        mockUsersQuery = createMockQueryBuilder();
        mockUsersQuery.where.mockReturnValue(mockUsersQuery);
        mockUsersQuery.update.mockResolvedValue([]);

        mockMainDb.mockImplementation((table) => {
          if (table === 'tenants') return mockTenantsQuery;
          return createMockQueryBuilder();
        });
        mockTenantDb.mockImplementation((table) => {
          if (table === 'users') return mockUsersQuery;
          return createMockQueryBuilder();
        });
        
        authService.generate2FASecret.mockReturnValue({
          secret: '2fa-secret',
          otpauthUrl: 'otpauth://totp/Test%20Company%20(test@example.com)?secret=2fa-secret&issuer=Rapsody%20Payroll%20System'
        });
        
        authService.generate2FAQRCode.mockResolvedValue('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...');
      });

      test('should setup 2FA successfully', async () => {
        const response = await request(app)
          .post('/auth/2fa/setup');

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('success');
        expect(response.body.data.secret).toBe('2fa-secret');
        expect(response.body.data.qrCode).toContain('data:image/png;base64,');
        
        expect(authService.generate2FASecret).toHaveBeenCalledWith('test@example.com', 'Test Company');
        expect(authService.generate2FAQRCode).toHaveBeenCalled();
expect(mockUsersQuery.update).toHaveBeenCalledWith({ two_factor_secret: '2fa-secret' });
      });
    });

describe('POST /auth/2fa/verify', () => {
      beforeEach(() => {
        mockUsersQuery = createMockQueryBuilder();
mockUsersQuery.first.mockResolvedValue({
          id: 'test-user-id',
          two_factor_secret: '2fa-secret'
        });
        mockUsersQuery.update.mockResolvedValue([]);
        
        mockTenantDb.mockImplementation((table) => {
          if (table === 'users') return mockUsersQuery;
          return createMockQueryBuilder();
        });

        authService.validate2FAToken.mockReturnValue(true);
      });

      test('should verify and enable 2FA successfully', async () => {
        const response = await request(app)
          .post('/auth/2fa/verify')
          .send({ token: '123456' });

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('success');
        expect(response.body.message).toContain('2FA enabled successfully');
        
        expect(authService.validate2FAToken).toHaveBeenCalledWith('123456', '2fa-secret');
expect(mockUsersQuery.update).toHaveBeenCalledWith({ two_factor_enabled: true });
      });

      test('should require token', async () => {
        const response = await request(app)
          .post('/auth/2fa/verify')
          .send({});

        expect(response.status).toBe(400);
        expect(response.body.message).toContain('2FA token is required');
      });

      test('should require setup before verification', async () => {
mockUsersQuery.first.mockResolvedValue({
          id: 'test-user-id',
          two_factor_secret: null
        });

        const response = await request(app)
          .post('/auth/2fa/verify')
          .send({ token: '123456' });

        expect(response.status).toBe(400);
        expect(response.body.message).toContain('2FA setup not initiated');
      });

      test('should reject invalid token', async () => {
        authService.validate2FAToken.mockReturnValue(false);

        const response = await request(app)
          .post('/auth/2fa/verify')
          .send({ token: '999999' });

        expect(response.status).toBe(400);
        expect(response.body.message).toContain('Invalid 2FA token');
      });
    });

describe('POST /auth/2fa/disable', () => {
      beforeEach(() => {
        mockUsersQuery = createMockQueryBuilder();
mockUsersQuery.first.mockResolvedValue({
          id: 'test-user-id',
          password_hash: 'hashed-password',
          two_factor_enabled: true,
          two_factor_secret: '2fa-secret'
        });
        mockUsersQuery.update.mockResolvedValue([]);

        mockTenantDb.mockImplementation((table) => {
          if (table === 'users') return mockUsersQuery;
          return createMockQueryBuilder();
        });

        authService.validatePassword.mockResolvedValue(true);
        authService.validate2FAToken.mockReturnValue(true);
      });

      test('should disable 2FA successfully', async () => {
        const response = await request(app)
          .post('/auth/2fa/disable')
          .send({
            password: 'TestPassword123!',
            token: '123456'
          });

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('success');
        expect(response.body.message).toContain('2FA disabled successfully');
        
        expect(authService.validatePassword).toHaveBeenCalledWith('TestPassword123!', 'hashed-password');
        expect(authService.validate2FAToken).toHaveBeenCalledWith('123456', '2fa-secret');
expect(mockUsersQuery.update).toHaveBeenCalledWith({
          two_factor_enabled: false,
          two_factor_secret: null
        });
      });

      test('should require password', async () => {
        const response = await request(app)
          .post('/auth/2fa/disable')
          .send({ token: '123456' });

        expect(response.status).toBe(400);
        expect(response.body.message).toContain('Password is required to disable 2FA');
      });

      test('should validate password', async () => {
        authService.validatePassword.mockResolvedValue(false);

        const response = await request(app)
          .post('/auth/2fa/disable')
          .send({
            password: 'WrongPassword123!',
            token: '123456'
          });

        expect(response.status).toBe(401);
        expect(response.body.message).toContain('Invalid password');
      });

      test('should require 2FA token when enabled', async () => {
        const response = await request(app)
          .post('/auth/2fa/disable')
          .send({ password: 'TestPassword123!' });

        expect(response.status).toBe(400);
        expect(response.body.message).toContain('2FA token is required');
      });

      test('should work without token when 2FA is not enabled', async () => {
mockUsersQuery.first.mockResolvedValue({
          id: 'test-user-id',
          password_hash: 'hashed-password',
          two_factor_enabled: false,
          two_factor_secret: null
        });

        const response = await request(app)
          .post('/auth/2fa/disable')
          .send({ password: 'TestPassword123!' });

        expect(response.status).toBe(200);
        expect(authService.validate2FAToken).not.toHaveBeenCalled();
      });
    });
  });

  describe('POST /auth/logout', () => {
    test('should logout successfully', async () => {
      const response = await request(app)
        .post('/auth/logout');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('success');
      expect(response.body.message).toContain('Logged out successfully');
      
      expect(authService.logAuthEvent).toHaveBeenCalledWith(
        'USER_LOGOUT',
        expect.objectContaining({ id: 'test-user-id' }),
        expect.any(Object),
        expect.any(Object)
      );
    });
  });

  describe('Error Handling', () => {
test('should handle database errors gracefully', async () => {
      mockTenantsQuery = createMockQueryBuilder();
      mockTenantsQuery.where.mockReturnValue(mockTenantsQuery);
      mockTenantsQuery.first.mockRejectedValue(new Error('Database connection failed'));
      mockMainDb.mockImplementation((table) => {
        if (table === 'tenants') return mockTenantsQuery;
        return createMockQueryBuilder();
      });

      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!',
          tenantId: 'test-tenant'
        });

      expect(response.status).toBe(500);
    });

test('should handle auth service errors', async () => {
      mockTenantsQuery = createMockQueryBuilder();
      mockTenantsQuery.where.mockReturnValue(mockTenantsQuery);
      mockTenantsQuery.first.mockResolvedValue({
        id: 'test-tenant',
        name: 'Test Company',
        status: 'active'
      });
      mockMainDb.mockImplementation((table) => {
        if (table === 'tenants') return mockTenantsQuery;
        return createMockQueryBuilder();
      });
      
      mockUsersQuery = createMockQueryBuilder();
      mockUsersQuery.where.mockReturnValue(mockUsersQuery);
      mockUsersQuery.first.mockResolvedValue({
        id: 'test-user-id',
        email: 'test@example.com',
        password_hash: 'hashed-password',
        is_active: true
      });
      mockTenantDb.mockImplementation((table) => {
        if (table === 'users') return mockUsersQuery;
        return createMockQueryBuilder();
      });
      
      authService.validatePassword.mockRejectedValue(new Error('Bcrypt error'));

      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!',
          tenantId: 'test-tenant'
        });

      expect(response.status).toBe(500);
    });
  });
});
