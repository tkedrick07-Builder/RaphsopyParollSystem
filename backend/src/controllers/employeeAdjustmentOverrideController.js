const { asyncHandler } = require('../middleware/errorHandler');

// Helper function to calculate end date from start date and duration
function calculateEndDate(startDate, durationMonths) {
  if (!startDate || !durationMonths) return null;
  const start = new Date(startDate);
  const end = new Date(start);
  end.setMonth(end.getMonth() + durationMonths);
  end.setDate(end.getDate() - 1); // End on the last day of the final month
  return end.toISOString().split('T')[0]; // Return YYYY-MM-DD format
}

exports.listOverrides = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const {
    employee_id,
    template_id,
    is_active = 'true',
    current_only = 'false',
    page = '1',
    pageSize = '50',
  } = req.query || {};

  const p = Math.max(1, parseInt(page, 10) || 1);
  const ps = Math.min(200, Math.max(1, parseInt(pageSize, 10) || 50));

  let q = db('employee_adjustment_overrides as eao')
    .leftJoin('employees as e', 'eao.employee_id', 'e.id')
    .leftJoin('adjustment_templates as at', 'eao.template_id', 'at.id')
    .select(
      'eao.*',
      'e.first_name',
      'e.last_name',
      'e.employee_id',
      'at.name as template_name',
      'at.code as template_code',
      'at.type as template_type',
      'at.calculation_method',
      'at.default_value as template_default_value'
    );

  if (employee_id) q = q.where('eao.employee_id', employee_id);
  if (template_id) q = q.where('eao.template_id', template_id);
  if (is_active !== 'all') q = q.where('eao.is_active', is_active === 'true');
  
  // Filter for current overrides only (within date range)
  if (current_only === 'true') {
    const today = new Date().toISOString().split('T')[0];
    q = q.where('eao.start_date', '<=', today)
         .where(function() {
           this.whereNull('eao.end_date').orWhere('eao.end_date', '>=', today);
         });
  }

  // Create a separate query for counting without joins
  let countQuery = db('employee_adjustment_overrides as eao');
  if (employee_id) countQuery = countQuery.where('eao.employee_id', employee_id);
  if (template_id) countQuery = countQuery.where('eao.template_id', template_id);
  if (is_active !== 'all') countQuery = countQuery.where('eao.is_active', is_active === 'true');
  
  if (current_only === 'true') {
    const today = new Date().toISOString().split('T')[0];
    countQuery = countQuery.where('eao.start_date', '<=', today)
                          .where(function() {
                            this.whereNull('eao.end_date').orWhere('eao.end_date', '>=', today);
                          });
  }
  
  const [{ count }] = await countQuery.count('eao.id as count');
  const total = Number(count);
  const rows = await q
    .orderBy('e.last_name', 'asc')
    .orderBy('e.first_name', 'asc')
    .orderBy('at.name', 'asc')
    .limit(ps)
    .offset((p - 1) * ps);

  res.status(200).json({
    data: rows,
    pagination: {
      page: p, pageSize: ps, total, totalPages: Math.max(1, Math.ceil(total / ps)),
    },
  });
});

exports.getOverride = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const { id } = req.params;
  
  const override = await db('employee_adjustment_overrides as eao')
    .leftJoin('employees as e', 'eao.employee_id', 'e.id')
    .leftJoin('adjustment_templates as at', 'eao.template_id', 'at.id')
    .select(
      'eao.*',
      'e.first_name',
      'e.last_name',
      'e.employee_id',
      'e.basic_pay',
      'at.name as template_name',
      'at.code as template_code',
      'at.type as template_type',
      'at.calculation_method',
      'at.default_value as template_default_value'
    )
    .where('eao.id', id)
    .first();
    
  if (!override) return res.status(404).json({ message: 'Override not found' });
  return res.status(200).json({ data: override });
});

exports.createOverride = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const payload = req.body || {};

  // Normalize timing: accept start_month (YYYY-MM) or start_date
  let startDate = payload.start_date;
  if (!startDate && payload.start_month) {
    const sm = String(payload.start_month);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(sm)) {
      return res.status(400).json({ message: 'start_month must be YYYY-MM' });
    }
    startDate = `${sm}-01`;
  }

  // Validation
  const required = ['employee_id', 'template_id', 'custom_value'];
  for (const field of required) {
    if (!payload[field]) {
      return res.status(400).json({ message: `${field} is required` });
    }
  }
  if (!startDate) {
    return res.status(400).json({ message: 'start_month or start_date is required' });
  }
  for (const field of required) {
    if (!payload[field]) {
      return res.status(400).json({ message: `${field} is required` });
    }
  }

  // Validate employee exists
  const employee = await db('employees').where('id', payload.employee_id).first();
  if (!employee) {
    return res.status(404).json({ message: 'Employee not found' });
  }

  // Validate template exists
  const template = await db('adjustment_templates').where('id', payload.template_id).first();
  if (!template) {
    return res.status(404).json({ message: 'Template not found' });
  }

  // Validate percentage values for percentage-based templates
  if (template.calculation_method === 'percentage' && (payload.custom_value < 0 || payload.custom_value > 100)) {
    return res.status(400).json({ message: 'percentage values must be between 0 and 100' });
  }

  // Determine timing based on template frequency
  // Once-off: duration is exactly 1 month
  // Recurring: accept duration_months (null means indefinite)
  let endDate = payload.end_date || null;
  const isOnceOff = template.frequency === 'once-off';
  const durationMonths = isOnceOff
    ? 1
    : (payload.duration_months ? parseInt(payload.duration_months) : null);

  if (payload.end_date && durationMonths) {
    return res.status(400).json({ message: 'Provide either end_date OR duration_months, not both' });
  }

  if (!endDate && durationMonths) {
    endDate = calculateEndDate(startDate, durationMonths);
  }

  // Check for overlapping overrides for same employee+template
  const existingQuery = db('employee_adjustment_overrides')
    .where({
      employee_id: payload.employee_id,
      template_id: payload.template_id,
      is_active: true
    })
    .where('start_date', '<=', endDate || '9999-12-31')
    .where(function() {
      this.whereNull('end_date').orWhere('end_date', '>=', startDate);
    });

  const existing = await existingQuery.first();
  if (existing) {
    return res.status(409).json({ 
      message: 'Overlapping override exists for this employee and template' 
    });
  }

  const override = {
    employee_id: payload.employee_id,
    template_id: payload.template_id,
    custom_value: Number(payload.custom_value),
    is_taxable_override: payload.is_taxable_override || null,
    start_date: startDate,
    end_date: endDate,
    duration_months: durationMonths,
    is_active: payload.is_active !== false, // Default to true
    notes: payload.notes || null,
    created_by: req.user?.id || null,
    created_at: new Date(),
    updated_at: new Date(),
  };

  const [created] = await db('employee_adjustment_overrides').insert(override).returning('*');
  return res.status(201).json({ data: created });
});

exports.updateOverride = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const { id } = req.params;
  const patch = req.body || {};

  const existing = await db('employee_adjustment_overrides').where({ id }).first();
  if (!existing) return res.status(404).json({ message: 'Override not found' });

  // Validate template if being changed
  if (patch.template_id) {
    const template = await db('adjustment_templates').where('id', patch.template_id).first();
    if (!template) {
      return res.status(404).json({ message: 'Template not found' });
    }
    
    // Validate percentage values
    const customValue = patch.custom_value !== undefined ? patch.custom_value : existing.custom_value;
    if (template.calculation_method === 'percentage' && (customValue < 0 || customValue > 100)) {
      return res.status(400).json({ message: 'percentage values must be between 0 and 100' });
    }
  }

  // Normalize start_month if provided
  let normalizedStartDate = patch.start_date;
  if (!normalizedStartDate && patch.start_month) {
    const sm = String(patch.start_month);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(sm)) {
      return res.status(400).json({ message: 'start_month must be YYYY-MM' });
    }
    normalizedStartDate = `${sm}-01`;
  }

  // Validate date logic
  const newEndDate = patch.end_date !== undefined ? patch.end_date : existing.end_date;
  const newDurationMonths = patch.duration_months !== undefined ? patch.duration_months : existing.duration_months;
  
  if (newEndDate && newDurationMonths) {
    return res.status(400).json({ message: 'Cannot have both end_date AND duration_months' });
  }

  // Calculate new end_date if duration_months is being set
  let calculatedEndDate = newEndDate;
  if (patch.duration_months && !patch.end_date) {
    const startDate = normalizedStartDate || existing.start_date;
    calculatedEndDate = calculateEndDate(startDate, parseInt(patch.duration_months));
  }

  const update = {
    ...(patch.custom_value !== undefined ? { custom_value: Number(patch.custom_value) } : {}),
    ...(patch.is_taxable_override !== undefined ? { is_taxable_override: patch.is_taxable_override } : {}),
    ...(normalizedStartDate ? { start_date: normalizedStartDate } : {}),
    ...(patch.end_date !== undefined ? { end_date: patch.end_date } : 
        patch.duration_months ? { end_date: calculatedEndDate } : {}),
    ...(patch.duration_months !== undefined ? { duration_months: patch.duration_months } : {}),
    ...(patch.is_active !== undefined ? { is_active: !!patch.is_active } : {}),
    ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
    updated_by: req.user?.id || null,
    updated_at: new Date(),
  };

  const [updated] = await db('employee_adjustment_overrides').where({ id }).update(update).returning('*');
  return res.status(200).json({ data: updated });
});

exports.deleteOverride = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const { id } = req.params;
  
  const existing = await db('employee_adjustment_overrides').where({ id }).first();
  if (!existing) return res.status(404).json({ message: 'Override not found' });

  await db('employee_adjustment_overrides').where({ id }).del();
  return res.status(200).json({ data: { id, deleted: true } });
});

// Get overrides for a specific employee
exports.getEmployeeOverrides = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const { employeeId } = req.params;
  const { current_only = 'false' } = req.query || {};

  let q = db('employee_adjustment_overrides as eao')
    .leftJoin('adjustment_templates as at', 'eao.template_id', 'at.id')
    .select(
      'eao.*',
      'at.name as template_name',
      'at.code as template_code',
      'at.type as template_type',
      'at.calculation_method',
      'at.default_value as template_default_value',
      'at.is_taxable as template_is_taxable'
    )
    .where('eao.employee_id', employeeId)
    .where('eao.is_active', true);

  if (current_only === 'true') {
    const today = new Date().toISOString().split('T')[0];
    q = q.where('eao.start_date', '<=', today)
         .where(function() {
           this.whereNull('eao.end_date').orWhere('eao.end_date', '>=', today);
         });
  }

  const overrides = await q.orderBy('at.name', 'asc');
  return res.status(200).json({ data: overrides });
});
