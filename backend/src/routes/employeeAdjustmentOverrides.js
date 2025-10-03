const express = require('express');
const { authMiddleware, requireHRManager, requirePayrollAccess } = require('../middleware/authMiddleware');
const { tenantMiddleware } = require('../middleware/tenantMiddleware');
const ctrl = require('../controllers/employeeAdjustmentOverrideController');

const router = express.Router();

router.use(authMiddleware, tenantMiddleware);

// List and get overrides (payroll access)
router.get('/employee-overrides', requirePayrollAccess, ctrl.listOverrides);
router.get('/employee-overrides/:id', requirePayrollAccess, ctrl.getOverride);
router.get('/employees/:employeeId/overrides', requirePayrollAccess, ctrl.getEmployeeOverrides);

// Create/Update/Delete overrides (HR Manager/Admin only)
router.post('/employee-overrides', requireHRManager, ctrl.createOverride);
router.put('/employee-overrides/:id', requireHRManager, ctrl.updateOverride);
router.delete('/employee-overrides/:id', requireHRManager, ctrl.deleteOverride);

module.exports = router;
