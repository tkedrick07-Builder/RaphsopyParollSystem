const express = require('express');
const { authMiddleware, requireHRManager, requirePayrollAccess } = require('../middleware/authMiddleware');
const { tenantMiddleware } = require('../middleware/tenantMiddleware');
const ctrl = require('../controllers/exportProfileController');

const router = express.Router();

router.use(authMiddleware, tenantMiddleware);

// List profiles (payroll access)
router.get('/export-profiles', requirePayrollAccess, ctrl.listExportProfiles);

// Create/Update/Delete (HR Manager/Admin)
router.post('/export-profiles', requireHRManager, ctrl.createExportProfile);
router.put('/export-profiles/:id', requireHRManager, ctrl.updateExportProfile);
router.delete('/export-profiles/:id', requireHRManager, ctrl.deleteExportProfile);

module.exports = router;
