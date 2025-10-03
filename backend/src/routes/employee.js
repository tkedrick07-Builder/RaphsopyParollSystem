const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { authMiddleware, requireHRManager } = require('../middleware/authMiddleware');
const { Employee } = require('../models');

const router = express.Router();

// Require authentication for all employee routes
router.use(authMiddleware);

// GET /employees
// Query params: q, page, pageSize, departmentId, positionId, status
router.get('/', asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const {
    q = '',
    page = '1',
    pageSize = '20',
    departmentId,
    positionId,
    status,
  } = req.query;

  const p = Math.max(1, parseInt(page, 10) || 1);
  const ps = Math.min(100, Math.max(1, parseInt(pageSize, 10) || 20));

  let query = Employee.query()
    .where('employees.tenant_id', tenantId)
    .whereNull('employees.deleted_at')
    .withGraphJoined('[department, position]');

  if (q) {
    const term = `%${q}%`;
    query = query.where((builder) => {
      builder
        .where('employees.first_name', 'ilike', term)
        .orWhere('employees.last_name', 'ilike', term)
        .orWhere('employees.employee_id', 'ilike', term);
    });
  }

  if (departmentId) {
    query = query.where('employees.department_id', departmentId);
  }

  if (positionId) {
    query = query.where('employees.position_id', positionId);
  }

  if (status) {
    query = query.where('employees.employment_status', status);
  }

  // Order by created_at desc if available, fallback to last_name
  query = query.orderBy('employees.created_at', 'desc').orderBy('employees.last_name', 'asc');

  const { results, total } = await query.page(p - 1, ps);
  const totalPages = Math.max(1, Math.ceil(total / ps));

  res.json({
    status: 'success',
    data: results,
    pagination: {
      page: p,
      pageSize: ps,
      total,
      totalPages,
    },
  });
}));

// GET /employees/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const { id } = req.params;

  const emp = await Employee.query()
    .findById(id)
    .where('employees.tenant_id', tenantId)
    .whereNull('employees.deleted_at')
    .withGraphJoined('[department, position]');

  if (!emp) {
    return res.status(404).json({ status: 'fail', message: 'Employee not found' });
  }

  res.json({ status: 'success', data: emp });
}));

// POST /employees (create)
router.post('/', requireHRManager, asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const {
    first_name,
    last_name,
    national_id,
    department_id,
    position_id,
    employment_status = 'active',
    employment_type = 'full_time',
    basic_salary = null,
    hire_date,
  } = req.body || {};

  // Generate employee_id if not provided
  const providedEmployeeId = req.body?.employee_id;
  const employee_id = providedEmployeeId && String(providedEmployeeId).trim() !== ''
    ? String(providedEmployeeId).toUpperCase().trim()
    : `EMP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  const payload = {
    tenant_id: tenantId,
    employee_id,
    first_name,
    last_name,
    national_id,
    department_id,
    position_id,
    employment_status,
    employment_type,
    basic_salary: basic_salary ?? null,
    hire_date,
    salary_frequency: 'monthly',
  };

  const created = await Employee.query().insertAndFetch(payload);
  res.status(201).json({ status: 'success', data: created });
}));

// PUT /employees/:id (update)
router.put('/:id', requireHRManager, asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const { id } = req.params;

  const existing = await Employee.query()
    .findById(id)
    .where('employees.tenant_id', tenantId)
    .whereNull('employees.deleted_at');
  if (!existing) return res.status(404).json({ status: 'fail', message: 'Employee not found' });

  const patch = { ...req.body };
  // Normalize optional numeric fields
  if (patch.basic_salary === '') patch.basic_salary = null;
  if (patch.employee_id) patch.employee_id = String(patch.employee_id).toUpperCase().trim();

  await Employee.query().findById(id).patch(patch);
  const updated = await Employee.query().findById(id);
  res.json({ status: 'success', data: updated });
}));

// DELETE /employees/:id (soft delete)
router.delete('/:id', requireHRManager, asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const { id } = req.params;

  const existing = await Employee.query()
    .findById(id)
    .where('employees.tenant_id', tenantId)
    .whereNull('employees.deleted_at');
  if (!existing) return res.status(404).json({ status: 'fail', message: 'Employee not found' });

  await Employee.query().findById(id).patch({ deleted_at: new Date().toISOString() });
  const deleted = await Employee.query().findById(id);
  res.json({ status: 'success', data: deleted });
}));

// POST /employees/:id/restore
router.post('/:id/restore', requireHRManager, asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const { id } = req.params;

  const existing = await Employee.query().findById(id).where('employees.tenant_id', tenantId);
  if (!existing) return res.status(404).json({ status: 'fail', message: 'Employee not found' });

  await Employee.query().findById(id).patch({ deleted_at: null });
  const restored = await Employee.query().findById(id);
  res.json({ status: 'success', data: restored });
}));

module.exports = router;
