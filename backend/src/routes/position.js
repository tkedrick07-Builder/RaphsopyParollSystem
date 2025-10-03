const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { authMiddleware, requireHRManager } = require('../middleware/authMiddleware');
const { Position } = require('../models');

const router = express.Router();

// Require authentication for all position routes
router.use(authMiddleware);

// GET /positions
// Query params: q, page, pageSize, departmentId, activeOnly, employmentType
router.get('/', asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const {
    q = '',
    page = '1',
    pageSize = '100',
    departmentId,
    activeOnly,
    employmentType,
  } = req.query;

  const p = Math.max(1, parseInt(page, 10) || 1);
  const ps = Math.min(500, Math.max(1, parseInt(pageSize, 10) || 100));

  let query = Position.query()
    .modify('forTenant', tenantId)
    .modify('active')
    .orderBy('title', 'asc');

  if (q) {
    const term = `%${q}%`;
    query = query.where((builder) => {
      builder
        .where('title', 'ilike', term)
        .orWhere('code', 'ilike', term);
    });
  }

  if (departmentId) {
    query = query.where('department_id', departmentId);
  }

  if (activeOnly === 'true') {
    query = query.where('is_active', true);
  }

  if (employmentType) {
    query = query.where('employment_type', employmentType);
  }

  const { results, total } = await query.page(p - 1, ps);
  const totalPages = Math.max(1, Math.ceil(total / ps));

  res.json({
    status: 'success',
    data: results,
    pagination: {
      page: p, pageSize: ps, total, totalPages,
    },
  });
}));

// GET /positions/:id (detail)
router.get('/:id', asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const { id } = req.params;

  const pos = await Position.query()
    .findById(id)
    .where('positions.tenant_id', tenantId)
    .whereNull('positions.deleted_at')
    .withGraphJoined('department');

  if (!pos) {
    return res.status(404).json({ status: 'fail', message: 'Position not found' });
  }

  res.json({ status: 'success', data: pos });
}));

// POST /positions (create)
router.post('/', requireHRManager, asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const {
    title, code, department_id, description, level, min_salary, max_salary, employment_type = 'full_time', is_active = true,
  } = req.body || {};

  const payload = {
    tenant_id: tenantId,
    title,
    code,
    department_id,
    description: description || null,
    level: level || null,
    min_salary: min_salary ?? null,
    max_salary: max_salary ?? null,
    employment_type,
    is_active: !!is_active,
  };

  const created = await Position.query().insertAndFetch(payload);
  res.status(201).json({ status: 'success', data: created });
}));

// PUT /positions/:id (update)
router.put('/:id', requireHRManager, asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const { id } = req.params;
  const {
    title, code, department_id, description, level, min_salary, max_salary, employment_type, is_active,
  } = req.body || {};

  const existing = await Position.query().findById(id).modify('forTenant', tenantId).modify('active');
  if (!existing) return res.status(404).json({ status: 'fail', message: 'Position not found' });

  const patch = {};
  if (title !== undefined) patch.title = title;
  if (code !== undefined) patch.code = code;
  if (department_id !== undefined) patch.department_id = department_id;
  if (description !== undefined) patch.description = description;
  if (level !== undefined) patch.level = level;
  if (min_salary !== undefined) patch.min_salary = min_salary;
  if (max_salary !== undefined) patch.max_salary = max_salary;
  if (employment_type !== undefined) patch.employment_type = employment_type;
  if (is_active !== undefined) patch.is_active = !!is_active;

  await Position.query().findById(id).patch(patch);
  const updated = await Position.query().findById(id);
  res.json({ status: 'success', data: updated });
}));

// DELETE /positions/:id (soft delete)
router.delete('/:id', requireHRManager, asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const { id } = req.params;

  const existing = await Position.query().findById(id).modify('forTenant', tenantId).modify('active');
  if (!existing) return res.status(404).json({ status: 'fail', message: 'Position not found' });

  await Position.query().findById(id).patch({ deleted_at: new Date().toISOString() });
  const deleted = await Position.query().findById(id);
  res.json({ status: 'success', data: deleted });
}));

// POST /positions/:id/restore
router.post('/:id/restore', requireHRManager, asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const { id } = req.params;

  const existing = await Position.query().findById(id).modify('forTenant', tenantId);
  if (!existing) return res.status(404).json({ status: 'fail', message: 'Position not found' });

  await Position.query().findById(id).patch({ deleted_at: null });
  const restored = await Position.query().findById(id);
  res.json({ status: 'success', data: restored });
}));

module.exports = router;
