/**
 * Database configuration for Rapsody Payroll System
 * Supports multi-tenant architecture with tenant-specific database routing
 *
 * @author Rapsody Systems
 */

const knex = require('knex');
const path = require('path');
const logger = require('../utils/logger');

// Resolve migrations and seeds directories relative to backend root
const MIGRATIONS_DIR = path.resolve(__dirname, '../../database/migrations');
const SEEDS_DIR = path.resolve(__dirname, '../../database/seeds');

// Database configuration
const config = {
  development: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      user: process.env.DB_USER || 'postgres',
      password: String(process.env.DB_PASSWORD ?? 'password'),
      database: process.env.DB_NAME || 'rapsody_payroll_dev',
    },
    migrations: {
      directory: MIGRATIONS_DIR,
      tableName: 'knex_migrations',
    },
    seeds: {
      directory: SEEDS_DIR,
    },
    pool: {
      min: 2,
      max: 10,
    },
    acquireConnectionTimeout: 60000,
    debug: process.env.DB_DEBUG === 'true',
  },

  test: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      user: process.env.DB_USER || 'postgres',
      password: String(process.env.DB_PASSWORD ?? 'password'),
      database: process.env.DB_NAME || 'rapsody_payroll_test',
    },
    migrations: {
      directory: MIGRATIONS_DIR,
      tableName: 'knex_migrations',
    },
    seeds: {
      directory: SEEDS_DIR,
    },
    pool: {
      min: 0,
      max: 5,
    },
  },

  production: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT || 5432,
      user: process.env.DB_USER,
      password: String(process.env.DB_PASSWORD ?? ''),
      database: process.env.DB_NAME,
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
    },
    migrations: {
      directory: MIGRATIONS_DIR,
      tableName: 'knex_migrations',
    },
    seeds: {
      directory: SEEDS_DIR,
    },
    pool: {
      min: 2,
      max: 20,
      acquireTimeoutMillis: 30000,
      createTimeoutMillis: 30000,
      destroyTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
      reapIntervalMillis: 1000,
      createRetryIntervalMillis: 100,
      propagateCreateError: false,
    },
    acquireConnectionTimeout: 60000,
  },
};

const environment = process.env.NODE_ENV || 'development';
const dbConfig = config[environment];

// Create main Knex instance
const db = knex(dbConfig);

// Test database connection (non-blocking)
let connectionTestPromise;
const testConnection = () => {
  if (connectionTestPromise) {
    return connectionTestPromise;
  }
  
  connectionTestPromise = db.raw('SELECT 1')
    .then(() => {
      logger.info(`✅ Database connected successfully (${environment})`);
      return true;
    })
    .catch((err) => {
      logger.error('❌ Database connection failed:', err.message);
      // Log the error but don't exit the process immediately
      // This allows the application to handle connection issues gracefully
      return false;
    });
    
  return connectionTestPromise;
};

// Perform initial connection test in background
// Use setTimeout to avoid blocking module initialization
setTimeout(() => {
  testConnection().catch(() => {
    // If the connection test fails after initialization,
    // only exit in production to prevent development issues
    if (environment === 'production') {
      process.exit(1);
    }
  });
}, 100);

// Tenant database connection pool
const tenantConnections = new Map();

/**
 * Get or create a tenant-specific database connection
 * @param {string} tenantId - Unique tenant identifier
 * @returns {Object} Knex instance for the tenant
 */
const getTenantDb = (tenantId) => {
  if (!tenantId) {
    throw new Error('Tenant ID is required');
  }

  // Check if connection already exists
  if (tenantConnections.has(tenantId)) {
    return tenantConnections.get(tenantId);
  }

  // Determine whether to share a single database across tenants
  // Default: share in development and test, require per-tenant DBs in production
  const shareAcrossTenants = (() => {
    if (typeof process.env.SHARE_TENANT_DB === 'string') {
      return (process.env.SHARE_TENANT_DB || 'false').toLowerCase() === 'true';
    }
    if (environment === 'production') return false;
    return true; // default to true in development and test
  })();

  const sanitizeDbName = (id) => {
    const base = process.env.DB_NAME || 'rapsody_payroll';
    // Replace any non [a-zA-Z0-9_] characters with underscore for PostgreSQL compatibility
    const safeId = String(id).replace(/[^a-zA-Z0-9_]/g, '_');
    return `${base}_${safeId}`;
  };

  // Create tenant-specific or shared database configuration
  const tenantDbName = shareAcrossTenants
    ? dbConfig.connection.database
    : sanitizeDbName(tenantId);

  const tenantConfig = {
    ...dbConfig,
    connection: {
      ...dbConfig.connection,
      database: tenantDbName,
      password: String(dbConfig.connection.password ?? process.env.DB_PASSWORD ?? ''),
    },
    pool: { ...(dbConfig.pool || {}), min: environment === 'test' ? 0 : (dbConfig.pool?.min || 2) },
  };

  // Create new Knex instance for tenant
  const tenantDb = knex(tenantConfig);

  // Store in connection pool
  tenantConnections.set(tenantId, tenantDb);

  logger.info(`🔗 Created database connection for tenant: ${tenantId}`);

  return tenantDb;
};

/**
 * Close tenant database connection
 * @param {string} tenantId - Unique tenant identifier
 */
const closeTenantDb = async (tenantId) => {
  if (tenantConnections.has(tenantId)) {
    const tenantDb = tenantConnections.get(tenantId);
    await tenantDb.destroy();
    tenantConnections.delete(tenantId);
    logger.info(`🔌 Closed database connection for tenant: ${tenantId}`);
  }
};

/**
 * Close all tenant database connections
 */
const closeAllTenantConnections = async () => {
  const promises = Array.from(tenantConnections.keys()).map((tenantId) => closeTenantDb(tenantId));
  await Promise.all(promises);
  logger.info('🔌 All tenant database connections closed');
};

/**
 * Execute raw SQL query with proper error handling
 * @param {Object} db - Knex instance
 * @param {string} query - SQL query
 * @param {Array} params - Query parameters
 * @returns {Promise} Query result
 */
const executeQuery = async (db, query, params = []) => {
  try {
    const result = await db.raw(query, params);
    return result.rows;
  } catch (error) {
    logger.error('Database query error:', error);
    throw error;
  }
};

// Named exports
module.exports = {
  db,
  getTenantDb,
  closeTenantDb,
  closeAllTenantConnections,
  executeQuery,
  testConnection,
  environment,
  config: dbConfig,
};

// Also make the default db instance available for Objection.js
module.exports.default = db;
