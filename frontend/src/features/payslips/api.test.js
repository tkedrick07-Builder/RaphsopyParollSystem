/**
 * Payslip API Service Tests
 */

import * as api from './api';

// Mock fetch globally
global.fetch = jest.fn();

const mockPayslip = {
  id: 'payslip-123',
  employee_id: 'emp-123',
  period_year: 2024,
  period_month: 3,
  gross: 5000,
  net: 3750
};

describe('Payslip API Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetch.mockClear();
  });

  describe('viewPayslipPdf', () => {
    it('fetches PDF blob successfully', async () => {
      const mockBlob = new Blob(['fake pdf'], { type: 'application/pdf' });
      fetch.mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(mockBlob)
      });

      const result = await api.viewPayslipPdf('payslip-123');

      expect(fetch).toHaveBeenCalledWith('/api/payslips/payslip-123/pdf?template=default', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      expect(result).toBe(mockBlob);
    });

    it('handles PDF fetch errors', async () => {
      fetch.mockResolvedValue({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ error: 'Payslip not found' })
      });

      await expect(api.viewPayslipPdf('invalid-id')).rejects.toThrow('Payslip not found');
    });

    it('passes template parameter', async () => {
      const mockBlob = new Blob(['fake pdf'], { type: 'application/pdf' });
      fetch.mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(mockBlob)
      });

      await api.viewPayslipPdf('payslip-123', { template: 'detailed' });

      expect(fetch).toHaveBeenCalledWith('/api/payslips/payslip-123/pdf?template=detailed', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
    });
  });

  describe('downloadPayslipPdf', () => {
    it('downloads PDF with correct filename', async () => {
      const mockBlob = new Blob(['fake pdf'], { type: 'application/pdf' });
      fetch.mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(mockBlob)
      });

      // Mock URL methods
      global.URL.createObjectURL = jest.fn(() => 'blob-url');
      global.URL.revokeObjectURL = jest.fn();

      // Mock link creation and click
      const mockLink = {
        click: jest.fn(),
        setAttribute: jest.fn(),
        style: {}
      };
      document.createElement = jest.fn(() => mockLink);
      document.body.appendChild = jest.fn();
      document.body.removeChild = jest.fn();

      await api.downloadPayslipPdf('payslip-123', 'John_Doe_Mar2024.pdf');

      expect(mockLink.setAttribute).toHaveBeenCalledWith('download', 'John_Doe_Mar2024.pdf');
      expect(mockLink.click).toHaveBeenCalled();
      expect(global.URL.revokeObjectURL).toHaveBeenCalledWith('blob-url');
    });
  });

  describe('emailPayslip', () => {
    it('sends email successfully', async () => {
      const mockResponse = {
        success: true,
        messageId: 'msg-123'
      };
      
      fetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const emailData = {
        to: 'john@example.com',
        subject: 'Your Payslip',
        message: 'Please find attached',
        template: 'default',
        dryRun: false
      };

      const result = await api.emailPayslip('payslip-123', emailData);

      expect(fetch).toHaveBeenCalledWith('/api/payslips/payslip-123/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(emailData)
      });
      expect(result).toEqual(mockResponse);
    });

    it('handles email sending errors', async () => {
      fetch.mockResolvedValue({
        ok: false,
        status: 400,
        json: () => Promise.resolve({ error: 'Invalid email address' })
      });

      const emailData = {
        to: 'invalid-email',
        subject: 'Test',
        template: 'default'
      };

      await expect(api.emailPayslip('payslip-123', emailData)).rejects.toThrow('Invalid email address');
    });
  });

  describe('emailBatchPayslips', () => {
    it('sends batch emails successfully', async () => {
      const mockResponse = {
        success: true,
        sent: 2,
        failed: 0,
        results: [
          { payslip_id: 'payslip-1', success: true },
          { payslip_id: 'payslip-2', success: true }
        ]
      };

      fetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const payslipIds = ['payslip-1', 'payslip-2'];
      const options = { template: 'default', dryRun: false };

      const result = await api.emailBatchPayslips(payslipIds, options);

      expect(fetch).toHaveBeenCalledWith('/api/payslips/batch/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payslipIds,
          ...options
        })
      });
      expect(result).toEqual(mockResponse);
    });
  });

  describe('downloadPayrollArchive', () => {
    it('downloads ZIP archive successfully', async () => {
      const mockBlob = new Blob(['fake zip'], { type: 'application/zip' });
      fetch.mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(mockBlob)
      });

      const result = await api.downloadPayrollArchive('payroll-run-123');

      expect(fetch).toHaveBeenCalledWith('/api/payroll-runs/payroll-run-123/payslips/archive?template=default', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      expect(result).toBe(mockBlob);
    });

    it('handles archive download errors', async () => {
      fetch.mockResolvedValue({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ error: 'Payroll run not found' })
      });

      await expect(api.downloadPayrollArchive('invalid-id')).rejects.toThrow('Payroll run not found');
    });
  });

  describe('getPayslipInfo', () => {
    it('fetches payslip info successfully', async () => {
      fetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockPayslip)
      });

      const result = await api.getPayslipInfo('payslip-123');

      expect(fetch).toHaveBeenCalledWith('/api/payslips/payslip-123/info', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      expect(result).toEqual(mockPayslip);
    });
  });

  describe('listPayslips', () => {
    it('fetches payslip list with default options', async () => {
      const mockPayslips = [mockPayslip];
      const mockResponse = {
        payslips: mockPayslips,
        total: 1,
        page: 1,
        totalPages: 1
      };

      fetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const result = await api.listPayslips();

      expect(fetch).toHaveBeenCalledWith('/api/payslips?page=1&limit=50&sortBy=created_at&sortOrder=desc', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      expect(result).toEqual(mockResponse);
    });

    it('fetches payslip list with custom filters', async () => {
      const mockResponse = {
        payslips: [mockPayslip],
        total: 1,
        page: 1,
        totalPages: 1
      };

      fetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const options = {
        page: 2,
        limit: 25,
        employeeId: 'emp-123',
        payrollRunId: 'payroll-run-456',
        year: 2024,
        month: 3,
        sortBy: 'employee_name',
        sortOrder: 'asc'
      };

      await api.listPayslips(options);

      const expectedUrl = '/api/payslips?page=2&limit=25&sortBy=employee_name&sortOrder=asc&employeeId=emp-123&payrollRunId=payroll-run-456&year=2024&month=3';
      expect(fetch).toHaveBeenCalledWith(expectedUrl, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
    });
  });

  describe('cleanupPayslipFiles', () => {
    it('cleans up files successfully', async () => {
      const mockResponse = {
        success: true,
        deletedCount: 5,
        freedSpace: 1024000
      };

      fetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const result = await api.cleanupPayslipFiles();

      expect(fetch).toHaveBeenCalledWith('/api/payslips/cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ olderThanDays: 30, dryRun: false })
      });
      expect(result).toEqual(mockResponse);
    });

    it('performs dry run cleanup', async () => {
      const mockResponse = {
        success: true,
        deletedCount: 0,
        wouldDelete: 5,
        freedSpace: 0,
        wouldFreeSpace: 1024000,
        dryRun: true
      };

      fetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const result = await api.cleanupPayslipFiles({ dryRun: true, olderThanDays: 60 });

      expect(fetch).toHaveBeenCalledWith('/api/payslips/cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ olderThanDays: 60, dryRun: true })
      });
      expect(result).toEqual(mockResponse);
    });
  });

  describe('Error handling', () => {
    it('handles network errors', async () => {
      fetch.mockRejectedValue(new Error('Network error'));

      await expect(api.viewPayslipPdf('payslip-123')).rejects.toThrow('Network error');
    });

    it('handles non-JSON error responses', async () => {
      fetch.mockResolvedValue({
        ok: false,
        status: 500,
        json: () => Promise.reject(new Error('Not JSON')),
        text: () => Promise.resolve('Internal Server Error')
      });

      await expect(api.viewPayslipPdf('payslip-123')).rejects.toThrow('HTTP error! status: 500');
    });

    it('handles successful responses with missing data', async () => {
      fetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(null)
      });

      const result = await api.getPayslipInfo('payslip-123');
      expect(result).toBeNull();
    });
  });
});
