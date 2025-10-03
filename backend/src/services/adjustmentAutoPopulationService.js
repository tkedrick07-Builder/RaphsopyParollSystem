const { asyncHandler } = require('../middleware/errorHandler');

/**
 * Auto-population service for payroll adjustments
 * Calculates and creates adjustment records based on templates and employee overrides
 */

// Calculate adjustment amount based on template and employee data
function calculateAdjustmentAmount(template, employee, override = null) {
  const basicPay = parseFloat(employee.basic_pay) || 0;
  const value = override ? parseFloat(override.custom_value) : parseFloat(template.default_value);
  
  if (template.calculation_method === 'percentage') {
    return (basicPay * value) / 100;
  } else {
    return value; // Fixed amount
  }
}

// Determine tax status (override takes precedence)
function getAdjustmentTaxStatus(template, override = null) {
  if (override && override.is_taxable_override !== null) {
    return override.is_taxable_override;
  }
  return template.is_taxable;
}

// Check if an override is currently active for a given date
function isOverrideActive(override, targetDate) {
  const target = new Date(targetDate);
  const startDate = new Date(override.start_date);
  const endDate = override.end_date ? new Date(override.end_date) : null;
  
  return target >= startDate && (endDate === null || target <= endDate);
}

exports.populateAdjustmentsForPeriod = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const { period_year, period_month } = req.body || {};

  if (!period_year || !period_month) {
    return res.status(400).json({ message: 'period_year and period_month are required' });
  }

  const year = parseInt(period_year);
  const month = parseInt(period_month);

  // Get all active recurring templates
  const templates = await db('adjustment_templates')
    .where({ is_active: true, frequency: 'recurring' })
    .orderBy('name', 'asc');

  if (templates.length === 0) {
    return res.status(200).json({ 
      message: 'No recurring templates found', 
      data: { created: [], skipped: [] }
    });
  }

  // Get all active employees with basic pay
  const employees = await db('employees')
    .where({ status: 'active' })
    .whereNotNull('basic_pay')
    .where('basic_pay', '>', 0)
    .select('id', 'first_name', 'last_name', 'employee_number', 'basic_pay');

  if (employees.length === 0) {
    return res.status(200).json({ 
      message: 'No active employees with basic pay found', 
      data: { created: [], skipped: [] }
    });
  }

  // Get all active overrides for the current period
  const currentDate = new Date(year, month - 1, 15); // Mid-month as reference
  const overrides = await db('employee_adjustment_overrides as eao')
    .leftJoin('adjustment_templates as at', 'eao.template_id', 'at.id')
    .select('eao.*', 'at.frequency as template_frequency')
    .where('eao.is_active', true)
    .where('at.frequency', 'recurring')
    .where('eao.start_date', '<=', currentDate.toISOString().split('T')[0])
    .where(function() {
      this.whereNull('eao.end_date')
           .orWhere('eao.end_date', '>=', currentDate.toISOString().split('T')[0]);
    });

  // Group overrides by employee_id and template_id for quick lookup
  const overrideMap = {};
  overrides.forEach(override => {
    const key = `${override.employee_id}-${override.template_id}`;
    overrideMap[key] = override;
  });

  const created = [];
  const skipped = [];
  const errors = [];

  // Generate adjustment number sequence
  let adjustmentSequence = 1;
  const latestAdjustment = await db('payroll_adjustments')
    .whereRaw('adjustment_number LIKE ?', [`ADJ-${year}-%`])
    .orderBy('adjustment_number', 'desc')
    .first();
  
  if (latestAdjustment && latestAdjustment.adjustment_number) {
    const match = latestAdjustment.adjustment_number.match(/ADJ-(\d{4})-(\d{3})/);
    if (match && parseInt(match[1]) === year) {
      adjustmentSequence = parseInt(match[2]) + 1;
    }
  }

  // Process each template against each employee
  for (const template of templates) {
    for (const employee of employees) {
      try {
        // Check if adjustment already exists for this period
        const existing = await db('payroll_adjustments')
          .where({
            employee_id: employee.id,
            period_year: year,
            period_month: month,
            code: template.code
          })
          .first();

        if (existing) {
          skipped.push({
            employee: `${employee.first_name} ${employee.last_name} (${employee.employee_number})`,
            template: template.name,
            reason: 'Already exists for this period'
          });
          continue;
        }

        // Check for active override
        const overrideKey = `${employee.id}-${template.id}`;
        const override = overrideMap[overrideKey];

        // Calculate amount
        const amount = calculateAdjustmentAmount(template, employee, override);
        
        if (amount <= 0) {
          skipped.push({
            employee: `${employee.first_name} ${employee.last_name} (${employee.employee_number})`,
            template: template.name,
            reason: 'Calculated amount is zero or negative'
          });
          continue;
        }

        // Determine tax status
        const isTaxable = getAdjustmentTaxStatus(template, override);

        // Generate adjustment number
        const adjustmentNumber = `ADJ-${year}-${String(adjustmentSequence).padStart(3, '0')}`;
        adjustmentSequence++;

        // Create the adjustment
        const adjustmentData = {
          employee_id: employee.id,
          period_year: year,
          period_month: month,
          type: template.type,
          code: template.code,
          description: override ? 
            `${template.name} (Override: ${override.notes || 'Custom rate'})` :
            template.description || template.name,
          amount: Math.round(amount * 100) / 100, // Round to 2 decimal places
          taxable: isTaxable,
          adjustment_number: adjustmentNumber,
          created_by: req.user?.id || null,
          created_at: new Date(),
          updated_at: new Date(),
          // Add metadata to track auto-population
          metadata: JSON.stringify({
            auto_populated: true,
            template_id: template.id,
            override_id: override ? override.id : null,
            basic_pay_used: employee.basic_pay,
            calculation_method: template.calculation_method,
            rate_used: override ? override.custom_value : template.default_value
          })
        };

        const [createdAdjustment] = await db('payroll_adjustments')
          .insert(adjustmentData)
          .returning('*');

        created.push({
          id: createdAdjustment.id,
          adjustment_number: adjustmentNumber,
          employee: `${employee.first_name} ${employee.last_name} (${employee.employee_number})`,
          template: template.name,
          amount: amount,
          calculation: override ? 
            `Override: ${override.custom_value}${template.calculation_method === 'percentage' ? '%' : ' ZMW'} of ${employee.basic_pay} ZMW basic pay` :
            `${template.default_value}${template.calculation_method === 'percentage' ? '%' : ' ZMW'} of ${employee.basic_pay} ZMW basic pay`,
          taxable: isTaxable
        });

      } catch (error) {
        errors.push({
          employee: `${employee.first_name} ${employee.last_name} (${employee.employee_number})`,
          template: template.name,
          error: error.message
        });
      }
    }
  }

  return res.status(200).json({
    message: `Auto-population completed for ${month}/${year}`,
    data: {
      period: `${month}/${year}`,
      summary: {
        templates_processed: templates.length,
        employees_processed: employees.length,
        adjustments_created: created.length,
        adjustments_skipped: skipped.length,
        errors: errors.length
      },
      created,
      skipped,
      errors
    }
  });
});

// Preview what would be created without actually creating
exports.previewAdjustmentsForPeriod = asyncHandler(async (req, res) => {
  const db = req.tenantDb;
  const { period_year, period_month } = req.query || {};

  if (!period_year || !period_month) {
    return res.status(400).json({ message: 'period_year and period_month are required' });
  }

  const year = parseInt(period_year);
  const month = parseInt(period_month);

  // Same logic as populate but without creating records
  const templates = await db('adjustment_templates')
    .where({ is_active: true, frequency: 'recurring' })
    .orderBy('name', 'asc');

  const employees = await db('employees')
    .where({ status: 'active' })
    .whereNotNull('basic_pay')
    .where('basic_pay', '>', 0)
    .select('id', 'first_name', 'last_name', 'employee_number', 'basic_pay');

  const currentDate = new Date(year, month - 1, 15);
  const overrides = await db('employee_adjustment_overrides as eao')
    .leftJoin('adjustment_templates as at', 'eao.template_id', 'at.id')
    .select('eao.*')
    .where('eao.is_active', true)
    .where('at.frequency', 'recurring')
    .where('eao.start_date', '<=', currentDate.toISOString().split('T')[0])
    .where(function() {
      this.whereNull('eao.end_date')
           .orWhere('eao.end_date', '>=', currentDate.toISOString().split('T')[0]);
    });

  const overrideMap = {};
  overrides.forEach(override => {
    const key = `${override.employee_id}-${override.template_id}`;
    overrideMap[key] = override;
  });

  const preview = [];
  const conflicts = [];

  for (const template of templates) {
    for (const employee of employees) {
      // Check for existing adjustments
      const existing = await db('payroll_adjustments')
        .where({
          employee_id: employee.id,
          period_year: year,
          period_month: month,
          code: template.code
        })
        .first();

      const overrideKey = `${employee.id}-${template.id}`;
      const override = overrideMap[overrideKey];
      const amount = calculateAdjustmentAmount(template, employee, override);

      if (existing) {
        conflicts.push({
          employee: `${employee.first_name} ${employee.last_name} (${employee.employee_number})`,
          template: template.name,
          existing_amount: existing.amount,
          would_create_amount: amount,
          reason: 'Adjustment already exists'
        });
      } else if (amount > 0) {
        preview.push({
          employee: `${employee.first_name} ${employee.last_name} (${employee.employee_number})`,
          template: template.name,
          amount: amount,
          calculation: override ? 
            `Override: ${override.custom_value}${template.calculation_method === 'percentage' ? '%' : ' ZMW'}` :
            `${template.default_value}${template.calculation_method === 'percentage' ? '%' : ' ZMW'}`,
          basic_pay: employee.basic_pay,
          taxable: getAdjustmentTaxStatus(template, override)
        });
      }
    }
  }

  return res.status(200).json({
    message: `Preview for ${month}/${year}`,
    data: {
      period: `${month}/${year}`,
      summary: {
        templates_found: templates.length,
        employees_found: employees.length,
        would_create: preview.length,
        conflicts: conflicts.length
      },
      preview,
      conflicts
    }
  });
});
