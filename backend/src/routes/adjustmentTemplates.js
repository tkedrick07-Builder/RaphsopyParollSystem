const express = require('express');
const { authMiddleware, requireHRManager, requirePayrollAccess } = require('../middleware/authMiddleware');
const { tenantMiddleware } = require('../middleware/tenantMiddleware');
const ctrl = require('../controllers/adjustmentTemplateController');
const autoPopulationService = require('../services/adjustmentAutoPopulationService');

const router = express.Router();

router.use(authMiddleware, tenantMiddleware);

// List and get templates (payroll access)
router.get('/adjustment-templates', requirePayrollAccess, ctrl.listTemplates);
router.get('/adjustment-templates/by-category', requirePayrollAccess, ctrl.getTemplatesByCategory);
router.get('/adjustment-templates/:id', requirePayrollAccess, ctrl.getTemplate);

// Create/Update/Delete templates (HR Manager/Admin only)
router.post('/adjustment-templates', requireHRManager, ctrl.createTemplate);
router.put('/adjustment-templates/:id', requireHRManager, ctrl.updateTemplate);
router.delete('/adjustment-templates/:id', requireHRManager, ctrl.deleteTemplate);

// Auto-population endpoints (HR Manager/Admin only)
router.get('/adjustment-auto-population/preview', requireHRManager, autoPopulationService.previewAdjustmentsForPeriod);
router.post('/adjustment-auto-population/populate', requireHRManager, autoPopulationService.populateAdjustmentsForPeriod);

module.exports = router;
