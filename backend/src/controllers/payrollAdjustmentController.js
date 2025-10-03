const { asyncHandler } = require('../middleware/errorHandler');

async function isFinalized(db, year, month) {
  const run = await db('payroll_runs')
    .where({ period_year: Number(year), period_month: Number(month), status: 'finalized' })
    .first();
  return !!run;
}

exports.listAdjustments = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const {
    employeeId,
    year,
    month,
    type,
    code,
    page = '1',
    pageSize = '50',
  } = req.query || {};

  const p = Math.max(1, parseInt(page, 10) || 1);
  const ps = Math.min(200, Math.max(1, parseInt(pageSize, 10) || 50));

  let q = db('payroll_adjustments');
  if (employeeId) q = q.where('employee_id', employeeId);
  if (year) q = q.where('period_year', Number(year));
  if (month) q = q.where('period_month', Number(month));
  if (type) q = q.where('type', type);
  if (code) q = q.where('code', code);

  const [{ count }] = await q.clone().count('*');
  const total = Number(count);
  const rows = await q
    .orderBy('updated_at', 'desc')
    .limit(ps)
    .offset((p - 1) * ps);

  res.status(200).json({
    data: rows,
    pagination: {
      page: p, pageSize: ps, total, totalPages: Math.max(1, Math.ceil(total / ps)),
    },
  });
});

exports.getAdjustment = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const { id } = req.params;
  const row = await db('payroll_adjustments').where({ id }).first();
  if (!row) return res.status(404).json({ message: 'Adjustment not found' });
  return res.status(200).json({ data: row });
});

exports.getAdjustmentByNumber = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const { number } = req.params;
  const row = await db('payroll_adjustments').where({ adjustment_number: number }).first();
  if (!row) return res.status(404).json({ message: 'Adjustment not found' });
  return res.status(200).json({ data: row });
});

exports.createAdjustment = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const payload = req.body || {};

  if (!payload.employee_id || !payload.period_year || !payload.period_month || !payload.type || !payload.code || payload.amount == null) {
    return res.status(400).json({ message: 'employee_id, period_year, period_month, type, code, amount are required' });
  }

  if (await isFinalized(db, payload.period_year, payload.period_month)) {
    return res.status(409).json({ message: 'Payroll is FINALIZED for this period; adjustments are blocked.' });
  }

  // Generate adjustment number
  const year = Number(payload.period_year);
  const latestAdjustment = await db('payroll_adjustments')
    .whereRaw('adjustment_number LIKE ?', [`ADJ-${year}-%`])
    .orderBy('adjustment_number', 'desc')
    .first();
  
  let nextSequence = 1;
  if (latestAdjustment && latestAdjustment.adjustment_number) {
    const match = latestAdjustment.adjustment_number.match(/ADJ-(\d{4})-(\d{3})/);
    if (match && parseInt(match[1]) === year) {
      nextSequence = parseInt(match[2]) + 1;
    }
  }
  
  const adjustmentNumber = `ADJ-${year}-${String(nextSequence).padStart(3, '0')}`;

  const row = {
    employee_id: payload.employee_id,
    period_year: year,
    period_month: Number(payload.period_month),
    type: String(payload.type),
    code: String(payload.code),
    description: payload.description || null,
    amount: Number(payload.amount),
    taxable: payload.type === 'allowance' ? (payload.taxable !== false) : true,
    metadata: payload.metadata || null,
    adjustment_number: adjustmentNumber,
    created_by: req.user?.id || null,
    created_at: new Date(),
    updated_at: new Date(),
  };

  try {
    const [created] = await db('payroll_adjustments').insert(row).returning('*');
    return res.status(201).json({ data: created });
  } catch (err) {
    // Unique violation friendly message
    if (err && String(err.code) === '23505') {
      return res.status(409).json({ message: 'Duplicate adjustment for employee/period/type/code' });
    }
    throw err;
  }
});

exports.updateAdjustment = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const { id } = req.params;
  const patch = req.body || {};

  const existing = await db('payroll_adjustments').where({ id }).first();
  if (!existing) return res.status(404).json({ message: 'Adjustment not found' });

  if (await isFinalized(db, existing.period_year, existing.period_month)) {
    return res.status(409).json({ message: 'Payroll is FINALIZED for this period; adjustments are blocked.' });
  }

  const update = {
    ...(patch.type ? { type: String(patch.type) } : {}),
    ...(patch.code ? { code: String(patch.code) } : {}),
    ...(patch.description !== undefined ? { description: patch.description } : {}),
    ...(patch.amount != null ? { amount: Number(patch.amount) } : {}),
    ...(patch.taxable != null ? { taxable: !!patch.taxable } : {}),
    ...(patch.metadata !== undefined ? { metadata: patch.metadata } : {}),
    updated_at: new Date(),
  };

  try {
    const [updated] = await db('payroll_adjustments').where({ id }).update(update).returning('*');
    return res.status(200).json({ data: updated });
  } catch (err) {
    if (err && String(err.code) === '23505') {
      return res.status(409).json({ message: 'Duplicate adjustment for employee/period/type/code' });
    }
    throw err;
  }
});

exports.deleteAdjustment = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const { id } = req.params;
  const existing = await db('payroll_adjustments').where({ id }).first();
  if (!existing) return res.status(404).json({ message: 'Adjustment not found' });

  if (await isFinalized(db, existing.period_year, existing.period_month)) {
    return res.status(409).json({ message: 'Payroll is FINALIZED for this period; adjustments are blocked.' });
  }

  await db('payroll_adjustments').where({ id }).del();
  return res.status(200).json({ data: { id, deleted: true } });
});
