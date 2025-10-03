/**
 * Models Test Suite
 * Tests database models, relationships, and business logic
 */

const { Tenant, User, Department, Position, Employee } = require('../../src/models');
const { createTenant, createUser, createDepartment, createPosition, createEmployee } = require('../helpers/factories');

describe('Database Models', () => {
  let tenant, user, department, position, employee;

  beforeAll(async () => {
    // Clean up any existing test data
    await Employee.query().delete().where('employee_id', 'like', 'TEST%');
    await Position.query().delete().where('code', 'like', 'TEST%');
    await Department.query().delete().where('code', 'like', 'TEST%');
    await User.query().delete().where('email', 'like', '%@test.com');
    await Tenant.query().delete().where('slug', 'like', 'test%');

    // Create a baseline tenant for tests to avoid cross-test coupling
    tenant = await Tenant.query().insert({
      name: 'Test Company Ltd',
      // use a distinct slug to avoid unique conflicts with dedicated tenant-creation test
      slug: 'test-company-baseline',
      email: 'admin@test.com',
      phone: '+260211123456',
      address: '123 Test Street',
      city: 'Lusaka',
      country: 'Zambia',
      license_limit: 100
    });
  });

  afterAll(async () => {
    // Clean up test data
    if (employee) await employee.$query().delete();
    if (position) await position.$query().delete();
    if (department) await department.$query().delete();
    if (user) await user.$query().delete();
    if (tenant) await tenant.$query().delete();
  });

  describe('Tenant Model', () => {
    test('should create a new tenant', async () => {
      const createdTenant = await Tenant.query().insert({
        name: 'Test Company Ltd',
        slug: 'test-company',
        email: 'admin@test.com',
        phone: '+260211123456',
        address: '123 Test Street',
        city: 'Lusaka',
        country: 'Zambia',
        license_limit: 100
      });

      expect(createdTenant).toBeDefined();
      expect(createdTenant.id).toBeTruthy();
      expect(createdTenant.name).toBe('Test Company Ltd');
      expect(createdTenant.slug).toBe('test-company');
      expect(createdTenant.status).toBe('active');
      expect(createdTenant.license_limit).toBe(100);
      expect(createdTenant.current_users).toBe(0);

      // cleanup this dedicated tenant to avoid interfering with other tests
      await createdTenant.$query().delete();
    });

    test('should generate slug automatically', async () => {
      const autoSlugTenant = await Tenant.query().insert({
        name: 'Auto Slug Company!',
        email: 'auto@test.com'
      });

      expect(autoSlugTenant.slug).toBe('auto-slug-company');
      
      await autoSlugTenant.$query().delete();
    });

    test('should validate tenant business logic', () => {
      expect(tenant.isWithinLicenseLimit()).toBe(true);
      expect(tenant.getLicenseUsagePercent()).toBe(0);
      
      const setting = tenant.getSetting('non_existent', 'default_value');
      expect(setting).toBe('default_value');
    });

    test('should update tenant settings', async () => {
      await tenant.updateSetting('payroll_day', 28);
      expect(tenant.getSetting('payroll_day')).toBe(28);
    });
  });

  describe('User Model', () => {
    test('should create a new user', async () => {
      user = await User.query().insert({
        tenant_id: tenant.id,
        email: 'testuser@test.com',
        first_name: 'Test',
        last_name: 'User',
        role: 'hr_manager',
        // Satisfy NOT NULL constraint at DB level; later tests will still update password
        password_hash: await User.hashPassword('TempPass123!')
      });

      expect(user).toBeDefined();
      expect(user.id).toBeTruthy();
      expect(user.email).toBe('testuser@test.com');
      expect(user.fullName).toBe('Test User');
      expect(user.canManageUsers).toBe(true);
      expect(user.canManagePayroll).toBe(true);
      expect(user.isSupervisor).toBe(true);
    });

    test('should hash and verify passwords', async () => {
      await user.setPassword('TestPassword123!');
      expect(user.password_hash).toBeTruthy();
      expect(user.password_hash).not.toBe('TestPassword123!');

      const isValid = await user.verifyPassword('TestPassword123!');
      expect(isValid).toBe(true);

      const isInvalid = await user.verifyPassword('WrongPassword');
      expect(isInvalid).toBe(false);
    });

    test('should handle account locking', async () => {
      expect(user.isLocked).toBe(false);

      await user.lockAccount(5); // 5 minutes
      expect(user.isLocked).toBe(true);
      expect(user.failed_login_attempts).toBe(1);

      await user.unlockAccount();
      expect(user.isLocked).toBe(false);
      expect(user.failed_login_attempts).toBe(0);
    });

    test('should handle 2FA operations', async () => {
      expect(user.two_factor_enabled).toBe(false);

      await user.enable2FA('test-secret');
      expect(user.two_factor_enabled).toBe(true);
      expect(user.two_factor_secret).toBe('test-secret');

      await user.disable2FA();
      expect(user.two_factor_enabled).toBe(false);
      expect(user.two_factor_secret).toBe(null);
    });

    test('should update tenant user count', async () => {
      const initialCount = tenant.current_users;
      await tenant.updateUserCount();
      expect(tenant.current_users).toBe(initialCount + 1);
    });
  });

  describe('Department Model', () => {
    test('should create a new department', async () => {
      department = await Department.query().insert({
        tenant_id: tenant.id,
        name: 'Test Department',
        code: 'test-dept',
        description: 'A test department for unit testing',
        cost_center: 'CC-TEST'
      });

      expect(department).toBeDefined();
      expect(department.id).toBeTruthy();
      expect(department.name).toBe('Test Department');
      expect(department.code).toBe('TEST-DEPT'); // Should be uppercase
      expect(department.is_active).toBe(true);
    });

    test('should assign and remove manager', async () => {
      await department.assignManager(user.id);
      expect(department.manager_id).toBe(user.id);

      await department.removeManager();
      expect(department.manager_id).toBe(null);
    });

    test('should get employee counts', async () => {
      const activeCount = await department.getActiveEmployeeCount();
      const positionCount = await department.getActivePositionCount();
      
      expect(activeCount).toBe(0); // No employees yet
      expect(positionCount).toBe(0); // No positions yet
    });
  });

  describe('Position Model', () => {
    test('should create a new position', async () => {
      position = await Position.query().insert({
        tenant_id: tenant.id,
        department_id: department.id,
        title: 'Test Position',
        code: 'test-pos',
        description: 'A test position for unit testing',
        level: 'Mid',
        min_salary: 5000,
        max_salary: 10000,
        employment_type: 'full_time'
      });

      expect(position).toBeDefined();
      expect(position.id).toBeTruthy();
      expect(position.title).toBe('Test Position');
      expect(position.code).toBe('TEST-POS'); // Should be uppercase
      expect(position.salaryRangeFormatted).toBe('ZMW 5,000 - 10,000');
    });

    test('should validate salary ranges', () => {
      expect(position.isSalaryInRange(7500)).toBe(true);
      expect(position.isSalaryInRange(3000)).toBe(false); // Below min
      expect(position.isSalaryInRange(12000)).toBe(false); // Above max
    });

    test('should get position statistics', async () => {
      const stats = await position.getStatistics();
      expect(stats.employee_count).toBe(0);
      expect(stats.total_monthly_salaries).toBe(0);
      expect(stats.average_salary).toBe(0);
    });
  });

  describe('Employee Model', () => {
    test('should create a new employee', async () => {
      employee = await Employee.query().insert({
        tenant_id: tenant.id,
        employee_id: 'TEST-001',
        first_name: 'Test',
        last_name: 'Employee',
        email: 'testemployee@test.com',
        department_id: department.id,
        position_id: position.id,
        hire_date: '2024-01-15',
        basic_salary: 7500,
        employment_status: 'active',
        employment_type: 'full_time',
        salary_frequency: 'monthly'
      });

      expect(employee).toBeDefined();
      expect(employee.id).toBeTruthy();
      expect(employee.employee_id).toBe('TEST-001');
      expect(employee.fullName).toBe('Test Employee');
      expect(employee.isActive).toBe(true);
      expect(employee.getMonthlyGrossSalary()).toBe(7500);
    });

    test('should calculate employee metrics', () => {
      expect(employee.yearsOfService).toBeGreaterThan(0);
      expect(employee.age).toBe(null); // No date of birth provided
    });

    test('should handle salary updates', async () => {
      await employee.updateSalary(8500);
      expect(employee.basic_salary).toBe(8500);

      // Should validate against position range
      try {
        await employee.updateSalary(15000); // Above position max
        fail('Should have thrown validation error');
      } catch (error) {
        expect(error.type).toBe('SalaryOutOfRange');
      }
    });

    test('should handle employment status changes', async () => {
      expect(employee.isActive).toBe(true);

      await employee.terminate(new Date('2024-12-31'));
      expect(employee.employment_status).toBe('terminated');
      expect(employee.termination_date).toBeTruthy();
      expect(employee.isActive).toBe(false);

      await employee.reactivate();
      expect(employee.employment_status).toBe('active');
      expect(employee.termination_date).toBe(null);
      expect(employee.isActive).toBe(true);
    });
  });

  describe('Model Relationships', () => {
    test('should load tenant relationships', async () => {
      const tenantWithRelations = await Tenant.query()
        .findById(tenant.id)
        .withGraphJoined('[users, departments, employees]');

      expect(tenantWithRelations.users).toHaveLength(1);
      expect(tenantWithRelations.departments).toHaveLength(1);
      expect(tenantWithRelations.employees).toHaveLength(1);
    });

    test('should load employee relationships', async () => {
      const employeeWithRelations = await Employee.query()
        .findById(employee.id)
        .withGraphJoined('[tenant, user, department, position]');

      expect(employeeWithRelations.tenant.name).toBe('Test Company Ltd');
      expect(employeeWithRelations.department.name).toBe('Test Department');
      expect(employeeWithRelations.position.title).toBe('Test Position');
    });

    test('should use query modifiers correctly', async () => {
      const activeEmployees = await Employee.query()
        .modify('forTenant', tenant.id)
        .modify('activeOnly');

      expect(activeEmployees).toHaveLength(1);
      expect(activeEmployees[0].id).toBe(employee.id);

      const departmentEmployees = await Employee.query()
        .modify('forTenant', tenant.id)
        .modify('byDepartment', department.id);

      expect(departmentEmployees).toHaveLength(1);
    });
  });

  describe('Data Validation', () => {
    test('should validate required fields', async () => {
      try {
        await Tenant.query().insert({
          name: 'Test'
          // Missing required email field
        });
        fail('Should have thrown validation error');
      } catch (error) {
        expect(error.type).toBe('ModelValidation');
      }
    });

    test('should validate email formats', async () => {
      try {
        await User.query().insert({
          tenant_id: tenant.id,
          email: 'invalid-email',
          first_name: 'Test',
          last_name: 'User',
          role: 'employee'
        });
        fail('Should have thrown validation error');
      } catch (error) {
        expect(error.type).toBe('ModelValidation');
      }
    });

    test('should validate business rules', async () => {
      const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      try {
        await Employee.query().insert({
          tenant_id: tenant.id,
          employee_id: 'TEST-002',
          first_name: 'Test',
          last_name: 'Employee',
          department_id: department.id,
          position_id: position.id,
          hire_date: futureDate, // Future hire date (dynamic)
          basic_salary: 5000
        });
        fail('Should have thrown validation error');
      } catch (error) {
        expect(error.type).toBe('InvalidHireDate');
      }
    });
  });
});
