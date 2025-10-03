/**
 * Jest setup file for Rapsody Payroll System tests
 * Configures environment variables and test utilities
 */

// Set up environment variables for testing
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-that-is-at-least-32-characters-long-for-testing';
process.env.JWT_EXPIRES_IN = '1h';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';
process.env.BCRYPT_ROUNDS = '6'; // Lower for faster tests
process.env.DB_HOST = 'localhost';
process.env.DB_PORT = '5432';
process.env.DB_USER = 'postgres';
process.env.DB_PASSWORD = 'cairo@35501';
process.env.PGPASSWORD = process.env.DB_PASSWORD;
process.env.DB_NAME = 'rapsody_payroll_test';
process.env.DB_SSL = 'false';
process.env.TEST_SHARE_TENANT_DB = 'true';

// Mock console methods to reduce test output noise
global.console = {
  ...console,
  // Keep errors visible, quiet the rest by default (can be enabled per-test if needed)
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: console.error,
};

// Globally mock the app logger to reduce noisy output during tests
jest.mock('./src/utils/logger', () => {
  const noop = jest.fn();
  const logger = { info: noop, warn: noop, error: noop, debug: noop, verbose: noop };
  return {
    __esModule: true,
    logger,
    auditLog: noop,
    securityLog: noop,
    performanceLog: noop,
    errorLog: noop,
    info: logger.info,
    warn: logger.warn,
    error: logger.error,
    debug: logger.debug,
    verbose: logger.verbose,
  };
});

// Prevent any real Redis/BullMQ connections in tests
jest.mock('./src/queues/connection', () => ({
  getRedisConnection: () => ({ host: '127.0.0.1', port: 0 }),
  QUEUES: { PAYROLL: 'payroll-run' },
}));

jest.mock('./src/queues/payrollQueue', () => {
  const jobMap = new Map();
  return {
    addPayrollRunJob: async ({ tenantId, year, month }) => {
      const id = `run:${tenantId}:${year}:${month}`;
      if (!jobMap.has(id)) jobMap.set(id, { id, state: 'waiting', progress: 0, returnvalue: null });
      return { id };
    },
    getJob: async (id) => ({
      id,
      getState: async () => (jobMap.get(id)?.state || 'waiting'),
      getProgress: async () => (jobMap.get(id)?.progress || 0),
      returnvalue: jobMap.get(id)?.returnvalue || null,
    }),
    payrollQueueEvents: { on: jest.fn(), off: jest.fn() },
  };
});

// Set longer timeout for integration tests
jest.setTimeout(10000);

// Global teardown to close DB connections and avoid open handles
afterAll(async () => {
  try {
    const dbModule = require('./src/config/database');
    if (dbModule && typeof dbModule.closeAllTenantConnections === 'function') {
      try {
        await dbModule.closeAllTenantConnections();
      } catch (_) {
        // ignore
      }
    }
    if (dbModule && dbModule.db && typeof dbModule.db.destroy === 'function') {
      try {
        await dbModule.db.destroy();
      } catch (_) {
        // ignore
      }
    }
  } catch (_) {
    // ignore
  }
});
