const PayrollRunService = require('../services/payrollRunService');
const { asyncHandler } = require('../middleware/errorHandler');

function getService(req) {
  if (!req.tenantDb) throw new Error('Tenant database not available on request');
  return new PayrollRunService(req.tenantDb, req.tenantId, req.user);
}

// POST /api/payroll/run
exports.runPayroll = asyncHandler(async (req, res) => {
  const {
    year, month, employeeIds = [], options = {},
  } = req.body || {};

  // Enforce RBAC: only HR Manager/Admin can finalize or set approved state directly
  const role = req.user?.role;
  const canApprove = role === 'admin' || role === 'hr_manager';
  if (options && options.finalize && !canApprove) {
    return res.status(403).json({ message: 'Only HR Manager or Admin can finalize payroll runs.' });
  }
  const sanitizedOptions = { ...options };
  if (!canApprove && sanitizedOptions.workflow_status === 'approved') {
    sanitizedOptions.workflow_status = 'pending_approval';
  }

  const service = getService(req);
  const result = await service.runPayroll({
    year: Number(year),
    month: Number(month),
    employeeIds: Array.isArray(employeeIds) ? employeeIds : [],
    options: {
      dryRun: !!sanitizedOptions.dryRun,
      finalize: !!sanitizedOptions.finalize,
      workflow_status: sanitizedOptions.workflow_status,
      description: sanitizedOptions.description,
      metadata: sanitizedOptions.metadata,
    },
  });

  const status = result.dryRun ? 200 : 201;
  res.status(status).json({ data: result });
});

// GET /api/payroll/runs
exports.listRuns = asyncHandler(async (req, res) => {
  const {
    year, month, status, page, pageSize,
  } = req.query;
  const service = getService(req);
  const data = await service.listRuns({
    year, month, status, page, pageSize,
  });
  res.status(200).json({ data });
});

// GET /api/payroll/runs/:id
exports.getRun = asyncHandler(async (req, res) => {
  const { id: runIdentifier } = req.params;
  const service = getService(req);
  
  // Resolve run number or UUID to UUID
  const id = await service.resolveRunId(runIdentifier);
  if (!id) {
    return res.status(404).json({ message: 'Payroll run not found' });
  }
  
  const run = await service.getRunById(id);
  if (!run) return res.status(404).json({ message: 'Payroll run not found' });
  res.status(200).json({ data: run });
});

// GET /api/payroll/runs/:id/payslips
exports.listRunPayslips = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { page, pageSize } = req.query;
  const service = getService(req);
  const data = await service.listRunPayslips(id, { page, pageSize });
  res.status(200).json({ data });
});

// GET /api/payroll/payslips/:id
exports.getPayslip = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const service = getService(req);
  const slip = await service.getPayslipById(id);
  if (!slip) return res.status(404).json({ message: 'Payslip not found' });
  res.status(200).json({ data: slip });
});

// POST /api/payroll/runs/:id/finalize
exports.finalizeRun = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const service = getService(req);
  const updated = await service.finalizeRun(id);

  // After successful finalization, generate payslip PDFs (best-effort)
  try {
    const mainDb = require('../config/database').db;
    const tenant = await mainDb('tenants').where({ id: req.tenantId }).first();
    const baseDir = require('path').resolve(__dirname, '../../storage/payslips');
    await generatePayslipsForRun(req.tenantDb, id, tenant, baseDir);
  } catch (_) { /* ignore PDF generation errors */ }

  res.status(200).json({ data: updated });
});

exports.submitRun = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const service = getService(req);
  const updated = await service.submitForApproval(id);
  res.status(200).json({ data: updated });
});

exports.approveRun = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const service = getService(req);
  const updated = await service.approveRun(id);
  res.status(200).json({ data: updated });
});

exports.rejectRun = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body || {};
  const service = getService(req);
  const updated = await service.rejectRun(id, reason);
  res.status(200).json({ data: updated });
});

const { addPayrollRunJob } = require('../queues/payrollQueue');
const PayrollExportService = require('../services/payrollExportService');
const { generatePayslipsForRun } = require('../services/payslipPdfService');

// POST /api/payroll/runs/:id/export/:kind.csv
exports.exportRunCsv = asyncHandler(async (req, res) => {
  const { id: runIdentifier, kind } = { id: req.params.id, kind: req.params.kind };
  const format = (req.query?.format || 'generic').toString().toLowerCase();
  const delimiter = (req.query?.delimiter || 'csv').toString().toLowerCase(); // csv | tab
  const ref = req.query?.ref ? String(req.query.ref) : null;
  const validateAccounts = String(req.query?.validateAccounts || 'false').toLowerCase() === 'true';

  // Resolve run number or UUID to UUID
  const service = getService(req);
  const id = await service.resolveRunId(runIdentifier);
  if (!id) {
    return res.status(404).json({ message: 'Payroll run not found' });
  }

  const svc = new PayrollExportService(req.tenantDb);
  let csv;
  let filename;
  switch ((kind || '').toLowerCase()) {
    case 'bank': {
      csv = await svc.exportBankCsvByFormat(id, format, { delimiter, ref, validateAccounts });
      filename = `bank_${format}_${id}.${delimiter === 'tab' ? 'tsv' : 'csv'}`;
      break;
    }
    case 'statutory': {
      csv = await svc.exportStatutoryCsvByFormat(id, format, { delimiter });
      filename = `statutory_${format}_${id}.${delimiter === 'tab' ? 'tsv' : 'csv'}`;
      break;
    }
    case 'gl': {
      csv = await svc.exportGlCsvByFormat(id, format, { delimiter, ref });
      filename = `gl_${format}_${id}.${delimiter === 'tab' ? 'tsv' : 'csv'}`;
      break;
    }
    default:
      return res.status(400).json({ message: 'Unknown export kind' });
  }
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(csv);
});

// GET /api/payroll/runs/:id/payslips.zip
exports.exportPayslipsZip = asyncHandler(async (req, res) => {
  const { id } = req.params;
  // Ensure run exists
  const run = await req.tenantDb('payroll_runs').where({ id }).first();
  if (!run) return res.status(404).json({ message: 'Payroll run not found' });

  // Ensure PDFs exist (best-effort generate)
  const mainDb = require('../config/database').db;
  const tenant = await mainDb('tenants').where({ id: req.tenantId }).first();
  const path = require('path');
  const fs = require('fs');
  const baseDir = path.resolve(__dirname, '../../storage/payslips');
  const outDir = await generatePayslipsForRun(req.tenantDb, id, tenant, baseDir);

  // Stream zip
  const archiver = require('archiver');
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="payslips_run_${id}.zip"`);
  const archive = archiver('zip', { zlib: { level: 9 } });
  archive.on('error', (err) => { try { res.status(500).end(); } catch (_) {} });
  archive.pipe(res);

  if (fs.existsSync(outDir)) {
    archive.directory(outDir, false);
  } else {
    // If directory missing, add a placeholder note
    archive.append('No payslips generated.', { name: 'README.txt' });
  }
  await archive.finalize();
});

// GET /api/payroll/runs/:id/payslips/status
exports.getPayslipsStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const totalRow = await req.tenantDb('payslips').where({ run_id: id }).count('* as c').first();
  const total = Number(totalRow?.c || 0);

  const fs = require('fs');
  const path = require('path');
  const baseDir = path.resolve(__dirname, '../../storage/payslips');
  const outDir = path.join(baseDir, req.tenantId || 'tenant', String(id));
  let generated = 0;
  try {
    if (fs.existsSync(outDir)) {
      generated = (fs.readdirSync(outDir) || []).filter((f) => f.toLowerCase().endsWith('.pdf')).length;
    }
  } catch (_) { /* ignore */ }
  res.status(200).json({ data: { total, generated, pending: Math.max(0, total - generated) } });
});

// POST /api/payroll/runs/:id/email-payslips
exports.emailPayslips = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    dryRun = true, limit = 10, testAddress = '', employeeIds = [], confirmAll = false,
  } = req.body || {};

  // Ensure run exists and finalized
  const run = await req.tenantDb('payroll_runs').where({ id }).first();
  if (!run) return res.status(404).json({ message: 'Payroll run not found' });
  if (run.status !== 'finalized') return res.status(409).json({ message: 'Run must be finalized before emailing payslips' });

  // Fetch payslips + employee emails
  let q = req.tenantDb('payslips as p')
    .leftJoin('employees as e', 'e.id', 'p.employee_id')
    .select('p.id as payslip_id', 'p.run_id', 'e.email as to_email', 'e.first_name', 'e.last_name');
  q = q.where('p.run_id', id);
  if (Array.isArray(employeeIds) && employeeIds.length > 0) {
    q = q.whereIn('p.employee_id', employeeIds);
  }
  const rows = await q;

  // Prepare PDFs
  const { db: mainDb } = require('../config/database');
  const tenant = await mainDb('tenants').where({ id: req.tenantId }).first();
  const path = require('path');
  const fs = require('fs');
  const baseDir = path.resolve(__dirname, '../../storage/payslips');
  const outDir = path.join(baseDir, tenant?.id || 'tenant', String(id));
  const { generatePayslipPdf } = require('../services/payslipPdfService');

  const recipients = [];
  for (const r of rows) {
    // Skip if missing email
    if (!r.to_email || !String(r.to_email).includes('@')) continue;
    const pdfPath = path.join(outDir, `${r.payslip_id}.pdf`);
    if (!fs.existsSync(pdfPath)) {
      const payslipRow = await req.tenantDb('payslips').where({ id: r.payslip_id }).first();
      if (payslipRow) {
        try { await generatePayslipPdf(payslipRow, tenant, pdfPath); } catch (_) {}
      }
    }
    recipients.push({ to: r.to_email, pdfPath, name: `${r.first_name || ''} ${r.last_name || ''}`.trim() || 'Employee' });
  }

  const totalCandidates = recipients.length;
  const cap = confirmAll ? totalCandidates : Math.min(Number(limit) || 10, totalCandidates);
  const list = recipients.slice(0, cap);

  if (dryRun) {
    return res.status(200).json({ data: { dryRun: true, totalCandidates, planned: list.length } });
  }

  // Email configuration
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.FROM_EMAIL || 'no-reply@example.com';

  if (!host || !user || !pass) {
    return res.status(503).json({ message: 'Email not configured (SMTP_HOST/SMTP_USER/SMTP_PASS required)' });
  }

  const nodemailer = require('nodemailer');
  const transporter = nodemailer.createTransport({
    host, port, secure: port === 465, auth: { user, pass },
  });

  let sent = 0; const failures = [];
  for (const rec of list) {
    try {
      const to = testAddress || rec.to;
      const subject = `Payslip — Run ${id}`;
      const text = `Dear ${rec.name},\n\nAttached is your payslip for run ${id}.`;
      const attachments = [{ filename: `payslip_${rec.name.replace(/\s+/g, '_')}.pdf`, path: rec.pdfPath, contentType: 'application/pdf' }];
      // eslint-disable-next-line no-await-in-loop
      await transporter.sendMail({
        from, to, subject, text, attachments,
      });
      sent += 1;
    } catch (e) {
      failures.push({ to: rec.to, error: e.message });
    }
  }

  return res.status(200).json({
    data: {
      totalCandidates, attempted: list.length, sent, failures,
    },
  });
});

// POST /api/payroll/run/async
exports.runPayrollAsync = asyncHandler(async (req, res) => {
  const {
    year, month, employeeIds = [], options = {},
  } = req.body || {};
  const { tenantId } = req;
  const requestedBy = req.user?.id || null;

  if (!Number.isInteger(Number(year)) || !Number.isInteger(Number(month))) {
    return res.status(400).json({ message: 'year and month are required as integers' });
  }

  // Enforce RBAC for async as well
  const role = req.user?.role;
  const canApprove = role === 'admin' || role === 'hr_manager';
  if (options && options.finalize && !canApprove) {
    return res.status(403).json({ message: 'Only HR Manager or Admin can finalize payroll runs.' });
  }
  const sanitizedOptions = { ...options };
  if (!canApprove && sanitizedOptions.workflow_status === 'approved') {
    sanitizedOptions.workflow_status = 'pending_approval';
  }

  const job = await addPayrollRunJob({
    tenantId, year: Number(year), month: Number(month), employeeIds, options: sanitizedOptions, requestedBy,
  });
  res.status(202)
    .set('Location', `/api/jobs/${job.id}`)
    .json({ jobId: job.id, status: 'queued' });
});
