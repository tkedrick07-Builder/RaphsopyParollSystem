/**
 * PayslipPdfService Test Suite
 * Comprehensive tests for payslip PDF generation, emailing, and management
 */

const { PayslipPdfService } = require('../../src/services/payslipPdfService');
const fs = require('fs');
const path = require('path');
const { createMockDb } = require('../helpers/dbMock');

// Mock external dependencies
jest.mock('nodemailer');
jest.mock('archiver');
jest.mock('../../src/utils/logger');

describe('PayslipPdfService', () => {
  let service;
  let mockDb;
  const testTenantId = 'test-tenant-123';
  const testPayslipId = 'test-payslip-456';
  const testRunId = 'test-run-789';

  beforeEach(() => {
    mockDb = createMockDb();
    service = new PayslipPdfService(mockDb, testTenantId);
    
    // Clear any existing test files
    const testDir = path.join(service.baseDir, testTenantId);
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  afterEach(() => {
    // Cleanup test files
    const testDir = path.join(service.baseDir, testTenantId);
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  describe('generatePayslipPdf', () => {
    beforeEach(() => {
      // Mock payslip data
      mockDb.mockQuery('payslips', [
        {
          id: testPayslipId,
          run_id: testRunId,
          employee_id: 'emp-123',
          period_year: 2024,
          period_month: 3,
          gross: 5000.00,
          net: 3750.00,
          earnings: {
            basic: 4500.00,
            allowances: 500.00,
            allowances_breakdown: {
              taxable: 300.00,
              non_taxable: 200.00
            }
          },
          deductions: {
            paye: 900.00,
            napsa_employee: 225.00,
            nhima_employee: 125.00,
            other: 0.00
          },
          details: {
            employee: {
              id: 'emp-123',
              first_name: 'John',
              last_name: 'Doe'
            },
            employerContributions: {
              napsa: 450.00,
              nhima: 250.00,
              total: 700.00
            }
          },
          first_name: 'John',
          last_name: 'Doe',
          email: 'john.doe@example.com',
          employee_number: 'EMP001',
          department_name: 'Engineering',
          position_title: 'Software Developer'
        }
      ]);

      // Mock tenant data
      const mainDb = require('../../src/config/database').db;
      mainDb.mockQuery = jest.fn().mockReturnValue([
        {
          id: testTenantId,
          name: 'Test Company Ltd',
          address: '123 Test Street, Test City',
          website: 'https://testcompany.com'
        }
      ]);
    });

    it('should generate a payslip PDF successfully', async () => {
      const result = await service.generatePayslipPdf(testPayslipId);

      expect(result).toEqual({
        payslipId: testPayslipId,
        filePath: expect.stringContaining(`${testPayslipId}.pdf`),
        fileName: expect.stringMatching(/payslip_EMP001_2024_03\.pdf/),
        size: expect.any(Number)
      });

      // Check that file was created
      expect(fs.existsSync(result.filePath)).toBe(true);
    });

    it('should throw error for non-existent payslip', async () => {
      mockDb.mockQuery('payslips', []); // No payslips

      await expect(service.generatePayslipPdf('non-existent'))
        .rejects
        .toThrow('Payslip non-existent not found');
    });

    it('should use custom template when specified', async () => {
      const result = await service.generatePayslipPdf(testPayslipId, 'custom-template');

      expect(result.payslipId).toBe(testPayslipId);
      expect(fs.existsSync(result.filePath)).toBe(true);
    });
  });

  describe('generateRunPayslips', () => {
    beforeEach(() => {
      // Mock multiple payslips for a run
      mockDb.mockQuery('payslips', [
        {
          id: 'payslip-1',
          run_id: testRunId,
          employee_id: 'emp-1',
          period_year: 2024,
          period_month: 3,
          gross: 5000.00,
          net: 3750.00,
          earnings: { basic: 5000.00 },
          deductions: { paye: 900.00, napsa_employee: 225.00, nhima_employee: 125.00 },
          details: { employee: { first_name: 'John', last_name: 'Doe' } },
          first_name: 'John',
          last_name: 'Doe',
          employee_number: 'EMP001'
        },
        {
          id: 'payslip-2',
          run_id: testRunId,
          employee_id: 'emp-2',
          period_year: 2024,
          period_month: 3,
          gross: 4500.00,
          net: 3375.00,
          earnings: { basic: 4500.00 },
          deductions: { paye: 810.00, napsa_employee: 202.50, nhima_employee: 112.50 },
          details: { employee: { first_name: 'Jane', last_name: 'Smith' } },
          first_name: 'Jane',
          last_name: 'Smith',
          employee_number: 'EMP002'
        }
      ]);
    });

    it('should generate PDFs for all payslips in a run', async () => {
      const result = await service.generateRunPayslips(testRunId);

      expect(result).toEqual({
        runId: testRunId,
        totalCount: 2,
        successCount: 2,
        failureCount: 0,
        generatedFiles: expect.arrayContaining([
          expect.objectContaining({ payslipId: 'payslip-1' }),
          expect.objectContaining({ payslipId: 'payslip-2' })
        ]),
        errors: [],
        outputDirectory: expect.stringContaining(testRunId)
      });
    });

    it('should handle errors gracefully and continue processing', async () => {
      // Mock one payslip to fail
      const originalMethod = service.generatePayslipPdf;
      service.generatePayslipPdf = jest.fn()
        .mockResolvedValueOnce({ payslipId: 'payslip-1', filePath: 'test1.pdf' })
        .mockRejectedValueOnce(new Error('PDF generation failed'));

      const result = await service.generateRunPayslips(testRunId);

      expect(result.successCount).toBe(1);
      expect(result.failureCount).toBe(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toEqual({
        payslipId: 'payslip-2',
        employeeId: 'emp-2',
        error: 'PDF generation failed'
      });

      // Restore original method
      service.generatePayslipPdf = originalMethod;
    });
  });

  describe('getPayslipFile', () => {
    beforeEach(() => {
      mockDb.mockQuery('payslips', [
        {
          id: testPayslipId,
          run_id: testRunId
        }
      ]);
    });

    it('should return file info when PDF exists', async () => {
      // Create a test PDF file
      const testFilePath = path.join(service.baseDir, testTenantId, testRunId, `${testPayslipId}.pdf`);
      fs.mkdirSync(path.dirname(testFilePath), { recursive: true });
      fs.writeFileSync(testFilePath, 'test pdf content');

      const result = await service.getPayslipFile(testPayslipId);

      expect(result).toEqual({
        payslipId: testPayslipId,
        runId: testRunId,
        filePath: testFilePath,
        exists: true,
        size: expect.any(Number),
        lastModified: expect.any(Date)
      });
    });

    it('should return file info when PDF does not exist', async () => {
      const result = await service.getPayslipFile(testPayslipId);

      expect(result).toEqual({
        payslipId: testPayslipId,
        runId: testRunId,
        filePath: expect.stringContaining(`${testPayslipId}.pdf`),
        exists: false,
        size: 0,
        lastModified: null
      });
    });

    it('should throw error for non-existent payslip', async () => {
      mockDb.mockQuery('payslips', []); // No payslips

      await expect(service.getPayslipFile('non-existent'))
        .rejects
        .toThrow('Payslip non-existent not found');
    });
  });

  describe('emailPayslip', () => {
    const nodemailer = require('nodemailer');

    beforeEach(() => {
      // Mock nodemailer
      const mockTransporter = {
        sendMail: jest.fn().mockResolvedValue({
          messageId: 'test-message-id-123'
        })
      };
      nodemailer.createTransporter = jest.fn().mockReturnValue(mockTransporter);

      // Mock payslip with email
      mockDb.mockQuery('payslips', [
        {
          id: testPayslipId,
          run_id: testRunId,
          employee_id: 'emp-123',
          period_year: 2024,
          period_month: 3,
          gross: 5000.00,
          net: 3750.00,
          deductions: { paye: 900.00, napsa_employee: 225.00, nhima_employee: 125.00 },
          first_name: 'John',
          last_name: 'Doe',
          email: 'john.doe@example.com',
          employee_number: 'EMP001'
        }
      ]);

      // Mock PDF generation
      service.generatePayslipPdf = jest.fn().mockResolvedValue({
        payslipId: testPayslipId,
        filePath: 'test.pdf',
        fileName: 'payslip_EMP001_2024_03.pdf'
      });
    });

    it('should email payslip successfully', async () => {
      const result = await service.emailPayslip(testPayslipId);

      expect(result).toEqual({
        payslipId: testPayslipId,
        email: 'john.doe@example.com',
        messageId: 'test-message-id-123',
        fileName: 'payslip_EMP001_2024_03.pdf'
      });

      expect(nodemailer.createTransporter).toHaveBeenCalled();
    });

    it('should throw error when employee has no email', async () => {
      // Mock payslip without email
      mockDb.mockQuery('payslips', [
        {
          id: testPayslipId,
          first_name: 'John',
          last_name: 'Doe',
          email: null
        }
      ]);

      await expect(service.emailPayslip(testPayslipId))
        .rejects
        .toThrow('Employee email not found');
    });
  });

  describe('cleanupOldFiles', () => {
    beforeEach(() => {
      // Create test directory structure with old files
      const oldRunDir = path.join(service.baseDir, testTenantId, 'old-run');
      const newRunDir = path.join(service.baseDir, testTenantId, 'new-run');
      
      fs.mkdirSync(oldRunDir, { recursive: true });
      fs.mkdirSync(newRunDir, { recursive: true });
      
      // Create old file (modify time to 100 days ago)
      const oldFile = path.join(oldRunDir, 'old-payslip.pdf');
      fs.writeFileSync(oldFile, 'old content');
      const oldTime = new Date();
      oldTime.setDate(oldTime.getDate() - 100);
      fs.utimesSync(oldRunDir, oldTime, oldTime);
      
      // Create new file
      fs.writeFileSync(path.join(newRunDir, 'new-payslip.pdf'), 'new content');
    });

    it('should cleanup old files successfully', async () => {
      const result = await service.cleanupOldFiles(90);

      expect(result.deletedCount).toBeGreaterThan(0);
      expect(result.deletedSize).toBeGreaterThan(0);
      
      // Old directory should be deleted
      expect(fs.existsSync(path.join(service.baseDir, testTenantId, 'old-run'))).toBe(false);
      
      // New directory should remain
      expect(fs.existsSync(path.join(service.baseDir, testTenantId, 'new-run'))).toBe(true);
    });
  });

  describe('createRunArchive', () => {
    const archiver = require('archiver');

    beforeEach(() => {
      // Mock archiver
      const mockArchive = {
        on: jest.fn(),
        pipe: jest.fn(),
        file: jest.fn(),
        finalize: jest.fn(),
        pointer: jest.fn().mockReturnValue(1024)
      };
      archiver.mockReturnValue(mockArchive);

      // Mock generateRunPayslips
      service.generateRunPayslips = jest.fn().mockResolvedValue({
        outputDirectory: '/test/output',
        successCount: 2,
        generatedFiles: [
          { filePath: 'file1.pdf', fileName: 'payslip1.pdf' },
          { filePath: 'file2.pdf', fileName: 'payslip2.pdf' }
        ]
      });
    });

    it('should create archive successfully', async () => {
      const mockArchive = archiver();
      
      // Simulate successful archive creation
      setTimeout(() => {
        const closeHandler = mockArchive.on.mock.calls.find(call => call[0] === 'close');
        if (closeHandler) closeHandler[1]();
      }, 100);

      const result = await service.createRunArchive(testRunId);

      expect(result).toEqual({
        archivePath: expect.stringContaining('.zip'),
        archiveName: expect.stringContaining(`payslips_run_${testRunId}`),
        size: 1024,
        fileCount: 2
      });
    });
  });
});

describe('PayslipPdfService Error Handling', () => {
  let service;
  let mockDb;
  const testTenantId = 'test-tenant';

  beforeEach(() => {
    mockDb = createMockDb();
    service = new PayslipPdfService(mockDb, testTenantId);
  });

  it('should handle database connection errors gracefully', async () => {
    mockDb.mockQueryError('payslips', new Error('Database connection failed'));

    await expect(service.generatePayslipPdf('test-id'))
      .rejects
      .toThrow('Database connection failed');
  });

  it('should handle file system errors gracefully', async () => {
    // Mock payslip data
    mockDb.mockQuery('payslips', [{ id: 'test', run_id: 'run' }]);

    // Mock fs to throw error
    const originalWriteFileSync = fs.writeFileSync;
    fs.writeFileSync = jest.fn().mockImplementation(() => {
      throw new Error('Permission denied');
    });

    await expect(service.generatePayslipPdf('test'))
      .rejects
      .toThrow();

    // Restore original function
    fs.writeFileSync = originalWriteFileSync;
  });
});
