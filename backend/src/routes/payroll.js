const express = require('express');
const { authMiddleware, requirePayrollAccess, requireHRManager } = require('../middleware/authMiddleware');
const {
  runPayroll,
  listRuns,
  getRun,
  listRunPayslips,
  getPayslip,
  finalizeRun,
  runPayrollAsync,
  submitRun,
  approveRun,
  rejectRun,
} = require('../controllers/payrollController');

const router = express.Router();

// Require auth for all payroll routes
router.use(authMiddleware);

// Run payroll (sync)
router.post('/run', requirePayrollAccess, runPayroll);
// Run payroll (async stub)
router.post('/run/async', requirePayrollAccess, runPayrollAsync);

// Runs listing and details
router.get('/runs', requirePayrollAccess, listRuns);
router.get('/runs/:id', requirePayrollAccess, getRun);
router.get('/runs/:id/payslips', requirePayrollAccess, listRunPayslips);
router.get('/runs/:id/export/:kind.csv', requirePayrollAccess, require('../controllers/payrollController').exportRunCsv);
// Payslips status (generated vs total)
router.get('/runs/:id/payslips/status', requirePayrollAccess, require('../controllers/payrollController').getPayslipsStatus);
// Download all payslips in a run as ZIP
router.get('/runs/:id/payslips.zip', requirePayrollAccess, require('../controllers/payrollController').exportPayslipsZip);
// Email payslips (admin/hr only)
router.post('/runs/:id/email-payslips', requireHRManager, require('../controllers/payrollController').emailPayslips);
// Download a single payslip PDF by payslip ID
router.get('/payslips/:id.pdf', requirePayrollAccess, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { db: mainDb } = require('../config/database');
    const tenant = await mainDb('tenants').where({ id: req.tenantId }).first();
    const baseDir = require('path').resolve(__dirname, '../../storage/payslips');
    const outDir = require('path').join(baseDir, tenant?.id || 'tenant');
    const fs = require('fs');
    const path = require('path');

    // Ensure the payslip exists under this tenant and locate the pdf
    const row = await req.tenantDb('payslips').where({ id }).first();
    if (!row) return res.status(404).json({ message: 'Payslip not found' });

    const pdfPath = path.join(outDir, String(row.run_id), `${id}.pdf`);
    if (!fs.existsSync(pdfPath)) {
      // Generate on-demand if missing
      const { generatePayslipPdf } = require('../services/payslipPdfService');
      await generatePayslipPdf(row, tenant, pdfPath);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="payslip_${id}.pdf"`);
    fs.createReadStream(pdfPath).pipe(res);
  } catch (e) { next(e); }
});

// Payslip detail
router.get('/payslips/:id', requirePayrollAccess, getPayslip);

// Approvals workflow
router.post('/runs/:id/submit', requirePayrollAccess, submitRun);
router.post('/runs/:id/approve', requireHRManager, approveRun);
router.post('/runs/:id/reject', requireHRManager, rejectRun);

// Finalize a run (HR Manager or Admin only)
router.post('/runs/:id/finalize', requireHRManager, finalizeRun);

module.exports = router;
