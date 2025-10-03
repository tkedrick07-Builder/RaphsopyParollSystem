const ZambianTaxCalculationService = require('../services/taxCalculationService');

/**
 * Initialize tax service with tenant DB
 */
function getService(req) {
  if (!req.tenantDb) throw new Error('Tenant database not available on request');
  return new ZambianTaxCalculationService(req.tenantDb);
}

/**
 * GET /api/tax/validate?year=YYYY
 */
async function validateTaxConfig(req, res, next) {
  try {
    const year = Number(req.query.year || new Date().getFullYear());
    const service = getService(req);
    const data = await service.validateTaxConfiguration(year);
    res.status(200).json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/tax/rates/summary?year=YYYY
 */
async function getTaxRatesSummary(req, res, next) {
  try {
    const year = Number(req.query.year || new Date().getFullYear());
    const service = getService(req);
    const data = await service.getTaxRatesSummary(year);
    res.status(200).json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/tax/statutory { grossSalary, year }
 */
async function calculateStatutory(req, res, next) {
  try {
    const grossSalary = Number(req.body.grossSalary);
    const year = Number(req.body.year || new Date().getFullYear());
    if (Number.isNaN(grossSalary)) {
      return res.status(400).json({ message: 'grossSalary must be a number' });
    }
    const service = getService(req);
    const data = await service.calculateStatutoryDeductions(grossSalary, { year });
    res.status(200).json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/tax/statutory/batch { rows: [{ id, gross }], year }
 */
async function batchCalculateStatutory(req, res, next) {
  try {
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    const year = Number(req.body.year || new Date().getFullYear());
    const service = getService(req);
    const results = await Promise.all(rows.map(async (r) => {
      const gross = Number(r.gross);
      const { id } = r;
      if (Number.isNaN(gross)) {
        return { id, error: 'Invalid gross' };
      }
      const result = await service.calculateStatutoryDeductions(gross, { year });
      return { id, result };
    }));
    res.status(200).json({ data: results });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  validateTaxConfig,
  getTaxRatesSummary,
  calculateStatutory,
  batchCalculateStatutory,
};
