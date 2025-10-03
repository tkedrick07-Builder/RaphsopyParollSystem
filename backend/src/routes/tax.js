const express = require('express');
const { authMiddleware, requirePayrollAccess } = require('../middleware/authMiddleware');
const {
  validateTaxConfig,
  getTaxRatesSummary,
  calculateStatutory,
  batchCalculateStatutory,
} = require('../controllers/taxController');

const router = express.Router();

// Require authentication for all tax routes
router.use(authMiddleware);

// Validation and summaries
router.get('/validate', requirePayrollAccess, validateTaxConfig);
router.get('/rates/summary', requirePayrollAccess, getTaxRatesSummary);

// Calculations
router.post('/statutory', requirePayrollAccess, calculateStatutory);
router.post('/statutory/batch', requirePayrollAccess, batchCalculateStatutory);

module.exports = router;
