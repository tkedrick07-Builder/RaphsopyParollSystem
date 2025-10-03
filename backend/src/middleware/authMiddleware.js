/**
 * Authentication Middleware for Rapsody Payroll System
 * Protects routes with JWT authentication and role-based access control
 *
 * @author Rapsody Systems
 */

const authService = require('../services/authService');
const { AuthenticationError, AuthorizationError } = require('./errorHandler');
const { auditLog, securityLog, warn } = require('../utils/logger');

/**
 * Main authentication middleware
 * Validates JWT token and attaches user info to request
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const authMiddleware = async (req, res, next) => {
  try {
    // DEV MODE: Bypass authentication
    const DEV_MODE = process.env.NODE_ENV !== 'production'; // Enable in non-production
    
    if (DEV_MODE) {
      // Provide mock user for development
      req.user = {
        id: 'dev-user-id',
        email: 'dev@example.com',
        role: 'admin',
        tenantId: 'tenant-acme',
      };
      console.log('[DEV MODE] Auth bypassed, mock user set');
      return next();
    }
    
    // Original auth logic (disabled in dev mode)
    // Extract token from Authorization header
    const token = authService.extractTokenFromHeader(req);

    if (!token) {
      throw new AuthenticationError('Authentication token required');
    }

    // Validate token
    const decoded = authService.validateToken(token, 'access');

    // Attach user info to request
    req.user = {
      id: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      tenantId: decoded.tenantId,
    };

    // Log successful authentication
    auditLog('USER_AUTHENTICATED', req.user, 'authentication', {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      route: req.originalUrl,
      method: req.method,
    });

    next();
  } catch (error) {
    // Log authentication failure
    securityLog('AUTHENTICATION_FAILED', null, {
      error: error.message,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      route: req.originalUrl,
      severity: 'medium',
    });

    next(error);
  }
};

/**
 * Optional authentication middleware
 * Validates token if present but doesn't fail if missing
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const optionalAuthMiddleware = async (req, res, next) => {
  try {
    const token = authService.extractTokenFromHeader(req);

    if (token) {
      try {
        const decoded = authService.validateToken(token, 'access');
        req.user = {
          id: decoded.userId,
          email: decoded.email,
          role: decoded.role,
          tenantId: decoded.tenantId,
        };
      } catch (error) {
        // Token is invalid, but we don't fail the request
        warn('Invalid optional auth token', {
          error: error.message,
          ip: req.ip,
          route: req.originalUrl,
        });
      }
    }

    next();
  } catch (error) {
    // Even in optional auth, unexpected errors should be handled
    next(error);
  }
};

/**
 * Role-based authorization middleware
 * Restricts access based on user roles
 *
 * @param {string|Array} allowedRoles - Role(s) allowed to access the route
 * @returns {Function} Middleware function
 */
const requireRole = (allowedRoles) => (req, res, next) => {
  try {
    if (!req.user) {
      throw new AuthenticationError('Authentication required for role check');
    }

    // Convert single role to array for consistent handling
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

    if (!roles.includes(req.user.role)) {
      // Log authorization failure
      securityLog('AUTHORIZATION_FAILED', req.user, {
        requiredRoles: roles,
        userRole: req.user.role,
        route: req.originalUrl,
        ip: req.ip,
        severity: 'medium',
      });

      throw new AuthorizationError(`Access denied. Required role: ${roles.join(' or ')}`);
    }

    // Log successful authorization
    auditLog('USER_AUTHORIZED', req.user, 'authorization', {
      requiredRoles: roles,
      userRole: req.user.role,
      route: req.originalUrl,
      ip: req.ip,
    });

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Permission-based authorization middleware
 * More granular than role-based, checks specific permissions
 *
 * @param {string|Array} requiredPermissions - Permission(s) required
 * @returns {Function} Middleware function
 */
const requirePermission = (requiredPermissions) => (req, res, next) => {
  try {
    if (!req.user) {
      throw new AuthenticationError('Authentication required for permission check');
    }

    // Convert single permission to array
    const permissions = Array.isArray(requiredPermissions)
      ? requiredPermissions
      : [requiredPermissions];

    // Check if user has required permissions
    // This would typically involve a database lookup for user permissions
    // For now, we'll use a role-based permission mapping
    const userPermissions = getUserPermissions(req.user.role);

    const hasPermission = permissions.some((permission) => userPermissions.includes(permission));

    if (!hasPermission) {
      securityLog('PERMISSION_DENIED', req.user, {
        requiredPermissions: permissions,
        userPermissions,
        route: req.originalUrl,
        ip: req.ip,
        severity: 'medium',
      });

      throw new AuthorizationError(`Access denied. Required permission: ${permissions.join(' or ')}`);
    }

    auditLog('PERMISSION_GRANTED', req.user, 'authorization', {
      requiredPermissions: permissions,
      route: req.originalUrl,
      ip: req.ip,
    });

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Admin-only middleware
 * Shorthand for admin role requirement
 */
const requireAdmin = requireRole(['admin']);

/**
 * HR Manager or Admin middleware
 * Common permission level for HR operations
 */
const requireHRManager = requireRole(['admin', 'hr_manager']);

/**
 * Payroll Officer, HR Manager, or Admin middleware
 * Common permission level for payroll operations
 */
const requirePayrollAccess = requireRole(['admin', 'hr_manager', 'payroll_officer']);

/**
 * Supervisor or higher middleware
 * Access for supervisors and management
 */
const requireSupervisor = requireRole(['admin', 'hr_manager', 'payroll_officer', 'supervisor']);

/**
 * Self-access middleware
 * Allows users to access their own data, or managers to access subordinate data
 *
 * @param {string} userIdParam - Parameter name containing the user ID to check
 * @returns {Function} Middleware function
 */
const requireSelfOrManager = (userIdParam = 'userId') => (req, res, next) => {
  try {
    if (!req.user) {
      throw new AuthenticationError('Authentication required');
    }

    const targetUserId = req.params[userIdParam] || req.body[userIdParam];

    // Allow access if user is accessing their own data
    if (req.user.id === targetUserId) {
      return next();
    }

    // Allow access if user has management role
    const managerRoles = ['admin', 'hr_manager', 'payroll_officer', 'supervisor'];
    if (managerRoles.includes(req.user.role)) {
      return next();
    }

    // Deny access
    securityLog('UNAUTHORIZED_ACCESS_ATTEMPT', req.user, {
      targetUserId,
      userRole: req.user.role,
      route: req.originalUrl,
      ip: req.ip,
      severity: 'high',
    });

    throw new AuthorizationError('Access denied. You can only access your own data.');
  } catch (error) {
    next(error);
  }
};

/**
 * Rate limiting middleware for authentication endpoints
 * Prevents brute force attacks
 *
 * @param {number} maxAttempts - Maximum attempts per window
 * @param {number} windowMs - Time window in milliseconds
 * @returns {Function} Middleware function
 */
const authRateLimit = (maxAttempts = 5, windowMs = 15 * 60 * 1000) => {
  const attempts = new Map();

  return (req, res, next) => {
    const key = req.ip;
    const now = Date.now();

    // Clean old entries
    for (const [ip, data] of attempts.entries()) {
      if (now - data.firstAttempt > windowMs) {
        attempts.delete(ip);
      }
    }

    const current = attempts.get(key);

    if (!current) {
      attempts.set(key, { count: 1, firstAttempt: now });
      return next();
    }

    if (now - current.firstAttempt > windowMs) {
      // Window expired, reset
      attempts.set(key, { count: 1, firstAttempt: now });
      return next();
    }

    if (current.count >= maxAttempts) {
      securityLog('BRUTE_FORCE_ATTEMPT', null, {
        ip: req.ip,
        attempts: current.count,
        route: req.originalUrl,
        severity: 'high',
      });

      return res.status(429).json({
        status: 'error',
        code: 'TOO_MANY_ATTEMPTS',
        message: 'Too many authentication attempts. Please try again later.',
        retryAfter: Math.ceil((windowMs - (now - current.firstAttempt)) / 1000),
      });
    }

    current.count++;
    next();
  };
};

/**
 * Get user permissions based on role
 * This is a simplified role-to-permission mapping
 * In a real application, this would likely come from the database
 *
 * @param {string} role - User role
 * @returns {Array} Array of permissions
 */
function getUserPermissions(role) {
  const rolePermissions = {
    admin: [
      'read:all',
      'write:all',
      'delete:all',
      'manage:users',
      'manage:tenants',
      'manage:system',
      'view:reports',
      'process:payroll',
      'manage:employees',
    ],
    hr_manager: [
      'read:employees',
      'write:employees',
      'delete:employees',
      'manage:leave',
      'view:reports',
      'process:payroll',
      'manage:departments',
    ],
    payroll_officer: [
      'read:employees',
      'read:payroll',
      'write:payroll',
      'process:payroll',
      'view:reports',
      'manage:allowances',
      'manage:deductions',
    ],
    supervisor: [
      'read:employees',
      'read:reports',
      'approve:leave',
      'view:timecard',
    ],
    employee: [
      'read:self',
      'update:self',
      'view:payslip',
      'request:leave',
      'view:timecard',
    ],
  };

  return rolePermissions[role] || [];
}

/**
 * Authentication middleware that accepts either access or stream tokens
 */
const authOrStreamMiddleware = async (req, res, next) => {
  try {
    const token = authService.extractTokenFromHeader(req);
    if (!token) {
      throw new AuthenticationError('Authentication token required');
    }
    let decoded;
    try {
      decoded = authService.validateToken(token, 'access');
    } catch (err) {
      decoded = authService.validateToken(token, 'stream');
    }
    req.user = {
      id: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      tenantId: decoded.tenantId,
    };
    auditLog('USER_AUTHENTICATED', req.user, 'authentication', {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      route: req.originalUrl,
      method: req.method,
    });
    next();
  } catch (error) {
    securityLog('AUTHENTICATION_FAILED', null, {
      error: error.message,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      route: req.originalUrl,
      severity: 'medium',
    });
    next(error);
  }
};

module.exports = {
  authMiddleware,
  optionalAuthMiddleware,
  requireRole,
  requirePermission,
  requireAdmin,
  requireHRManager,
  requirePayrollAccess,
  requireSupervisor,
  requireSelfOrManager,
  authRateLimit,
  authOrStreamMiddleware,
};
