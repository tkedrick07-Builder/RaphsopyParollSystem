/**
 * Test factories for creating consistent fixtures in model tests
 */

const { Tenant, User, Department, Position, Employee } = require('../../src/models');

const rand = () => Math.random().toString(36).slice(2, 8);

async function createTenant(overrides = {}) {
  const suffix = rand();
  const payload = {
    name: overrides.name || `Test Company ${suffix}`,
    slug: overrides.slug || `test-company-${suffix}`,
    email: overrides.email || `admin-${suffix}@test.com`,
    phone: overrides.phone || '+260211000000',
    address: overrides.address || '123 Test Street',
    city: overrides.city || 'Lusaka',
    country: overrides.country || 'Zambia',
    license_limit: overrides.license_limit || 100,
    ...overrides,
  };
  if (process.env.NODE_ENV === 'test') {
    // eslint-disable-next-line no-console
    console.error('FACTORY TENANT PAYLOAD', JSON.stringify(payload));
  }
  return Tenant.query().insert(payload);
}

async function createUser(tenantId, overrides = {}) {
  const suffix = rand();
  return User.query().insert({
    tenant_id: tenantId,
    email: overrides.email || `user-${suffix}@test.com`,
    first_name: overrides.first_name || 'Test',
    last_name: overrides.last_name || 'User',
    role: overrides.role || 'hr_manager',
    ...overrides,
  });
}

async function createDepartment(tenantId, overrides = {}) {
  const suffix = rand();
  return Department.query().insert({
    tenant_id: tenantId,
    name: overrides.name || 'Test Department',
    code: overrides.code || `TEST-DEPT-${suffix}`,
    description: overrides.description || 'A test department',
    cost_center: overrides.cost_center || 'CC-TEST',
    ...overrides,
  });
}

async function createPosition(tenantId, departmentId, overrides = {}) {
  const suffix = rand();
  return Position.query().insert({
    tenant_id: tenantId,
    department_id: departmentId,
    title: overrides.title || 'Test Position',
    code: overrides.code || `TEST-POS-${suffix}`,
    description: overrides.description || 'A test position',
    level: overrides.level || 'Mid',
    min_salary: overrides.min_salary ?? 5000,
    max_salary: overrides.max_salary ?? 10000,
    employment_type: overrides.employment_type || 'full_time',
    ...overrides,
  });
}

async function createEmployee(tenantId, departmentId, positionId, overrides = {}) {
  const suffix = rand();
  return Employee.query().insert({
    tenant_id: tenantId,
    employee_id: overrides.employee_id || `TEST-${suffix}`,
    first_name: overrides.first_name || 'Test',
    last_name: overrides.last_name || 'Employee',
    email: overrides.email || `emp-${suffix}@test.com`,
    department_id: departmentId,
    position_id: positionId,
    hire_date: overrides.hire_date || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    basic_salary: overrides.basic_salary ?? 7500,
    employment_status: overrides.employment_status || 'active',
    employment_type: overrides.employment_type || 'full_time',
    salary_frequency: overrides.salary_frequency || 'monthly',
    ...overrides,
  });
}

module.exports = {
  createTenant,
  createUser,
  createDepartment,
  createPosition,
  createEmployee,
};

