/**
 * Database configuration for Rapsody Payroll System
 * Supports multi-tenant architecture with tenant-specific database routing
 * 
 * @author Rapsody Systems
 */

const knex = require('knex');
const logger = require('../utils/logger');

// Database configuration
const config = {
  development: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      database: process.env.DB_NAME || 'rapsody_payroll_dev',
    },
    migrations: {
      directory: '../../../database/migrations',
      tableName: 'knex_migrations',
    },
    seeds: {
      directory: '../../../database/seeds',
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
      password: process.env.DB_PASSWORD || 'password',
      database: process.env.DB_NAME || 'rapsody_payroll_test',
    },
    migrations: {
      directory: '../../../database/migrations',
      tableName: 'knex_migrations',
    },
    seeds: {
      directory: '../../../database/seeds',
    },
    pool: {
      min: 1,
      max: 5,
    },
  },
  
  production: {
    client: 'postgresql',
    connection: {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT || 5432,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
    },
    migrations: {
      directory: '../../../database/migrations',
      tableName: 'knex_migrations',
    },
    seeds: {
      directory: '../../../database/seeds',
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

// Test database connection
db.raw('SELECT 1')
  .then(() => {
    logger.info(`✅ Database connected successfully (${environment})`);
  })
  .catch((err) => {
    logger.error('❌ Database connection failed:', err.message);
    process.exit(1);
  });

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

  // Create tenant-specific database configuration
  const tenantDbName = `${process.env.DB_NAME || 'rapsody_payroll'}_${tenantId}`;
  
  const tenantConfig = {
    ...dbConfig,
    connection: {
      ...dbConfig.connection,
      database: tenantDbName,
    },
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
  const promises = Array.from(tenantConnections.keys()).map(tenantId => 
    closeTenantDb(tenantId)
  );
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

module.exports = {
  db,
  getTenantDb,
  closeTenantDb,
  closeAllTenantConnections,
  executeQuery,
  environment,
  config: dbConfig,
};

// Export default Knex instance for Objection.js
module.exports = db;
