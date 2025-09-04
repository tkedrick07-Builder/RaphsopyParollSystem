/**
 * Tenant middleware for multi-tenant architecture
 * Handles tenant isolation and database routing
 * 
 * @author Rapsody Systems
 */

const { getTenantDb } = require('../config/database');
const { AuthenticationError, AuthorizationError } = require('./errorHandler');
const jwt = require('jsonwebtoken');
const { auditLog, securityLog } = require('../utils/logger');

/**
 * Extract tenant information from request
 * Priority: JWT token > subdomain > header > query parameter
 */
const extractTenantInfo = (req) => {
  let tenantId = null;
  let source = null;

  // 1. Try to get from JWT token (highest priority)
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const token = authHeader.substring(7);
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded.tenantId) {
        tenantId = decoded.tenantId;
        source = 'jwt';
      }
    } catch (error) {
      // Token validation will be handled by auth middleware
    }
  }

  // 2. Try to get from subdomain
  if (!tenantId) {
    const host = req.get('host');
    if (host) {
      const subdomain = host.split('.')[0];
      // Exclude common subdomains
      if (subdomain && !['www', 'api', 'admin', 'app'].includes(subdomain)) {
        tenantId = subdomain;
        source = 'subdomain';
      }
    }
  }

  // 3. Try to get from X-Tenant-ID header
  if (!tenantId) {
    tenantId = req.headers['x-tenant-id'];
    if (tenantId) {
      source = 'header';
    }
  }

  // 4. Try to get from query parameter (lowest priority)
  if (!tenantId) {
    tenantId = req.query.tenantId || req.query.tenant_id;
    if (tenantId) {
      source = 'query';
    }
  }

  return { tenantId, source };
};

/**
 * Validate tenant exists and is active
 */
const validateTenant = async (tenantId, mainDb) => {
  try {
    const tenant = await mainDb('tenants')
      .where({ id: tenantId, status: 'active' })
      .first();

    if (!tenant) {
      throw new AuthorizationError('Invalid or inactive tenant');
    }

    return tenant;
  } catch (error) {
    if (error instanceof AuthorizationError) {
      throw error;
    }
    throw new Error('Tenant validation failed');
  }
};

/**
 * Check if tenant database exists and is accessible
 */
const validateTenantDatabase = async (tenantId) => {
  try {
    const tenantDb = getTenantDb(tenantId);
    await tenantDb.raw('SELECT 1');
    return tenantDb;
  } catch (error) {
    throw new Error('Tenant database not accessible');
  }
};

/**
 * Main tenant middleware
 */
const tenantMiddleware = async (req, res, next) => {
  try {
    const startTime = Date.now();
    
    // Extract tenant information
    const { tenantId, source } = extractTenantInfo(req);

    if (!tenantId) {
      securityLog('MISSING_TENANT', req.user, {
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        url: req.originalUrl,
        severity: 'high',
      });
      
      throw new AuthorizationError('Tenant identification required');
    }

    // Validate tenant format (alphanumeric, 3-50 characters)
    if (!/^[a-zA-Z0-9_-]{3,50}$/.test(tenantId)) {
      securityLog('INVALID_TENANT_FORMAT', req.user, {
        tenantId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        severity: 'medium',
      });
      
      throw new AuthorizationError('Invalid tenant format');
    }

    // For routes that don't require tenant validation (like auth routes)
    if (req.skipTenantValidation) {
      req.tenantId = tenantId;
      req.tenantSource = source;
      return next();
    }

    // Get main database connection
    const mainDb = require('../config/database').db;

    // Validate tenant exists and is active
    const tenant = await validateTenant(tenantId, mainDb);

    // Get tenant database connection
    const tenantDb = await validateTenantDatabase(tenantId);

    // Check if user belongs to this tenant (if user is authenticated)
    if (req.user && req.user.tenantId && req.user.tenantId !== tenantId) {
      securityLog('TENANT_MISMATCH', req.user, {
        requestedTenant: tenantId,
        userTenant: req.user.tenantId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        severity: 'high',
      });
      
      throw new AuthorizationError('Access denied for this tenant');
    }

    // Attach tenant information to request
    req.tenant = tenant;
    req.tenantId = tenantId;
    req.tenantDb = tenantDb;
    req.tenantSource = source;

    // Log tenant access for audit
    auditLog('TENANT_ACCESS', req.user, 'tenant', {
      tenantId,
      source,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      url: req.originalUrl,
      method: req.method,
    });

    // Performance monitoring
    const duration = Date.now() - startTime;
    if (duration > 1000) { // Log slow tenant resolution
      require('../utils/logger').warn('SLOW_TENANT_RESOLUTION', {
        tenantId,
        duration: `${duration}ms`,
        source,
      });
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Middleware to skip tenant validation for specific routes
 */
const skipTenantValidation = (req, res, next) => {
  req.skipTenantValidation = true;
  next();
};

/**
 * Middleware to require specific tenant permissions
 */
const requireTenantPermission = (permission) => {
  return async (req, res, next) => {
    try {
      if (!req.tenant) {
        throw new AuthorizationError('Tenant context required');
      }

      // Check if user has permission in this tenant
      if (req.user && req.user.permissions) {
        const hasPermission = req.user.permissions.some(perm => 
          perm.tenant_id === req.tenant.id && perm.permission === permission
        );

        if (!hasPermission) {
          securityLog('PERMISSION_DENIED', req.user, {
            permission,
            tenantId: req.tenant.id,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            severity: 'medium',
          });
          
          throw new AuthorizationError(`Permission required: ${permission}`);
        }
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

/**
 * Middleware to check tenant status (active, suspended, etc.)
 */
const requireTenantStatus = (requiredStatus = 'active') => {
  return (req, res, next) => {
    try {
      if (!req.tenant) {
        throw new AuthorizationError('Tenant context required');
      }

      if (req.tenant.status !== requiredStatus) {
        securityLog('INACTIVE_TENANT_ACCESS', req.user, {
          tenantId: req.tenant.id,
          currentStatus: req.tenant.status,
          requiredStatus,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          severity: 'high',
        });
        
        throw new AuthorizationError(`Tenant must be ${requiredStatus}`);
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

module.exports = {
  tenantMiddleware,
  skipTenantValidation,
  requireTenantPermission,
  requireTenantStatus,
  extractTenantInfo,
};
