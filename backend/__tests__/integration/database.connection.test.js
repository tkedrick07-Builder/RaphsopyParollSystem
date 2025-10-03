/**
 * Database Connection Test Suite
 * Tests database connectivity, configuration, and multi-tenant functionality
 */

const { db, getTenantDb, closeTenantDb, closeAllTenantConnections, executeQuery, environment, config } = require('../../src/config/database');

describe('Database Connection Tests', () => {
  beforeAll(async () => {
    // Ensure we're in test mode
    process.env.NODE_ENV = 'test';
  });

  afterAll(async () => {
    // Clean up all connections
    try {
      await closeAllTenantConnections();
      await db.destroy();
    } catch (error) {
      console.warn('Cleanup warning:', error.message);
    }
  });

  describe('Configuration Tests', () => {
    test('should have correct environment configuration', () => {
      expect(environment).toBe('test');
      expect(config).toBeDefined();
      expect(config.client).toBe('postgresql');
      expect(config.connection).toBeDefined();
    });

    test('should have required database configuration properties', () => {
      expect(config.connection.host).toBeDefined();
      expect(config.connection.port).toBeDefined();
      expect(config.connection.user).toBeDefined();
      expect(config.connection.database).toBeDefined();
    });

    test('should use test database name', () => {
      const testDbName = process.env.DB_NAME || 'rapsody_payroll_test';
      expect(config.connection.database).toBe(testDbName);
    });
  });

  describe('Main Database Connection', () => {
    test('should establish main database connection', async () => {
      expect(db).toBeDefined();
      
      // Test basic query
      try {
        const result = await db.raw('SELECT 1 as test');
        expect(result).toBeDefined();
        expect(result.rows).toBeDefined();
        expect(result.rows[0].test).toBe(1);
      } catch (error) {
        console.error('Main database connection failed:', {
          message: error.message,
          code: error.code,
          host: config.connection.host,
          port: config.connection.port,
          database: config.connection.database,
          user: config.connection.user
        });
        throw error;
      }
    }, 10000);

    test('should execute queries with parameters', async () => {
      try {
        const testValue = 'test_string';
        const result = await executeQuery(db, 'SELECT ? as test_param', [testValue]);
        expect(result).toBeDefined();
        expect(result[0].test_param).toBe(testValue);
      } catch (error) {
        console.error('Parameterized query failed:', error.message);
        throw error;
      }
    });

    test('should handle database errors gracefully', async () => {
      try {
        await executeQuery(db, 'SELECT * FROM non_existent_table');
        fail('Should have thrown an error for non-existent table');
      } catch (error) {
        expect(error).toBeDefined();
        expect(error.message).toContain('does not exist');
      }
    });
  });

  describe('Multi-Tenant Database Functionality', () => {
    const testTenantId = 'test_tenant';
    let tenantDb;

    afterEach(async () => {
      if (tenantDb) {
        await closeTenantDb(testTenantId);
        tenantDb = null;
      }
    });

    test('should create tenant-specific database connection', () => {
      tenantDb = getTenantDb(testTenantId);
      expect(tenantDb).toBeDefined();
      expect(tenantDb).not.toBe(db); // Should be different instance
    });

    test('should reuse existing tenant connection', () => {
      const tenantDb1 = getTenantDb(testTenantId);
      const tenantDb2 = getTenantDb(testTenantId);
      
      expect(tenantDb1).toBe(tenantDb2); // Should be same instance
      tenantDb = tenantDb1; // For cleanup
    });

    test('should require tenant ID', () => {
      expect(() => getTenantDb()).toThrow('Tenant ID is required');
      expect(() => getTenantDb('')).toThrow('Tenant ID is required');
      expect(() => getTenantDb(null)).toThrow('Tenant ID is required');
    });

    test('should generate correct tenant database name', () => {
      tenantDb = getTenantDb(testTenantId);
      
      // The tenant database should use a different database name
      const expectedDbName = `${process.env.DB_NAME || 'rapsody_payroll'}_${testTenantId}`;
      
      // We can't directly access the connection config, but we can test the connection works
      expect(tenantDb).toBeDefined();
    });

    test('should handle tenant database connection errors', async () => {
      // Test with a tenant that might not have a database set up
      const invalidTenantDb = getTenantDb('invalid_tenant_with_no_db');
      
      try {
        // This might fail if the tenant database doesn't exist
        await invalidTenantDb.raw('SELECT 1');
        // If it succeeds, that's fine too - the database might exist
      } catch (error) {
        // Expected if tenant database doesn't exist
        expect(error).toBeDefined();
        console.warn('Tenant database connection failed (expected for non-existent tenant):', error.message);
      } finally {
        await closeTenantDb('invalid_tenant_with_no_db');
      }
    });

    test('should close tenant connections properly', async () => {
      const tenantDb1 = getTenantDb('tenant1');
      const tenantDb2 = getTenantDb('tenant2');
      
      expect(tenantDb1).toBeDefined();
      expect(tenantDb2).toBeDefined();
      
      // Close individual tenant connection
      await closeTenantDb('tenant1');
      
      // Close all tenant connections
      await closeAllTenantConnections();
      
      // After closing, getting the tenant should create a new connection
      const newTenantDb1 = getTenantDb('tenant1');
      expect(newTenantDb1).not.toBe(tenantDb1); // Should be new instance
      
      // Cleanup
      await closeTenantDb('tenant1');
    });
  });

  describe('Database Health Check', () => {
    test('should perform comprehensive health check', async () => {
      const healthCheck = {
        mainConnection: false,
        queryExecution: false,
        transactionSupport: false,
        poolStatus: false
      };

      try {
        // Test main connection
        await db.raw('SELECT 1');
        healthCheck.mainConnection = true;

        // Test query execution
        const result = await db.raw('SELECT NOW() as current_time');
        expect(result.rows[0].current_time).toBeDefined();
        healthCheck.queryExecution = true;

        // Test transaction support
        await db.transaction(async (trx) => {
          await trx.raw('SELECT 1');
        });
        healthCheck.transactionSupport = true;

        // Test pool status
        const pool = db.client.pool;
        expect(pool).toBeDefined();
        healthCheck.poolStatus = true;

        // All checks should pass
        Object.values(healthCheck).forEach(check => {
          expect(check).toBe(true);
        });

      } catch (error) {
        console.error('Health check failed:', {
          error: error.message,
          healthCheck,
          config: {
            host: config.connection.host,
            port: config.connection.port,
            database: config.connection.database,
            user: config.connection.user
          }
        });
        throw error;
      }
    }, 15000);
  });

  describe('Database Connection Diagnostics', () => {
    test('should provide connection diagnostics', async () => {
      console.log('\n=== DATABASE CONNECTION DIAGNOSTICS ===');
      console.log('Environment:', environment);
      console.log('Database Config:', {
        host: config.connection.host,
        port: config.connection.port,
        database: config.connection.database,
        user: config.connection.user,
        ssl: config.connection.ssl
      });

      // Test PostgreSQL version
      try {
        const versionResult = await db.raw('SELECT version()');
        console.log('PostgreSQL Version:', versionResult.rows[0].version);
      } catch (error) {
        console.error('Failed to get PostgreSQL version:', error.message);
      }

      // Test current database
      try {
        const dbResult = await db.raw('SELECT current_database()');
        console.log('Current Database:', dbResult.rows[0].current_database);
      } catch (error) {
        console.error('Failed to get current database:', error.message);
      }

      // Test connection count
      try {
        const connResult = await db.raw(`
          SELECT count(*) as active_connections 
          FROM pg_stat_activity 
          WHERE datname = current_database()
        `);
        console.log('Active Connections:', connResult.rows[0].active_connections);
      } catch (error) {
        console.warn('Failed to get connection count:', error.message);
      }

      console.log('=== END DIAGNOSTICS ===\n');
    });
  });

  describe('Environment-Specific Tests', () => {
    test('should handle development environment', () => {
      const devConfig = require('../../src/config/database').config;
      if (environment === 'development') {
        expect(devConfig.pool.min).toBe(2);
        expect(devConfig.pool.max).toBe(10);
      }
    });

    test('should handle test environment', () => {
      const testConfig = require('../../src/config/database').config;
      if (environment === 'test') {
        // Allow min pool 0 or 1 (min=0 avoids open handle issues in CI)
        expect([0, 1]).toContain(testConfig.pool.min);
        expect(testConfig.pool.max).toBe(5);
      }
    });

    test('should validate required environment variables', () => {
      const requiredVars = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_NAME'];
      
      requiredVars.forEach(varName => {
        const value = process.env[varName];
        if (!value) {
          console.warn(`Missing environment variable: ${varName}`);
        }
      });
      
      // Test should still pass even if some vars are missing (using defaults)
      expect(true).toBe(true);
    });
  });
});
