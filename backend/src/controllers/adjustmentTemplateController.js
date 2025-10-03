const { asyncHandler } = require('../middleware/errorHandler');

exports.listTemplates = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const {
    type,
    frequency,
    is_active = 'true',
    category,
    q = '',
    search = '',
    page = '1',
    pageSize = '50',
  } = req.query || {};

  const p = Math.max(1, parseInt(page, 10) || 1);
  const ps = Math.min(200, Math.max(1, parseInt(pageSize, 10) || 50));

  let query = db('adjustment_templates');
  if (type) query = query.where('type', type);
  if (frequency) query = query.where('frequency', frequency);
  if (is_active !== 'all') query = query.where('is_active', is_active === 'true');
  if (category) query = query.where('category', category);

  const term = (q || search || '').trim();
  if (term) {
    const like = `%${term}%`;
    query = query.where(function() {
      this.whereILike('name', like)
        .orWhereILike('code', like)
        .orWhereILike('description', like);
    });
  }

  const [{ count }] = await query.clone().count('*');
  const total = Number(count);
  const rows = await query
    .orderBy('sort_order', 'asc')
    .orderBy('name', 'asc')
    .limit(ps)
    .offset((p - 1) * ps);

  res.status(200).json({
    data: rows,
    pagination: {
      page: p, pageSize: ps, total, totalPages: Math.max(1, Math.ceil(total / ps)),
    },
  });
});

exports.getTemplate = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const { id } = req.params;
  const template = await db('adjustment_templates').where({ id }).first();
  if (!template) return res.status(404).json({ message: 'Template not found' });
  return res.status(200).json({ data: template });
});

exports.createTemplate = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const payload = req.body || {};

  // Validation
  const required = ['name', 'code', 'type', 'calculation_method', 'default_value'];
  for (const field of required) {
    if (!payload[field]) {
      return res.status(400).json({ message: `${field} is required` });
    }
  }

  // Validate enums
  if (!['allowance', 'deduction'].includes(payload.type)) {
    return res.status(400).json({ message: 'type must be "allowance" or "deduction"' });
  }
  
  if (!['percentage', 'fixed'].includes(payload.calculation_method)) {
    return res.status(400).json({ message: 'calculation_method must be "percentage" or "fixed"' });
  }

  if (payload.frequency && !['recurring', 'once-off'].includes(payload.frequency)) {
    return res.status(400).json({ message: 'frequency must be "recurring" or "once-off"' });
  }

  // Validate percentage values
  if (payload.calculation_method === 'percentage' && (payload.default_value < 0 || payload.default_value > 100)) {
    return res.status(400).json({ message: 'percentage values must be between 0 and 100' });
  }

  const template = {
    name: String(payload.name).trim(),
    code: String(payload.code).trim().toUpperCase(),
    description: payload.description || null,
    type: payload.type,
    calculation_method: payload.calculation_method,
    default_value: Number(payload.default_value),
    frequency: payload.frequency || 'once-off',
    is_taxable: payload.is_taxable !== false, // Default to true
    is_active: payload.is_active !== false, // Default to true
    sort_order: Number(payload.sort_order) || 0,
    category: payload.category || null,
    created_by: req.user?.id || null,
    created_at: new Date(),
    updated_at: new Date(),
  };

  try {
    const [created] = await db('adjustment_templates').insert(template).returning('*');
    return res.status(201).json({ data: created });
  } catch (err) {
    if (err && String(err.code) === '23505') {
      return res.status(409).json({ message: 'Template code already exists' });
    }
    throw err;
  }
});

exports.updateTemplate = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const { id } = req.params;
  const patch = req.body || {};

  const existing = await db('adjustment_templates').where({ id }).first();
  if (!existing) return res.status(404).json({ message: 'Template not found' });

  // Validate enums if provided
  if (patch.type && !['allowance', 'deduction'].includes(patch.type)) {
    return res.status(400).json({ message: 'type must be "allowance" or "deduction"' });
  }
  
  if (patch.calculation_method && !['percentage', 'fixed'].includes(patch.calculation_method)) {
    return res.status(400).json({ message: 'calculation_method must be "percentage" or "fixed"' });
  }

  if (patch.frequency && !['recurring', 'once-off'].includes(patch.frequency)) {
    return res.status(400).json({ message: 'frequency must be "recurring" or "once-off"' });
  }

  // Validate percentage values
  const calcMethod = patch.calculation_method || existing.calculation_method;
  const defaultValue = patch.default_value !== undefined ? patch.default_value : existing.default_value;
  if (calcMethod === 'percentage' && (defaultValue < 0 || defaultValue > 100)) {
    return res.status(400).json({ message: 'percentage values must be between 0 and 100' });
  }

  const update = {
    ...(patch.name ? { name: String(patch.name).trim() } : {}),
    ...(patch.code ? { code: String(patch.code).trim().toUpperCase() } : {}),
    ...(patch.description !== undefined ? { description: patch.description } : {}),
    ...(patch.type ? { type: patch.type } : {}),
    ...(patch.calculation_method ? { calculation_method: patch.calculation_method } : {}),
    ...(patch.default_value !== undefined ? { default_value: Number(patch.default_value) } : {}),
    ...(patch.frequency ? { frequency: patch.frequency } : {}),
    ...(patch.is_taxable !== undefined ? { is_taxable: !!patch.is_taxable } : {}),
    ...(patch.is_active !== undefined ? { is_active: !!patch.is_active } : {}),
    ...(patch.sort_order !== undefined ? { sort_order: Number(patch.sort_order) } : {}),
    ...(patch.category !== undefined ? { category: patch.category } : {}),
    updated_by: req.user?.id || null,
    updated_at: new Date(),
  };

  try {
    const [updated] = await db('adjustment_templates').where({ id }).update(update).returning('*');
    return res.status(200).json({ data: updated });
  } catch (err) {
    if (err && String(err.code) === '23505') {
      return res.status(409).json({ message: 'Template code already exists' });
    }
    throw err;
  }
});

exports.deleteTemplate = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const { id } = req.params;
  
  const existing = await db('adjustment_templates').where({ id }).first();
  if (!existing) return res.status(404).json({ message: 'Template not found' });

  // Check if template is being used in overrides
  const overrideCount = await db('employee_adjustment_overrides')
    .where({ template_id: id, is_active: true })
    .count('* as count');
    
  if (Number(overrideCount[0].count) > 0) {
    return res.status(409).json({ 
      message: 'Cannot delete template that has active employee overrides' 
    });
  }

  await db('adjustment_templates').where({ id }).del();
  return res.status(200).json({ data: { id, deleted: true } });
});

// Get templates by category for UI dropdown/selection
exports.getTemplatesByCategory = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const templates = await db('adjustment_templates')
    .where({ is_active: true })
    .orderBy('category', 'asc')
    .orderBy('sort_order', 'asc')
    .orderBy('name', 'asc');

  // Group by category
  const grouped = templates.reduce((acc, template) => {
    const category = template.category || 'Uncategorized';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(template);
    return acc;
  }, {});

  return res.status(200).json({ data: grouped });
});
