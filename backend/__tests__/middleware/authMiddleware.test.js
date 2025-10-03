/**
 * Authentication Middleware Test Suite
 * Tests JWT validation, role-based access control, and rate limiting
 */

const {
  authMiddleware,
  optionalAuthMiddleware,
  requireRole,
  requirePermission,
  requireAdmin,
  requireHRManager,
  requirePayrollAccess,
  requireSupervisor,
  requireSelfOrManager,
  authRateLimit
} = require('../../src/middleware/authMiddleware');
const authService = require('../../src/services/authService');
const { AuthenticationError, AuthorizationError } = require('../../src/middleware/errorHandler');

// Mock dependencies
jest.mock('../../src/services/authService');
jest.mock('../../src/utils/logger', () => ({
  auditLog: jest.fn(),
  securityLog: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  error: jest.fn()
}));

describe('AuthMiddleware', () => {
  let mockReq, mockRes, mockNext;

  beforeEach(() => {
    mockReq = {
      ip: '127.0.0.1',
      originalUrl: '/test',
      method: 'GET',
      headers: {},
      get: jest.fn(() => 'test-user-agent'),
      user: null,
      params: {},
      body: {}
    };
    
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    
    mockNext = jest.fn();

    // Reset mocks
    jest.clearAllMocks();
    
    // Default mock implementations
    authService.extractTokenFromHeader = jest.fn();
    authService.validateToken = jest.fn();
  });

  describe('authMiddleware', () => {
    const mockUser = {
      id: 'test-user-id',
      email: 'test@example.com',
      role: 'employee',
      tenantId: 'test-tenant'
    };

    const mockDecodedToken = {
      userId: 'test-user-id',
      email: 'test@example.com',
      role: 'employee',
      tenantId: 'test-tenant'
    };

    test('should authenticate valid token successfully', async () => {
      authService.extractTokenFromHeader.mockReturnValue('valid-token');
      authService.validateToken.mockReturnValue(mockDecodedToken);

      await authMiddleware(mockReq, mockRes, mockNext);

      expect(authService.extractTokenFromHeader).toHaveBeenCalledWith(mockReq);
      expect(authService.validateToken).toHaveBeenCalledWith('valid-token', 'access');
      expect(mockReq.user).toEqual(mockUser);
      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should reject request without token', async () => {
      authService.extractTokenFromHeader.mockReturnValue(null);

      await authMiddleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Authentication token required',
          statusCode: 401
        })
      );
    });

    test('should reject invalid token', async () => {
      authService.extractTokenFromHeader.mockReturnValue('invalid-token');
      authService.validateToken.mockImplementation(() => {
        throw new AuthenticationError('Invalid token');
      });

      await authMiddleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Invalid token',
          statusCode: 401
        })
      );
    });

    test('should reject expired token', async () => {
      authService.extractTokenFromHeader.mockReturnValue('expired-token');
      authService.validateToken.mockImplementation(() => {
        throw new AuthenticationError('Token has expired');
      });

      await authMiddleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Token has expired',
          statusCode: 401
        })
      );
    });

    test('should handle unexpected errors', async () => {
      authService.extractTokenFromHeader.mockImplementation(() => {
        throw new Error('Unexpected error');
      });

      await authMiddleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Unexpected error'
        })
      );
    });

    test('should attach user info to request', async () => {
      authService.extractTokenFromHeader.mockReturnValue('valid-token');
      authService.validateToken.mockReturnValue(mockDecodedToken);

      await authMiddleware(mockReq, mockRes, mockNext);

      expect(mockReq.user).toEqual({
        id: 'test-user-id',
        email: 'test@example.com',
        role: 'employee',
        tenantId: 'test-tenant'
      });
    });
  });

  describe('optionalAuthMiddleware', () => {
    test('should authenticate when valid token is provided', async () => {
      const mockDecodedToken = {
        userId: 'test-user-id',
        email: 'test@example.com',
        role: 'employee',
        tenantId: 'test-tenant'
      };

      authService.extractTokenFromHeader.mockReturnValue('valid-token');
      authService.validateToken.mockReturnValue(mockDecodedToken);

      await optionalAuthMiddleware(mockReq, mockRes, mockNext);

      expect(mockReq.user).toBeDefined();
      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should continue without authentication when no token provided', async () => {
      authService.extractTokenFromHeader.mockReturnValue(null);

      await optionalAuthMiddleware(mockReq, mockRes, mockNext);

      expect(mockReq.user).toBeFalsy();
      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should continue when invalid token provided', async () => {
      authService.extractTokenFromHeader.mockReturnValue('invalid-token');
      authService.validateToken.mockImplementation(() => {
        throw new AuthenticationError('Invalid token');
      });

      await optionalAuthMiddleware(mockReq, mockRes, mockNext);

      expect(mockReq.user).toBeFalsy();
      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should handle unexpected errors', async () => {
      authService.extractTokenFromHeader.mockImplementation(() => {
        throw new Error('Unexpected error');
      });

      await optionalAuthMiddleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Unexpected error'
        })
      );
    });
  });

  describe('requireRole', () => {
    beforeEach(() => {
      mockReq.user = {
        id: 'test-user-id',
        email: 'test@example.com',
        role: 'employee',
        tenantId: 'test-tenant'
      };
    });

    test('should allow access with correct role', () => {
      const middleware = requireRole('employee');

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should allow access with one of multiple allowed roles', () => {
      mockReq.user.role = 'hr_manager';
      const middleware = requireRole(['admin', 'hr_manager']);

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should deny access with incorrect role', () => {
      const middleware = requireRole('admin');

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Access denied. Required role: admin',
          statusCode: 403
        })
      );
    });

    test('should deny access when user not authenticated', () => {
      mockReq.user = null;
      const middleware = requireRole('employee');

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Authentication required for role check',
          statusCode: 401
        })
      );
    });

    test('should handle array of roles correctly', () => {
      const middleware = requireRole(['admin', 'hr_manager', 'payroll_officer']);

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Access denied. Required role: admin or hr_manager or payroll_officer'
        })
      );
    });
  });

  describe('requirePermission', () => {
    beforeEach(() => {
      mockReq.user = {
        id: 'test-user-id',
        email: 'test@example.com',
        role: 'employee',
        tenantId: 'test-tenant'
      };
    });

    test('should allow access with correct permission', () => {
      const middleware = requirePermission('read:self');

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should allow admin all permissions', () => {
      mockReq.user.role = 'admin';
      const middleware = requirePermission('delete:all');

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should deny access without permission', () => {
      const middleware = requirePermission('delete:all');

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Access denied. Required permission: delete:all',
          statusCode: 403
        })
      );
    });

    test('should handle multiple permissions', () => {
      mockReq.user.role = 'hr_manager';
      const middleware = requirePermission(['read:employees', 'write:employees']);

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should deny access when user not authenticated', () => {
      mockReq.user = null;
      const middleware = requirePermission('read:self');

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Authentication required for permission check',
          statusCode: 401
        })
      );
    });
  });

  describe('Role-specific middleware', () => {
    beforeEach(() => {
      mockReq.user = {
        id: 'test-user-id',
        email: 'test@example.com',
        role: 'employee',
        tenantId: 'test-tenant'
      };
    });

    describe('requireAdmin', () => {
      test('should allow admin access', () => {
        mockReq.user.role = 'admin';

        requireAdmin(mockReq, mockRes, mockNext);

        expect(mockNext).toHaveBeenCalledWith();
      });

      test('should deny non-admin access', () => {
        requireAdmin(mockReq, mockRes, mockNext);

        expect(mockNext).toHaveBeenCalledWith(
          expect.objectContaining({
            statusCode: 403
          })
        );
      });
    });

    describe('requireHRManager', () => {
      test('should allow admin access', () => {
        mockReq.user.role = 'admin';

        requireHRManager(mockReq, mockRes, mockNext);

        expect(mockNext).toHaveBeenCalledWith();
      });

      test('should allow hr_manager access', () => {
        mockReq.user.role = 'hr_manager';

        requireHRManager(mockReq, mockRes, mockNext);

        expect(mockNext).toHaveBeenCalledWith();
      });

      test('should deny employee access', () => {
        requireHRManager(mockReq, mockRes, mockNext);

        expect(mockNext).toHaveBeenCalledWith(
          expect.objectContaining({
            statusCode: 403
          })
        );
      });
    });

    describe('requirePayrollAccess', () => {
      test('should allow payroll_officer access', () => {
        mockReq.user.role = 'payroll_officer';

        requirePayrollAccess(mockReq, mockRes, mockNext);

        expect(mockNext).toHaveBeenCalledWith();
      });

      test('should allow hr_manager access', () => {
        mockReq.user.role = 'hr_manager';

        requirePayrollAccess(mockReq, mockRes, mockNext);

        expect(mockNext).toHaveBeenCalledWith();
      });

      test('should deny employee access', () => {
        requirePayrollAccess(mockReq, mockRes, mockNext);

        expect(mockNext).toHaveBeenCalledWith(
          expect.objectContaining({
            statusCode: 403
          })
        );
      });
    });

    describe('requireSupervisor', () => {
      test('should allow supervisor access', () => {
        mockReq.user.role = 'supervisor';

        requireSupervisor(mockReq, mockRes, mockNext);

        expect(mockNext).toHaveBeenCalledWith();
      });

      test('should deny employee access', () => {
        requireSupervisor(mockReq, mockRes, mockNext);

        expect(mockNext).toHaveBeenCalledWith(
          expect.objectContaining({
            statusCode: 403
          })
        );
      });
    });
  });

  describe('requireSelfOrManager', () => {
    beforeEach(() => {
      mockReq.user = {
        id: 'test-user-id',
        email: 'test@example.com',
        role: 'employee',
        tenantId: 'test-tenant'
      };
      mockReq.params = { userId: 'test-user-id' };
    });

    test('should allow self access', () => {
      const middleware = requireSelfOrManager();

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should allow manager access to other user', () => {
      mockReq.user.role = 'hr_manager';
      mockReq.params.userId = 'other-user-id';
      const middleware = requireSelfOrManager();

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should deny employee access to other user', () => {
      mockReq.params.userId = 'other-user-id';
      const middleware = requireSelfOrManager();

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Access denied. You can only access your own data.',
          statusCode: 403
        })
      );
    });

    test('should work with custom parameter name', () => {
      mockReq.params = { employeeId: 'test-user-id' };
      const middleware = requireSelfOrManager('employeeId');

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should check body parameter', () => {
      mockReq.params = {};
      mockReq.body = { userId: 'test-user-id' };
      const middleware = requireSelfOrManager();

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should deny access when user not authenticated', () => {
      mockReq.user = null;
      const middleware = requireSelfOrManager();

      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Authentication required',
          statusCode: 401
        })
      );
    });
  });

  describe('authRateLimit', () => {
    let rateLimiter;

    beforeEach(() => {
      // Create a new rate limiter for each test to avoid state pollution
      rateLimiter = authRateLimit(3, 60000); // 3 attempts per minute
    });

    test('should allow requests within limit', () => {
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledTimes(3);
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    test('should block requests exceeding limit', () => {
      // Make 3 allowed requests
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);

      // 4th request should be blocked
      rateLimiter(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(429);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'error',
          code: 'TOO_MANY_ATTEMPTS',
          message: 'Too many authentication attempts. Please try again later.',
          retryAfter: expect.any(Number)
        })
      );
    });

    test('should track attempts per IP', () => {
      const mockReq2 = { ...mockReq, ip: '192.168.1.1' };

      // Make 3 requests from first IP (should all pass)
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);

      // Make 3 requests from second IP (should all pass)
      rateLimiter(mockReq2, mockRes, mockNext);
      rateLimiter(mockReq2, mockRes, mockNext);
      rateLimiter(mockReq2, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledTimes(6);
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    test('should reset window after expiry', (done) => {
      // Use a very short window for testing
      const shortRateLimiter = authRateLimit(1, 10); // 1 attempt per 10ms

      // Make first request (should pass)
      shortRateLimiter(mockReq, mockRes, mockNext);

      // Make second request immediately (should be blocked)
      shortRateLimiter(mockReq, mockRes, mockNext);
      expect(mockRes.status).toHaveBeenCalledWith(429);

      // Wait for window to expire and try again
      setTimeout(() => {
        mockRes.status.mockClear();
        mockRes.json.mockClear();
        
        shortRateLimiter(mockReq, mockRes, mockNext);
        
        expect(mockRes.status).not.toHaveBeenCalled();
        expect(mockNext).toHaveBeenCalledTimes(2);
        done();
      }, 15);
    });

    test('should clean up expired entries', () => {
      const rateLimiterWithCleanup = authRateLimit(1, 10);
      
      // Add entry from different IP
      const mockReq2 = { ...mockReq, ip: '192.168.1.1' };
      rateLimiterWithCleanup(mockReq2, mockRes, mockNext);

      // Wait for expiry and make request from original IP
      setTimeout(() => {
        rateLimiterWithCleanup(mockReq, mockRes, mockNext);
        expect(mockNext).toHaveBeenCalledTimes(2);
      }, 15);
    });

    test('should use custom max attempts and window', () => {
      const customLimiter = authRateLimit(5, 30000); // 5 attempts per 30 seconds

      // Make 5 requests (should all pass)
      for (let i = 0; i < 5; i++) {
        customLimiter(mockReq, mockRes, mockNext);
      }

      // 6th request should be blocked
      customLimiter(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledTimes(5);
      expect(mockRes.status).toHaveBeenCalledWith(429);
    });
  });

  describe('Permission System', () => {
    test('should correctly map admin permissions', () => {
      mockReq.user = {
        id: 'admin-user',
        role: 'admin',
        email: 'admin@example.com'
      };

      const middleware = requirePermission(['read:all', 'write:all', 'delete:all']);
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should correctly map HR manager permissions', () => {
      mockReq.user = {
        id: 'hr-user',
        role: 'hr_manager',
        email: 'hr@example.com'
      };

      const middleware = requirePermission(['read:employees', 'manage:leave']);
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should correctly map payroll officer permissions', () => {
      mockReq.user = {
        id: 'payroll-user',
        role: 'payroll_officer',
        email: 'payroll@example.com'
      };

      const middleware = requirePermission(['process:payroll', 'read:payroll']);
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should correctly map supervisor permissions', () => {
      mockReq.user = {
        id: 'supervisor-user',
        role: 'supervisor',
        email: 'supervisor@example.com'
      };

      const middleware = requirePermission(['approve:leave', 'view:timecard']);
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should correctly map employee permissions', () => {
      mockReq.user = {
        id: 'employee-user',
        role: 'employee',
        email: 'employee@example.com'
      };

      const middleware = requirePermission(['read:self', 'view:payslip']);
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    test('should deny access for unknown role', () => {
      mockReq.user = {
        id: 'unknown-user',
        role: 'unknown_role',
        email: 'unknown@example.com'
      };

      const middleware = requirePermission('read:self');
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 403
        })
      );
    });
  });

  describe('Error Handling', () => {
    test('should handle errors in role middleware', () => {
      // Simulate an error in role checking
      mockReq.user = { role: null }; // Invalid role

      const middleware = requireRole('admin');
      
      expect(() => {
        middleware(mockReq, mockRes, mockNext);
      }).not.toThrow();

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 403
        })
      );
    });

    test('should handle errors in permission middleware', () => {
      mockReq.user = { role: undefined }; // Invalid role

      const middleware = requirePermission('read:self');
      
      expect(() => {
        middleware(mockReq, mockRes, mockNext);
      }).not.toThrow();

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 403
        })
      );
    });

    test('should handle malformed request objects', () => {
      const malformedReq = {
        ip: undefined,
        originalUrl: undefined,
        method: undefined,
        get: jest.fn(() => undefined)
      }; // Missing required properties
      
      expect(() => {
        authMiddleware(malformedReq, mockRes, mockNext);
      }).not.toThrow();
    });
  });
});
