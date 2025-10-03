const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { authMiddleware } = require('../middleware/authMiddleware');
const { User } = require('../models');

const router = express.Router();

// Require authentication for all user routes
router.use(authMiddleware);

// GET /users
// Query params: q, page, pageSize, role, status, sortBy, sortDir
router.get('/', asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const {
    q = '',
    page = '1',
    pageSize = '20',
    role,
    status,
    sortBy = 'email',
    sortDir = 'asc',
  } = req.query;

  const p = Math.max(1, parseInt(page, 10) || 1);
  const ps = Math.min(100, Math.max(1, parseInt(pageSize, 10) || 20));

  let query = User.query()
    .modify('forTenant', tenantId)
    .modify('active');

  if (q) {
    const term = `%${q.toLowerCase()}%`;
    query = query.where((builder) => {
      builder
        .whereRaw('LOWER(email) LIKE ?', [term])
        .orWhereRaw("LOWER(first_name || ' ' || last_name) LIKE ?", [term]);
    });
  }

  if (role) {
    query = query.where('role', role);
  }

  if (status) {
    if (status === 'active') query = query.where('is_active', true);
    if (status === 'disabled') query = query.where('is_active', false);
  }

  // Sorting
  const validSortBy = new Set(['email', 'name', 'role', 'status', 'created_at']);
  const by = validSortBy.has(sortBy) ? sortBy : 'email';
  if (by === 'name') {
    query = query.orderBy('last_name', sortDir).orderBy('first_name', sortDir);
  } else if (by === 'status') {
    query = query.orderBy('is_active', sortDir);
  } else {
    query = query.orderBy(by, sortDir);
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

// GET /users/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const { id } = req.params;

  const user = await User.query()
    .findById(id)
    .modify('forTenant', tenantId)
    .modify('active')
    .withGraphFetched('employee');

  if (!user) return res.status(404).json({ status: 'fail', message: 'User not found' });

  res.json({ status: 'success', data: user });
}));

// PUT /users/:id
router.put('/:id', asyncHandler(async (req, res) => {
  const { tenantId } = req;
  const { id } = req.params;
  const { role, status } = req.body;

  const user = await User.query()
    .findById(id)
    .modify('forTenant', tenantId)
    .modify('active');

  if (!user) return res.status(404).json({ status: 'fail', message: 'User not found' });

  const patch = {};
  if (role) patch.role = role;
  if (status) patch.is_active = status === 'active';

  await User.query().findById(id).patch(patch);
  const updated = await User.query().findById(id);

  res.json({ status: 'success', data: updated });
}));

module.exports = router;
