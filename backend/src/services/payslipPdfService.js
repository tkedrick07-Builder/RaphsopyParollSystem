const fs = require('fs');
const path = require('path');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const moment = require('moment');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');
const nodemailer = require('nodemailer');
const archiver = require('archiver');

function ensureDirSync(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function fmt(n) {
  const num = Number(n || 0);
  return `ZMW ${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

async function drawKeyValue(page, font, x, y, key, val, opts = {}) {
  const keyColor = opts.keyColor || rgb(0.7, 0.75, 0.85);
  const valColor = opts.valColor || rgb(0.95, 0.95, 0.97);
  page.drawText(key, {
    x, y, size: 10, font, color: keyColor,
  });
  page.drawText(val, {
    x, y: y - 14, size: 12, font, color: valColor,
  });
}

async function generatePayslipPdf(payslipRow, tenant, outputFile) {
  // payslipRow should include: period_year, period_month, earnings, deductions, gross, net, details
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]); // A4 portrait
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  // Header
  const heading = `${tenant?.name || 'Company'} — Payslip`;
  page.drawText(heading, {
    x: 50, y: 790, size: 18, font: bold, color: rgb(0.95, 0.95, 0.97),
  });
  const period = `${payslipRow.period_year}-${String(payslipRow.period_month).padStart(2, '0')}`;
  page.drawText(`Period: ${period}`, {
    x: 50, y: 770, size: 12, font, color: rgb(0.85, 0.9, 0.97),
  });

  // Employee block
  const emp = payslipRow.details?.employee || {};
  const leftX = 50;
  let y = 730;
  await drawKeyValue(page, font, leftX, y, 'Employee', `${emp.first_name || ''} ${emp.last_name || ''}`);
  await drawKeyValue(page, font, leftX + 220, y, 'Employee ID', emp.id || '');
  y -= 50;

  // Earnings & Deductions
  const earnings = payslipRow.earnings || {};
  const deductions = payslipRow.deductions || {};

  page.drawText('Earnings', {
    x: leftX, y, size: 14, font: bold, color: rgb(0.95, 0.95, 0.97),
  });
  page.drawText('Deductions', {
    x: leftX + 220, y, size: 14, font: bold, color: rgb(0.95, 0.95, 0.97),
  });
  y -= 24;
  page.drawText('Basic', {
    x: leftX, y, size: 12, font, color: rgb(0.85, 0.9, 0.97),
  });
  page.drawText(fmt(earnings.basic), {
    x: leftX + 120, y, size: 12, font, color: rgb(0.95, 0.95, 0.97),
  });
  page.drawText('Taxable Allowances', {
    x: leftX, y: y - 18, size: 12, font, color: rgb(0.85, 0.9, 0.97),
  });
  page.drawText(fmt(earnings.allowances_breakdown?.taxable || 0), {
    x: leftX + 120, y: y - 18, size: 12, font, color: rgb(0.95, 0.95, 0.97),
  });
  page.drawText('Non-taxable Allowances', {
    x: leftX, y: y - 36, size: 12, font, color: rgb(0.85, 0.9, 0.97),
  });
  page.drawText(fmt(earnings.allowances_breakdown?.non_taxable || 0), {
    x: leftX + 120, y: y - 36, size: 12, font, color: rgb(0.95, 0.95, 0.97),
  });

  page.drawText('PAYE', {
    x: leftX + 220, y, size: 12, font, color: rgb(0.85, 0.9, 0.97),
  });
  page.drawText(fmt(deductions.paye), {
    x: leftX + 220 + 140, y, size: 12, font, color: rgb(0.95, 0.95, 0.97),
  });
  page.drawText('NAPSA (Employee)', {
    x: leftX + 220, y: y - 18, size: 12, font, color: rgb(0.85, 0.9, 0.97),
  });
  page.drawText(fmt(deductions.napsa_employee), {
    x: leftX + 220 + 140, y: y - 18, size: 12, font, color: rgb(0.95, 0.95, 0.97),
  });
  page.drawText('NHIMA (Employee)', {
    x: leftX + 220, y: y - 36, size: 12, font, color: rgb(0.85, 0.9, 0.97),
  });
  page.drawText(fmt(deductions.nhima_employee), {
    x: leftX + 220 + 140, y: y - 36, size: 12, font, color: rgb(0.95, 0.95, 0.97),
  });

  y -= 72;
  // Totals
  page.drawText('Totals', {
    x: leftX, y, size: 14, font: bold, color: rgb(0.95, 0.95, 0.97),
  });
  y -= 20;
  page.drawText('Gross', {
    x: leftX, y, size: 12, font, color: rgb(0.85, 0.9, 0.97),
  });
  page.drawText(fmt(payslipRow.gross), {
    x: leftX + 120, y, size: 12, font, color: rgb(0.95, 0.95, 0.97),
  });
  page.drawText('Total Deductions', {
    x: leftX, y: y - 18, size: 12, font, color: rgb(0.85, 0.9, 0.97),
  });
  const totalDeds = (Number(deductions.paye || 0) + Number(deductions.napsa_employee || 0) + Number(deductions.nhima_employee || 0) + Number(deductions.other || 0));
  page.drawText(fmt(totalDeds), {
    x: leftX + 120, y: y - 18, size: 12, font, color: rgb(0.95, 0.95, 0.97),
  });
  page.drawText('Net Pay', {
    x: leftX, y: y - 36, size: 12, font: bold, color: rgb(0.85, 0.9, 0.97),
  });
  page.drawText(fmt(payslipRow.net), {
    x: leftX + 120, y: y - 36, size: 12, font: bold, color: rgb(0.95, 0.95, 0.97),
  });

  // Employer contributions
  const er = payslipRow.details?.employerContributions || {};
  page.drawText('Employer Contributions', {
    x: leftX + 220, y, size: 14, font: bold, color: rgb(0.95, 0.95, 0.97),
  });
  page.drawText('NAPSA (Employer)', {
    x: leftX + 220, y: y - 20, size: 12, font, color: rgb(0.85, 0.9, 0.97),
  });
  page.drawText(fmt(er.napsa || 0), {
    x: leftX + 220 + 140, y: y - 20, size: 12, font, color: rgb(0.95, 0.95, 0.97),
  });
  page.drawText('NHIMA (Employer)', {
    x: leftX + 220, y: y - 38, size: 12, font, color: rgb(0.85, 0.9, 0.97),
  });
  page.drawText(fmt(er.nhima || 0), {
    x: leftX + 220 + 140, y: y - 38, size: 12, font, color: rgb(0.95, 0.95, 0.97),
  });

  // Footer
  page.drawText('This payslip is generated by Rapsody Payroll System', {
    x: 50, y: 40, size: 9, font, color: rgb(0.7, 0.75, 0.85),
  });

  const pdfBytes = await doc.save();
  ensureDirSync(path.dirname(outputFile));
  fs.writeFileSync(outputFile, pdfBytes);
  return outputFile;
}

async function generatePayslipsForRun(db, runId, tenant, baseDir) {
  const rows = await db('payslips').where({ run_id: runId }).orderBy('created_at', 'asc');
  const outDir = path.join(baseDir, tenant?.id || 'tenant', String(runId));
  ensureDirSync(outDir);
  for (const p of rows) {
    const out = path.join(outDir, `${p.id}.pdf`);
    try {
      await generatePayslipPdf(p, tenant, out);
    } catch (e) {
      // continue on single failure
    }
  }
  return outDir;
}

/**
 * Enhanced PayslipPdfService with comprehensive functionality
 */
class PayslipPdfService {
  constructor(tenantDb, tenantId) {
    this.db = tenantDb;
    this.tenantId = tenantId;
    this.baseDir = path.resolve(__dirname, '../../storage/payslips');
    this.templatesDir = path.resolve(__dirname, '../templates/payslips');
  }

  /**
   * Generate single payslip PDF with enhanced template support
   */
  async generatePayslipPdf(payslipId, templateName = 'default', options = {}) {
    try {
      // Fetch payslip data with employee and run details
      const payslip = await this.db('payslips')
        .leftJoin('employees', 'payslips.employee_id', 'employees.id')
        .leftJoin('payroll_runs', 'payslips.run_id', 'payroll_runs.id')
        .leftJoin('departments', 'employees.department_id', 'departments.id')
        .leftJoin('positions', 'employees.position_id', 'positions.id')
        .select(
          'payslips.*',
          'employees.first_name',
          'employees.last_name', 
          'employees.email',
          'employees.basic_salary',
          'departments.name as department_name',
          'positions.title as position_title',
          'payroll_runs.description as run_description',
          'payroll_runs.workflow_status'
        )
        .where('payslips.id', payslipId)
        .first();

      if (!payslip) {
        throw new Error(`Payslip ${payslipId} not found`);
      }

      // Get tenant information
      const mainDb = require('../config/database').db;
      const tenant = await mainDb('tenants').where('id', this.tenantId).first();

      // Generate PDF using template
      const outputFile = path.join(
        this.baseDir,
        this.tenantId,
        payslip.run_id,
        `${payslipId}.pdf`
      );

      await this._generatePdfFromTemplate(payslip, tenant, outputFile, templateName, options);
      
      logger.info(`Generated payslip PDF: ${payslipId}`, {
        tenantId: this.tenantId,
        payslipId,
        runId: payslip.run_id,
        templateName
      });

      return {
        payslipId,
        filePath: outputFile,
        fileName: `payslip_${payslip.employee_number || payslip.employee_id}_${payslip.period_year}_${String(payslip.period_month).padStart(2, '0')}.pdf`,
        size: fs.statSync(outputFile).size
      };
    } catch (error) {
      logger.error('Failed to generate payslip PDF', {
        tenantId: this.tenantId,
        payslipId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Generate PDFs for entire payroll run with progress tracking
   */
  async generateRunPayslips(runId, templateName = 'default', options = {}) {
    try {
      const startTime = Date.now();
      
      // Get all payslips for the run
      const payslips = await this.db('payslips')
        .where('run_id', runId)
        .orderBy('created_at', 'asc');

      if (!payslips.length) {
        throw new Error(`No payslips found for run ${runId}`);
      }

      const results = {
        runId,
        totalCount: payslips.length,
        successCount: 0,
        failureCount: 0,
        generatedFiles: [],
        errors: [],
        outputDirectory: path.join(this.baseDir, this.tenantId, runId)
      };

      // Generate PDFs with progress tracking
      for (let i = 0; i < payslips.length; i++) {
        const payslip = payslips[i];
        try {
          const result = await this.generatePayslipPdf(payslip.id, templateName, {
            ...options,
            batchMode: true,
            progress: {
              current: i + 1,
              total: payslips.length,
              percentage: Math.round(((i + 1) / payslips.length) * 100)
            }
          });
          
          results.generatedFiles.push(result);
          results.successCount++;
        } catch (error) {
          results.errors.push({
            payslipId: payslip.id,
            employeeId: payslip.employee_id,
            error: error.message
          });
          results.failureCount++;
        }
      }

      const duration = Date.now() - startTime;
      
      logger.info('Completed run payslip generation', {
        tenantId: this.tenantId,
        runId,
        ...results,
        duration
      });

      return results;
    } catch (error) {
      logger.error('Failed to generate run payslips', {
        tenantId: this.tenantId,
        runId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Email payslip to employee
   */
  async emailPayslip(payslipId, options = {}) {
    try {
      // Generate PDF if it doesn't exist
      const pdfResult = await this.generatePayslipPdf(payslipId, options.template);
      
      // Get payslip and employee data
      const payslip = await this.db('payslips')
        .leftJoin('employees', 'payslips.employee_id', 'employees.id')
        .select(
          'payslips.*',
          'employees.first_name',
          'employees.last_name',
          'employees.email'
        )
        .where('payslips.id', payslipId)
        .first();

      if (!payslip.email) {
        throw new Error('Employee email not found');
      }

      // Get tenant info for email configuration
      const mainDb = require('../config/database').db;
      const tenant = await mainDb('tenants').where('id', this.tenantId).first();

      // Create email transporter
      const transporter = nodemailer.createTransporter({
        host: process.env.SMTP_HOST || 'localhost',
        port: process.env.SMTP_PORT || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });

      // Prepare email content
      const periodName = moment(`${payslip.period_year}-${payslip.period_month}`, 'YYYY-M').format('MMMM YYYY');
      const subject = options.subject || `Payslip for ${periodName} - ${tenant?.name || 'Company'}`;
      
      const emailContent = this._generateEmailTemplate(payslip, tenant, options);

      // Send email
      const mailOptions = {
        from: process.env.SMTP_FROM || `"${tenant?.name || 'Payroll System'}" <noreply@${tenant?.slug || 'company'}.com>`,
        to: payslip.email,
        subject,
        html: emailContent,
        attachments: [
          {
            filename: pdfResult.fileName,
            path: pdfResult.filePath,
            contentType: 'application/pdf'
          }
        ]
      };

      if (options.cc) mailOptions.cc = options.cc;
      if (options.bcc) mailOptions.bcc = options.bcc;

      const emailResult = await transporter.sendMail(mailOptions);

      logger.info('Payslip emailed successfully', {
        tenantId: this.tenantId,
        payslipId,
        employeeEmail: payslip.email,
        messageId: emailResult.messageId
      });

      return {
        payslipId,
        email: payslip.email,
        messageId: emailResult.messageId,
        fileName: pdfResult.fileName
      };
    } catch (error) {
      logger.error('Failed to email payslip', {
        tenantId: this.tenantId,
        payslipId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Email all payslips for a run
   */
  async emailRunPayslips(runId, options = {}) {
    try {
      const startTime = Date.now();
      
      // Get all payslips with employee emails
      const payslips = await this.db('payslips')
        .leftJoin('employees', 'payslips.employee_id', 'employees.id')
        .select(
          'payslips.id',
          'payslips.employee_id',
          'employees.email',
          'employees.first_name',
          'employees.last_name'
        )
        .where('payslips.run_id', runId)
        .whereNotNull('employees.email');

      const results = {
        runId,
        totalCount: payslips.length,
        successCount: 0,
        failureCount: 0,
        emailResults: [],
        errors: []
      };

      // Send emails with progress tracking
      for (const payslip of payslips) {
        try {
          const emailResult = await this.emailPayslip(payslip.id, {
            ...options,
            batchMode: true
          });
          
          results.emailResults.push(emailResult);
          results.successCount++;
        } catch (error) {
          results.errors.push({
            payslipId: payslip.id,
            employeeId: payslip.employee_id,
            email: payslip.email,
            error: error.message
          });
          results.failureCount++;
        }
      }

      const duration = Date.now() - startTime;
      
      logger.info('Completed run payslip emailing', {
        tenantId: this.tenantId,
        runId,
        ...results,
        duration
      });

      return results;
    } catch (error) {
      logger.error('Failed to email run payslips', {
        tenantId: this.tenantId,
        runId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Create ZIP archive of all payslips for a run
   */
  async createRunArchive(runId, options = {}) {
    try {
      const runPayslips = await this.generateRunPayslips(runId, options.template);
      
      const outputDir = runPayslips.outputDirectory;
      const archiveName = `payslips_run_${runId}_${Date.now()}.zip`;
      const archivePath = path.join(this.baseDir, this.tenantId, archiveName);
      
      ensureDirSync(path.dirname(archivePath));

      return new Promise((resolve, reject) => {
        const output = fs.createWriteStream(archivePath);
        const archive = archiver('zip', { zlib: { level: 9 } });

        output.on('close', () => {
          resolve({
            archivePath,
            archiveName,
            size: archive.pointer(),
            fileCount: runPayslips.successCount
          });
        });

        archive.on('error', reject);
        archive.pipe(output);

        // Add all successfully generated PDFs
        runPayslips.generatedFiles.forEach(file => {
          archive.file(file.filePath, { name: file.fileName });
        });

        archive.finalize();
      });
    } catch (error) {
      logger.error('Failed to create run archive', {
        tenantId: this.tenantId,
        runId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Get payslip PDF file info
   */
  async getPayslipFile(payslipId) {
    const payslip = await this.db('payslips')
      .where('id', payslipId)
      .first();
    
    if (!payslip) {
      throw new Error(`Payslip ${payslipId} not found`);
    }

    const filePath = path.join(
      this.baseDir,
      this.tenantId,
      payslip.run_id,
      `${payslipId}.pdf`
    );

    const exists = fs.existsSync(filePath);
    
    return {
      payslipId,
      runId: payslip.run_id,
      filePath,
      exists,
      size: exists ? fs.statSync(filePath).size : 0,
      lastModified: exists ? fs.statSync(filePath).mtime : null
    };
  }

  /**
   * Clean up old payslip files
   */
  async cleanupOldFiles(olderThanDays = 90) {
    try {
      const cutoffDate = moment().subtract(olderThanDays, 'days').toDate();
      let deletedCount = 0;
      let deletedSize = 0;

      const tenantDir = path.join(this.baseDir, this.tenantId);
      
      if (!fs.existsSync(tenantDir)) {
        return { deletedCount: 0, deletedSize: 0 };
      }

      const runDirs = fs.readdirSync(tenantDir, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name);

      for (const runDir of runDirs) {
        const runPath = path.join(tenantDir, runDir);
        const runStat = fs.statSync(runPath);
        
        if (runStat.mtime < cutoffDate) {
          // Get size before deletion
          const files = fs.readdirSync(runPath);
          for (const file of files) {
            const filePath = path.join(runPath, file);
            const fileStat = fs.statSync(filePath);
            deletedSize += fileStat.size;
            deletedCount++;
          }
          
          // Delete directory and all contents
          fs.rmSync(runPath, { recursive: true, force: true });
        }
      }

      logger.info('Cleaned up old payslip files', {
        tenantId: this.tenantId,
        deletedCount,
        deletedSize: `${(deletedSize / 1024 / 1024).toFixed(2)} MB`,
        olderThanDays
      });

      return { deletedCount, deletedSize };
    } catch (error) {
      logger.error('Failed to cleanup old payslip files', {
        tenantId: this.tenantId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Generate PDF from template (enhanced version)
   */
  async _generatePdfFromTemplate(payslip, tenant, outputFile, templateName, options = {}) {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 842]); // A4 portrait
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const small = await doc.embedFont(StandardFonts.HelveticaOblique);

    // Enhanced header with company branding
    const companyName = tenant?.name || 'Company';
    const heading = options.customTitle || `${companyName} — Payslip`;
    
    page.drawText(heading, {
      x: 50, y: 790, size: 20, font: bold, color: rgb(0.2, 0.2, 0.2),
    });

    // Company info
    if (tenant?.address) {
      page.drawText(tenant.address, {
        x: 50, y: 770, size: 10, font, color: rgb(0.5, 0.5, 0.5),
      });
    }

    // Period and generation info
    const period = moment(`${payslip.period_year}-${payslip.period_month}`, 'YYYY-M').format('MMMM YYYY');
    page.drawText(`Pay Period: ${period}`, {
      x: 400, y: 790, size: 12, font: bold, color: rgb(0.2, 0.2, 0.2),
    });
    
    page.drawText(`Generated: ${moment().format('DD/MM/YYYY HH:mm')}`, {
      x: 400, y: 775, size: 10, font, color: rgb(0.5, 0.5, 0.5),
    });

    // Employee information section
    let y = 730;
    
    // Draw section header
    page.drawRectangle({
      x: 40, y: y - 5, width: 515, height: 25,
      color: rgb(0.95, 0.95, 0.95),
    });
    
    page.drawText('EMPLOYEE INFORMATION', {
      x: 50, y: y + 5, size: 12, font: bold, color: rgb(0.2, 0.2, 0.2),
    });

    y -= 35;
    
    // Employee details in two columns
    const leftCol = 50;
    const rightCol = 300;
    
    await this._drawField(page, font, leftCol, y, 'Name:', `${payslip.first_name || ''} ${payslip.last_name || ''}`);
    await this._drawField(page, font, rightCol, y, 'Employee No.:', payslip.employee_number || payslip.employee_id);
    y -= 25;
    
    await this._drawField(page, font, leftCol, y, 'Department:', payslip.department_name || 'N/A');
    await this._drawField(page, font, rightCol, y, 'Position:', payslip.position_title || 'N/A');
    y -= 25;
    
    await this._drawField(page, font, leftCol, y, 'Email:', payslip.email || 'N/A');
    y -= 40;

    // Earnings section
    page.drawRectangle({
      x: 40, y: y - 5, width: 515, height: 25,
      color: rgb(0.9, 0.95, 0.9),
    });
    page.drawText('EARNINGS', {
      x: 50, y: y + 5, size: 12, font: bold, color: rgb(0.1, 0.4, 0.1),
    });
    y -= 35;

    // Stacked single-column layout
    const earnings = payslip.earnings || {};
    await this._drawAmountLine(page, font, leftCol, y, 'Basic Salary:', earnings.basic || 0);
    y -= 18;

    const allowancesTaxable = earnings.allowances_breakdown?.taxable || 0;
    const allowancesNonTaxable = earnings.allowances_breakdown?.non_taxable || 0;

    if (allowancesTaxable > 0) {
      await this._drawAmountLine(page, font, leftCol, y, 'Taxable Allowances (Total):', allowancesTaxable);
      y -= 18;
    }

    if (allowancesNonTaxable > 0) {
      await this._drawAmountLine(page, font, leftCol, y, 'Non-taxable Allowances (Total):', allowancesNonTaxable);
      y -= 18;
    }

    // Itemized allowances (from details.adjustments)
    const adjustmentsStack = Array.isArray(payslip.details?.adjustments) ? payslip.details.adjustments : [];
    const allowanceItemsStack = adjustmentsStack.filter(a => a && a.type === 'allowance' && Number(a.amount || 0) > 0);
    for (const adj of allowanceItemsStack) {
      const label = `${(adj.code || 'ALLOW')}${adj.taxable ? '' : ' (non-taxable)'}:`;
      await this._drawAmountLine(page, font, leftCol + 10, y, label, adj.amount || 0, {});
      y -= 16;
    }

    // Deductions section (stacked)
    y -= 10;
    page.drawRectangle({
      x: 40, y: y - 5, width: 515, height: 25,
      color: rgb(0.95, 0.9, 0.9),
    });
    page.drawText('DEDUCTIONS', {
      x: 50, y: y + 5, size: 12, font: bold, color: rgb(0.4, 0.1, 0.1),
    });
    y -= 35;

    const deductionsStack = payslip.deductions || {};
    await this._drawAmountLine(page, font, leftCol, y, 'PAYE Tax:', deductionsStack.paye || 0);
    y -= 18;

    await this._drawAmountLine(page, font, leftCol, y, 'NAPSA (Employee):', deductionsStack.napsa_employee || 0);
    y -= 18;

    await this._drawAmountLine(page, font, leftCol, y, 'NHIMA (Employee):', deductionsStack.nhima_employee || 0);
    y -= 18;

    if (deductionsStack.other && deductionsStack.other > 0) {
      await this._drawAmountLine(page, font, leftCol, y, 'Other Deductions (Total):', deductionsStack.other);
      y -= 18;
    }

    // Itemized non-statutory deductions
    const deductionItemsStack = adjustmentsStack.filter(a => a && a.type === 'deduction' && Number(a.amount || 0) > 0);
    for (const adj of deductionItemsStack) {
      const label = `${adj.code || 'DEDUCT'}:`;
      await this._drawAmountLine(page, font, leftCol + 10, y, label, adj.amount || 0, {});
      y -= 16;
    }

    // Totals section
    y -= 20;
    page.drawText('SUMMARY', { x: 50, y, size: 12, font: bold, color: rgb(0.2, 0.2, 0.2) });
    y -= 20;

    await this._drawAmountLine(page, bold, leftCol, y, 'Gross Pay:', payslip.gross || 0, { bold: true });
    const totalDeductionsStack = (Number(deductionsStack.paye || 0) +
                                 Number(deductionsStack.napsa_employee || 0) +
                                 Number(deductionsStack.nhima_employee || 0) +
                                 Number(deductionsStack.other || 0));
    await this._drawAmountLine(page, bold, leftCol, y - 18, 'Total Deductions:', totalDeductionsStack, { bold: true });
    y -= 40;

    // Net pay banner
    page.drawRectangle({ x: leftCol - 10, y: y - 10, width: 220, height: 30, color: rgb(0.1, 0.3, 0.1) });
    page.drawText('NET PAY:', { x: leftCol, y, size: 14, font: bold, color: rgb(1, 1, 1) });
    page.drawText(this._formatCurrency(payslip.net || 0), { x: leftCol + 90, y, size: 14, font: bold, color: rgb(1, 1, 1) });
    y -= 50;

    // Employer contributions
    const employerContribsStack = payslip.details?.employerContributions || {};
    page.drawText('Employer Contributions', { x: 50, y, size: 12, font: bold, color: rgb(0.2, 0.2, 0.2) });
    y -= 18;
    if (employerContribsStack.napsa > 0) {
      await this._drawAmountLine(page, font, leftCol, y, 'NAPSA (Employer):', employerContribsStack.napsa, {});
      y -= 16;
    }
    if (employerContribsStack.nhima > 0) {
      await this._drawAmountLine(page, font, leftCol, y, 'NHIMA (Employer):', employerContribsStack.nhima, {});
      y -= 16;
    }

    y -= 20;
    // Footer (unchanged)
    page.drawText('This payslip is computer-generated and does not require a signature.', {
      x: 50, y: 80, size: 9, font: small, color: rgb(0.5, 0.5, 0.5),
    });
    
    page.drawText(`Generated by Rapsody Payroll System on ${moment().format('DD/MM/YYYY HH:mm')}`, {
      x: 50, y: 65, size: 8, font: small, color: rgb(0.5, 0.5, 0.5),
    });
    
    if (tenant?.website) {
      page.drawText(tenant.website, {
        x: 50, y: 50, size: 8, font: small, color: rgb(0.5, 0.5, 0.5),
      });
    }

    // Save PDF
    const pdfBytes = await doc.save();
    ensureDirSync(path.dirname(outputFile));
    fs.writeFileSync(outputFile, pdfBytes);
    
    return outputFile;
  }

  /**
   * Helper method to draw field labels and values
   */
  async _drawField(page, font, x, y, label, value, options = {}) {
    const labelColor = options.labelColor || rgb(0.4, 0.4, 0.4);
    const valueColor = options.valueColor || rgb(0.2, 0.2, 0.2);
    
    page.drawText(label, {
      x, y, size: 10, font, color: labelColor,
    });
    
    page.drawText(String(value || ''), {
      x: x + 80, y, size: 11, font, color: valueColor,
    });
  }

  /**
   * Helper method to draw amount lines with currency formatting
   */
  async _drawAmountLine(page, font, x, y, label, amount, options = {}) {
    const labelColor = options.labelColor || rgb(0.3, 0.3, 0.3);
    const amountColor = options.amountColor || rgb(0.1, 0.1, 0.1);
    const size = options.small ? 9 : (options.bold ? 12 : 11);
    
    page.drawText(label, {
      x, y, size, font, color: labelColor,
    });
    
    const formattedAmount = this._formatCurrency(amount);
    page.drawText(formattedAmount, {
      x: x + 130, y, size, font, color: amountColor,
    });
  }

  /**
   * Format currency amount
   */
  _formatCurrency(amount) {
    const num = Number(amount || 0);
    return `ZMW ${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  /**
   * Generate HTML email template for payslip
   */
  _generateEmailTemplate(payslip, tenant, options = {}) {
    const periodName = moment(`${payslip.period_year}-${payslip.period_month}`, 'YYYY-M').format('MMMM YYYY');
    const companyName = tenant?.name || 'Company';
    const employeeName = `${payslip.first_name || ''} ${payslip.last_name || ''}`.trim();
    
    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <title>Payslip - ${periodName}</title>
        <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
            .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .header { text-align: center; border-bottom: 2px solid #e0e0e0; padding-bottom: 20px; margin-bottom: 30px; }
            .company-name { color: #2c3e50; font-size: 24px; font-weight: bold; margin-bottom: 5px; }
            .period { color: #7f8c8d; font-size: 16px; }
            .greeting { font-size: 16px; margin-bottom: 20px; line-height: 1.5; }
            .summary { background-color: #f8f9fa; padding: 20px; border-radius: 6px; margin: 20px 0; }
            .summary-item { display: flex; justify-content: space-between; margin: 10px 0; padding: 8px 0; border-bottom: 1px solid #e9ecef; }
            .summary-item:last-child { border-bottom: none; font-weight: bold; font-size: 18px; color: #27ae60; }
            .amount { font-weight: bold; color: #2c3e50; }
            .footer { margin-top: 30px; text-align: center; color: #7f8c8d; font-size: 14px; line-height: 1.4; }
            .attachment-note { background-color: #e3f2fd; padding: 15px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #2196f3; }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <div class="company-name">${companyName}</div>
                <div class="period">Payslip for ${periodName}</div>
            </div>
            
            <div class="greeting">
                Dear ${employeeName},<br><br>
                Please find your payslip for ${periodName} attached to this email.
            </div>
            
            <div class="summary">
                <div class="summary-item">
                    <span>Gross Pay:</span>
                    <span class="amount">${this._formatCurrency(payslip.gross)}</span>
                </div>
                <div class="summary-item">
                    <span>Total Deductions:</span>
                    <span class="amount">${this._formatCurrency(
                      (payslip.deductions?.paye || 0) + 
                      (payslip.deductions?.napsa_employee || 0) + 
                      (payslip.deductions?.nhima_employee || 0) + 
                      (payslip.deductions?.other || 0)
                    )}</span>
                </div>
                <div class="summary-item">
                    <span>Net Pay:</span>
                    <span class="amount">${this._formatCurrency(payslip.net)}</span>
                </div>
            </div>
            
            <div class="attachment-note">
                📎 Your detailed payslip is attached as a PDF document.
            </div>
            
            <div class="footer">
                This is an automated message from the Rapsody Payroll System.<br>
                Please do not reply to this email.<br><br>
                If you have any questions about your payslip, please contact HR.<br>
                ${tenant?.website ? `Visit us at: ${tenant.website}` : ''}
            </div>
        </div>
    </body>
    </html>
    `;
  }
}

module.exports = {
  PayslipPdfService,
};
