const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { authMiddleware, requireHRManager } = require('../middleware/authMiddleware');
const { Department } = require('../models');

const router = express.Router();

// Require authentication for all department routes
router.use(authMiddleware);

// GET /departments
// Query params: q, page, pageSize, activeOnly
router.get('/', asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const {
    q = '',
    page = '1',
    pageSize = '100',
    activeOnly,
  } = req.query;

  const p = Math.max(1, parseInt(page, 10) || 1);
  const ps = Math.min(500, Math.max(1, parseInt(pageSize, 10) || 100));

  let query = Department.query()
    .modify('forTenant', tenantId)
    .modify('active')
    .orderBy('name', 'asc');

  if (q) {
    const term = `%${q}%`;
    query = query.where((builder) => {
      builder
        .where('name', 'ilike', term)
        .orWhere('code', 'ilike', term);
    });
  }

  if (activeOnly === 'true') {
    query = query.where('is_active', true);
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

// GET /departments/:id (detail)
router.get('/:id', asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const { id } = req.params;

  const dept = await Department.query()
    .findById(id)
    .where('departments.tenant_id', tenantId)
    .whereNull('departments.deleted_at');

  if (!dept) {
    return res.status(404).json({ status: 'fail', message: 'Department not found' });
  }

  res.json({ status: 'success', data: dept });
}));

// POST /departments (create)
router.post('/', requireHRManager, asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const {
    name, code, description, manager_id, cost_center, is_active = true,
  } = req.body || {};

  const payload = {
    tenant_id: tenantId,
    name,
    code,
    description: description || null,
    manager_id: manager_id || null,
    cost_center: cost_center || null,
    is_active: !!is_active,
  };

  const created = await Department.query().insertAndFetch(payload);
  res.status(201).json({ status: 'success', data: created });
}));

// PUT /departments/:id (update)
router.put('/:id', requireHRManager, asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const { id } = req.params;
  const {
    name, code, description, manager_id, cost_center, is_active,
  } = req.body || {};

  const existing = await Department.query()
    .findById(id)
    .modify('forTenant', tenantId)
    .modify('active');
  if (!existing) {
    return res.status(404).json({ status: 'fail', message: 'Department not found' });
  }

  const patch = {};
  if (name !== undefined) patch.name = name;
  if (code !== undefined) patch.code = code;
  if (description !== undefined) patch.description = description;
  if (manager_id !== undefined) patch.manager_id = manager_id || null;
  if (cost_center !== undefined) patch.cost_center = cost_center || null;
  if (is_active !== undefined) patch.is_active = !!is_active;

  await Department.query().findById(id).patch(patch);
  const updated = await Department.query().findById(id);
  res.json({ status: 'success', data: updated });
}));

// DELETE /departments/:id (soft delete)
router.delete('/:id', requireHRManager, asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const { id } = req.params;

  const existing = await Department.query()
    .findById(id)
    .modify('forTenant', tenantId)
    .modify('active');
  if (!existing) {
    return res.status(404).json({ status: 'fail', message: 'Department not found' });
  }

  await Department.query().findById(id).patch({ deleted_at: new Date().toISOString() });
  const deleted = await Department.query().findById(id);
  res.json({ status: 'success', data: deleted });
}));

// POST /departments/:id/restore (undo soft delete)
router.post('/:id/restore', requireHRManager, asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const { id } = req.params;

  const existing = await Department.query()
    .findById(id)
    .modify('forTenant', tenantId);
  if (!existing) {
    return res.status(404).json({ status: 'fail', message: 'Department not found' });
  }

  await Department.query().findById(id).patch({ deleted_at: null });
  const restored = await Department.query().findById(id);
  res.json({ status: 'success', data: restored });
}));

module.exports = router;
