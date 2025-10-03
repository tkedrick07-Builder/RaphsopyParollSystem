/**
 * PayslipController - Comprehensive payslip PDF management
 * Handles viewing, downloading, emailing, and batch operations for payslips
 */

const { PayslipPdfService } = require('../services/payslipPdfService');
const { asyncHandler } = require('../middleware/errorHandler');
const logger = require('../utils/logger');
const fs = require('fs');
const path = require('path');

/**
 * Get service instance for the current tenant
 */
function getService(req) {
  if (!req.tenantDb) throw new Error('Tenant database not available on request');
  return new PayslipPdfService(req.tenantDb, req.tenantId);
}

/**
 * Check if user can access payslip (either owns it or has appropriate role)
 */
async function checkPayslipAccess(req, payslipId) {
  const payslip = await req.tenantDb('payslips')
    .leftJoin('employees', 'payslips.employee_id', 'employees.id')
    .select('payslips.*', 'employees.user_id')
    .where('payslips.id', payslipId)
    .first();

  if (!payslip) {
    const error = new Error('Payslip not found');
    error.statusCode = 404;
    throw error;
  }

  // Check access permissions
  const userRole = req.user?.role;
  const isOwner = payslip.user_id === req.user?.id;
  const canViewAllPayslips = ['admin', 'hr_manager', 'payroll_officer'].includes(userRole);

  if (!isOwner && !canViewAllPayslips) {
    const error = new Error('Access denied to this payslip');
    error.statusCode = 403;
    throw error;
  }

  return payslip;
}

// GET /api/payslips/:id
exports.getPayslip = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  const payslip = await checkPayslipAccess(req, id);
  
  // Get additional payslip details
  const fullPayslip = await req.tenantDb('payslips')
    .leftJoin('employees', 'payslips.employee_id', 'employees.id')
    .leftJoin('payroll_runs', 'payslips.run_id', 'payroll_runs.id')
    .leftJoin('departments', 'employees.department_id', 'departments.id')
    .leftJoin('positions', 'employees.position_id', 'positions.id')
    .select(
      'payslips.*',
      'employees.first_name',
      'employees.last_name',
      'employees.email',
      'departments.name as department_name',
      'positions.title as position_title',
      'payroll_runs.description as run_description',
      'payroll_runs.workflow_status',
      'payroll_runs.status as run_status'
    )
    .where('payslips.id', id)
    .first();

  // Ensure a stable employee_number field for clients
  const enriched = { ...fullPayslip, employee_number: fullPayslip?.employee_number || fullPayslip?.employee_id };
  res.json({ data: enriched });
});

// GET /api/payslips/:id/pdf
exports.viewPayslipPdf = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { template = 'default', download = 'false' } = req.query;
  
  await checkPayslipAccess(req, id);
  
  const service = getService(req);
  
  try {
    // Check if PDF exists, generate if not
    const fileInfo = await service.getPayslipFile(id);
    
    let pdfResult;
    if (!fileInfo.exists) {
      pdfResult = await service.generatePayslipPdf(id, template);
    } else {
      pdfResult = {
        payslipId: id,
        filePath: fileInfo.filePath,
        fileName: `payslip_${id}.pdf`,
        size: fileInfo.size
      };
    }
    
    // Set appropriate headers
    const shouldDownload = download.toLowerCase() === 'true';
    const disposition = shouldDownload ? 'attachment' : 'inline';
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disposition}; filename="${pdfResult.fileName}"`);
    res.setHeader('Content-Length', pdfResult.size);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    
    // Stream the PDF file
    const fileStream = fs.createReadStream(pdfResult.filePath);
    fileStream.pipe(res);
    
  } catch (error) {
    logger.error('Failed to serve payslip PDF', {
      tenantId: req.tenantId,
      payslipId: id,
      userId: req.user?.id,
      error: error.message
    });
    throw error;
  }
});

// POST /api/payslips/:id/generate
exports.generatePayslipPdf = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { template = 'default', regenerate = false } = req.body;
  
  await checkPayslipAccess(req, id);
  
  // Check permissions for regeneration
  if (regenerate && !['admin', 'hr_manager', 'payroll_officer'].includes(req.user?.role)) {
    return res.status(403).json({ message: 'Insufficient permissions to regenerate payslip' });
  }
  
  const service = getService(req);
  
  // Check if already exists and regenerate is false
  if (!regenerate) {
    const fileInfo = await service.getPayslipFile(id);
    if (fileInfo.exists) {
      return res.json({
        message: 'Payslip PDF already exists',
        data: {
          payslipId: id,
          exists: true,
          size: fileInfo.size,
          lastModified: fileInfo.lastModified
        }
      });
    }
  }
  
  const result = await service.generatePayslipPdf(id, template, {
    regenerate,
    userId: req.user?.id
  });
  
  res.status(201).json({
    message: 'Payslip PDF generated successfully',
    data: result
  });
});

// POST /api/payslips/:id/email
exports.emailPayslip = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { template, subject, cc, bcc } = req.body;
  
  await checkPayslipAccess(req, id);
  
  // Check permissions to email payslips
  if (!['admin', 'hr_manager', 'payroll_officer'].includes(req.user?.role)) {
    return res.status(403).json({ message: 'Insufficient permissions to email payslips' });
  }
  
  const service = getService(req);
  
  const result = await service.emailPayslip(id, {
    template,
    subject,
    cc,
    bcc,
    sentBy: req.user?.id
  });
  
  res.json({
    message: 'Payslip emailed successfully',
    data: result
  });
});

// GET /api/payroll/runs/:runId/payslips
exports.getRunPayslips = asyncHandler(async (req, res) => {
  const { runId } = req.params;
  const { page = 1, pageSize = 20, search } = req.query;
  
  // Verify access to the run
  const run = await req.tenantDb('payroll_runs')
    .where('id', runId)
    .first();
    
  if (!run) {
    return res.status(404).json({ message: 'Payroll run not found' });
  }
  
  // Build query
  let query = req.tenantDb('payslips')
    .leftJoin('employees', 'payslips.employee_id', 'employees.id')
    .leftJoin('departments', 'employees.department_id', 'departments.id')
    .select(
      'payslips.id',
      'payslips.employee_id',
      'payslips.gross',
      'payslips.net',
      'payslips.created_at',
      'employees.first_name',
      'employees.last_name',
      'employees.email',
      'departments.name as department_name'
    )
    .where('payslips.run_id', runId);
    
  if (search) {
    query = query.where(function() {
      this.where('employees.first_name', 'ilike', `%${search}%`)
          .orWhere('employees.last_name', 'ilike', `%${search}%`)
          .orWhereRaw('CAST(payslips.employee_id AS TEXT) ILIKE ?', [`%${search}%`]);
    });
  }
  
  // Apply role-based filtering
  const userRole = req.user?.role;
  if (!['admin', 'hr_manager', 'payroll_officer'].includes(userRole)) {
    // Regular employees can only see their own payslips
    query = query.where('employees.user_id', req.user?.id);
  }
  
  const offset = (page - 1) * pageSize;
  const payslips = await query
    .orderBy('employees.last_name', 'asc')
    .limit(pageSize)
    .offset(offset);
    
  const totalQuery = query.clone().clearSelect().clearOrder();
  const [{ count }] = await totalQuery.count('* as count');
  
  res.json({
    data: payslips,
    pagination: {
      page: parseInt(page),
      pageSize: parseInt(pageSize),
      total: parseInt(count),
      totalPages: Math.ceil(count / pageSize)
    }
  });
});

// POST /api/payroll/runs/:runId/payslips/generate
exports.generateRunPayslips = asyncHandler(async (req, res) => {
  const { runId } = req.params;
  const { template = 'default', regenerate = false } = req.body;
  
  // Check permissions
  if (!['admin', 'hr_manager', 'payroll_officer'].includes(req.user?.role)) {
    return res.status(403).json({ message: 'Insufficient permissions to generate payslips' });
  }
  
  // Verify run exists
  const run = await req.tenantDb('payroll_runs')
    .where('id', runId)
    .first();
    
  if (!run) {
    return res.status(404).json({ message: 'Payroll run not found' });
  }
  
  const service = getService(req);
  
  const result = await service.generateRunPayslips(runId, template, {
    regenerate,
    userId: req.user?.id
  });
  
  res.json({
    message: 'Payslip generation completed',
    data: result
  });
});

// POST /api/payroll/runs/:runId/payslips/email
exports.emailRunPayslips = asyncHandler(async (req, res) => {
  const { runId } = req.params;
  const { template, subject, cc, bcc, filterEmails = [] } = req.body;
  
  // Check permissions
  if (!['admin', 'hr_manager', 'payroll_officer'].includes(req.user?.role)) {
    return res.status(403).json({ message: 'Insufficient permissions to email payslips' });
  }
  
  // Verify run exists and is finalized
  const run = await req.tenantDb('payroll_runs')
    .where('id', runId)
    .first();
    
  if (!run) {
    return res.status(404).json({ message: 'Payroll run not found' });
  }
  
  if (run.status !== 'finalized') {
    return res.status(400).json({ 
      message: 'Can only email payslips for finalized payroll runs' 
    });
  }
  
  const service = getService(req);
  
  const result = await service.emailRunPayslips(runId, {
    template,
    subject,
    cc,
    bcc,
    filterEmails,
    sentBy: req.user?.id
  });
  
  res.json({
    message: 'Payslip emailing completed',
    data: result
  });
});

// GET /api/payroll/runs/:runId/payslips/archive
exports.downloadRunArchive = asyncHandler(async (req, res) => {
  const { runId } = req.params;
  const { template = 'default' } = req.query;
  
  // Check permissions
  if (!['admin', 'hr_manager', 'payroll_officer'].includes(req.user?.role)) {
    return res.status(403).json({ message: 'Insufficient permissions to download payslip archives' });
  }
  
  // Verify run exists
  const run = await req.tenantDb('payroll_runs')
    .where('id', runId)
    .first();
    
  if (!run) {
    return res.status(404).json({ message: 'Payroll run not found' });
  }
  
  const service = getService(req);
  
  try {
    const archiveResult = await service.createRunArchive(runId, { template });
    
    // Set headers for file download
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${archiveResult.archiveName}"`);
    res.setHeader('Content-Length', archiveResult.size);
    
    // Stream the archive
    const fileStream = fs.createReadStream(archiveResult.archivePath);
    fileStream.pipe(res);
    
    // Clean up archive file after streaming (optional)
    fileStream.on('end', () => {
      setTimeout(() => {
        try {
          fs.unlinkSync(archiveResult.archivePath);
        } catch (error) {
          logger.warn('Failed to cleanup archive file', {
            archivePath: archiveResult.archivePath,
            error: error.message
          });
        }
      }, 5000);
    });
    
  } catch (error) {
    logger.error('Failed to create payslip archive', {
      tenantId: req.tenantId,
      runId,
      userId: req.user?.id,
      error: error.message
    });
    throw error;
  }
});

// GET /api/payroll/runs/:runId/payslips/status
exports.getPayslipGenerationStatus = asyncHandler(async (req, res) => {
  const { runId } = req.params;
  
  // Verify run exists
  const run = await req.tenantDb('payroll_runs')
    .where('id', runId)
    .first();
    
  if (!run) {
    return res.status(404).json({ message: 'Payroll run not found' });
  }
  
  const service = getService(req);
  
  // Get total payslips count
  const [{ count: totalCount }] = await req.tenantDb('payslips')
    .where('run_id', runId)
    .count('* as count');
  
  let generatedCount = 0;
  let totalSize = 0;
  
  if (totalCount > 0) {
    // Check how many PDFs exist
    const payslips = await req.tenantDb('payslips')
      .where('run_id', runId)
      .select('id');
      
    for (const payslip of payslips) {
      const fileInfo = await service.getPayslipFile(payslip.id);
      if (fileInfo.exists) {
        generatedCount++;
        totalSize += fileInfo.size;
      }
    }
  }
  
  res.json({
    data: {
      runId,
      totalCount: parseInt(totalCount),
      generatedCount,
      pendingCount: totalCount - generatedCount,
      percentComplete: totalCount > 0 ? Math.round((generatedCount / totalCount) * 100) : 0,
      totalSize,
      allGenerated: generatedCount === totalCount && totalCount > 0
    }
  });
});

// DELETE /api/payslips/:id/pdf
exports.deletePayslipPdf = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  await checkPayslipAccess(req, id);
  
  // Check permissions
  if (!['admin', 'hr_manager', 'payroll_officer'].includes(req.user?.role)) {
    return res.status(403).json({ message: 'Insufficient permissions to delete payslip PDFs' });
  }
  
  const service = getService(req);
  
  const fileInfo = await service.getPayslipFile(id);
  
  if (!fileInfo.exists) {
    return res.status(404).json({ message: 'Payslip PDF not found' });
  }
  
  try {
    fs.unlinkSync(fileInfo.filePath);
    
    logger.info('Payslip PDF deleted', {
      tenantId: req.tenantId,
      payslipId: id,
      userId: req.user?.id,
      filePath: fileInfo.filePath
    });
    
    res.json({ message: 'Payslip PDF deleted successfully' });
  } catch (error) {
    logger.error('Failed to delete payslip PDF', {
      tenantId: req.tenantId,
      payslipId: id,
      userId: req.user?.id,
      error: error.message
    });
    throw error;
  }
});

// POST /api/admin/payslips/cleanup
exports.cleanupOldPayslips = asyncHandler(async (req, res) => {
  const { olderThanDays = 90 } = req.body;
  
  // Admin only
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  
  const service = getService(req);
  
  const result = await service.cleanupOldFiles(olderThanDays);
  
  res.json({
    message: 'Cleanup completed',
    data: result
  });
});

module.exports = {
  getPayslip: exports.getPayslip,
  viewPayslipPdf: exports.viewPayslipPdf,
  generatePayslipPdf: exports.generatePayslipPdf,
  emailPayslip: exports.emailPayslip,
  getRunPayslips: exports.getRunPayslips,
  generateRunPayslips: exports.generateRunPayslips,
  emailRunPayslips: exports.emailRunPayslips,
  downloadRunArchive: exports.downloadRunArchive,
  getPayslipGenerationStatus: exports.getPayslipGenerationStatus,
  deletePayslipPdf: exports.deletePayslipPdf,
  cleanupOldPayslips: exports.cleanupOldPayslips
};
