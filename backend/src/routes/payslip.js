/**
 * Payslip Routes - Comprehensive payslip PDF management endpoints
 */

const express = require('express');
const { authMiddleware } = require('../middleware/authMiddleware');
const {
  getPayslip,
  viewPayslipPdf,
  generatePayslipPdf,
  emailPayslip,
  getRunPayslips,
  generateRunPayslips,
  emailRunPayslips,
  downloadRunArchive,
  getPayslipGenerationStatus,
  deletePayslipPdf,
  cleanupOldPayslips
} = require('../controllers/payslipController');

const router = express.Router();

// Apply auth middleware to all routes
router.use(authMiddleware);

// Individual payslip operations
router.get('/:id', getPayslip);                          // Get payslip details
router.get('/:id/pdf', viewPayslipPdf);                 // View/download payslip PDF
router.post('/:id/generate', generatePayslipPdf);       // Generate payslip PDF
router.post('/:id/email', emailPayslip);                // Email payslip to employee
router.delete('/:id/pdf', deletePayslipPdf);            // Delete payslip PDF

// Payroll run batch operations
router.get('/runs/:runId/payslips', getRunPayslips);                    // List run payslips
router.post('/runs/:runId/payslips/generate', generateRunPayslips);     // Generate all payslips for run
router.post('/runs/:runId/payslips/email', emailRunPayslips);           // Email all payslips for run
router.get('/runs/:runId/payslips/archive', downloadRunArchive);        // Download ZIP of all payslips
router.get('/runs/:runId/payslips/status', getPayslipGenerationStatus); // Get generation status

// Admin operations
router.post('/admin/cleanup', cleanupOldPayslips);      // Cleanup old payslip files

module.exports = router;
