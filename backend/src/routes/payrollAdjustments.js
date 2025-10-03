const express = require('express');
const { authMiddleware, requireHRManager, requirePayrollAccess } = require('../middleware/authMiddleware');
const { tenantMiddleware } = require('../middleware/tenantMiddleware');
const ctrl = require('../controllers/payrollAdjustmentController');

const router = express.Router();

router.use(authMiddleware, tenantMiddleware);

// List and get (payroll access)
router.get('/adjustments', requirePayrollAccess, ctrl.listAdjustments);
router.get('/adjustments/:id', requirePayrollAccess, ctrl.getAdjustment);
router.get('/adjustments/number/:number', requirePayrollAccess, ctrl.getAdjustmentByNumber);

// Create/Update/Delete (HR Manager/Admin)
router.post('/adjustments', requireHRManager, ctrl.createAdjustment);
router.put('/adjustments/:id', requireHRManager, ctrl.updateAdjustment);
router.delete('/adjustments/:id', requireHRManager, ctrl.deleteAdjustment);

module.exports = router;
