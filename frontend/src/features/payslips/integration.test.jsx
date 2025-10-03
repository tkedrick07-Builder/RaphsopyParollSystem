/**
 * Payslip Features Integration Tests
 * Tests the complete payslip workflow from viewing to emailing
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from 'react-query';
import { MemoryRouter } from 'react-router-dom';
import PayrollRunDetail from '../payroll-runs/PayrollRunDetail';
import * as payslipApi from './api';

// Mock all APIs
jest.mock('./api');
jest.mock('../payroll-runs/api');
jest.mock('../../lib/ui/toast', () => ({
  notify: {
    success: jest.fn(),
    error: jest.fn()
  }
}));

const mockPayrollRun = {
  id: 'payroll-run-123',
  pay_period: '2024-03',
  status: 'completed',
  total_employees: 3,
  total_gross: 15000,
  total_net: 11250,
  created_at: '2024-03-15T10:00:00Z'
};

const mockPayslips = [
  {
    id: 'payslip-1',
    employee_id: 'emp-1',
    payroll_run_id: 'payroll-run-123',
    first_name: 'John',
    last_name: 'Doe',
    email: 'john@example.com',
    employee_number: 'EMP001',
    period_year: 2024,
    period_month: 3,
    gross: 5000,
    net: 3750,
    deductions: {
      paye: 900,
      napsa_employee: 225,
      nhima_employee: 125
    }
  },
  {
    id: 'payslip-2',
    employee_id: 'emp-2',
    payroll_run_id: 'payroll-run-123',
    first_name: 'Jane',
    last_name: 'Smith',
    email: 'jane@example.com',
    employee_number: 'EMP002',
    period_year: 2024,
    period_month: 3,
    gross: 5000,
    net: 3750,
    deductions: {
      paye: 900,
      napsa_employee: 225,
      nhima_employee: 125
    }
  },
  {
    id: 'payslip-3',
    employee_id: 'emp-3',
    payroll_run_id: 'payroll-run-123',
    first_name: 'Bob',
    last_name: 'Wilson',
    email: null, // No email
    employee_number: 'EMP003',
    period_year: 2024,
    period_month: 3,
    gross: 5000,
    net: 3750,
    deductions: {
      paye: 900,
      napsa_employee: 225,
      nhima_employee: 125
    }
  }
];

const renderWithProviders = (component) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  });
  
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/payroll-runs/payroll-run-123']}>
        {component}
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('Payslip Features Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock browser APIs
    global.URL.createObjectURL = jest.fn(() => 'blob-url');
    global.URL.revokeObjectURL = jest.fn();
    global.window.open = jest.fn();
    
    // Mock DOM manipulation for downloads
    const mockLink = {
      click: jest.fn(),
      setAttribute: jest.fn(),
      style: {}
    };
    document.createElement = jest.fn(() => mockLink);
    document.body.appendChild = jest.fn();
    document.body.removeChild = jest.fn();

    // Mock payroll run API
    const payrollRunApi = require('../payroll-runs/api');
    payrollRunApi.getPayrollRun.mockResolvedValue(mockPayrollRun);
    payrollRunApi.getPayrollRunPayslips.mockResolvedValue({
      payslips: mockPayslips,
      total: mockPayslips.length
    });
  });

  describe('Individual Payslip Actions', () => {
    it('allows viewing payslip PDF', async () => {
      const mockBlob = new Blob(['fake pdf'], { type: 'application/pdf' });
      payslipApi.viewPayslipPdf.mockResolvedValue(mockBlob);

      renderWithProviders(
        <PayrollRunDetail />
      );

      // Wait for data to load
      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });

      // Find and click view button for John's payslip
      const viewButtons = screen.getAllByTitle('View payslip in new tab');
      fireEvent.click(viewButtons[0]);

      await waitFor(() => {
        expect(payslipApi.viewPayslipPdf).toHaveBeenCalledWith('payslip-1', {
          template: 'default'
        });
      });

      expect(global.window.open).toHaveBeenCalled();
    });

    it('allows downloading payslip PDF', async () => {
      const mockBlob = new Blob(['fake pdf'], { type: 'application/pdf' });
      payslipApi.viewPayslipPdf.mockResolvedValue(mockBlob);

      renderWithProviders(
        <PayrollRunDetail />
      );

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });

      const downloadButtons = screen.getAllByTitle('Download payslip PDF');
      fireEvent.click(downloadButtons[0]);

      await waitFor(() => {
        expect(payslipApi.viewPayslipPdf).toHaveBeenCalledWith('payslip-1', {
          template: 'default'
        });
      });

      expect(global.URL.createObjectURL).toHaveBeenCalledWith(mockBlob);
    });

    it('opens email modal for payslip with email', async () => {
      renderWithProviders(
        <PayrollRunDetail />
      );

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });

      const emailButtons = screen.getAllByTitle('Email payslip to employee');
      fireEvent.click(emailButtons[0]);

      expect(screen.getByText('Email Payslip')).toBeInTheDocument();
      expect(screen.getByDisplayValue('john@example.com')).toBeInTheDocument();
    });

    it('disables email button for payslip without email', async () => {
      renderWithProviders(
        <PayrollRunDetail />
      );

      await waitFor(() => {
        expect(screen.getByText('Bob Wilson')).toBeInTheDocument();
      });

      const disabledEmailButtons = screen.getAllByTitle('No email address available');
      expect(disabledEmailButtons).toHaveLength(1);
      expect(disabledEmailButtons[0]).toBeDisabled();
    });

    it('sends email from modal', async () => {
      payslipApi.emailPayslip.mockResolvedValue({
        success: true,
        messageId: 'test-message-id'
      });

      renderWithProviders(
        <PayrollRunDetail />
      );

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });

      // Open email modal
      const emailButtons = screen.getAllByTitle('Email payslip to employee');
      fireEvent.click(emailButtons[0]);

      // Send email
      const sendButton = screen.getByText('Send Email');
      fireEvent.click(sendButton);

      await waitFor(() => {
        expect(payslipApi.emailPayslip).toHaveBeenCalledWith('payslip-1', {
          to: 'john@example.com',
          subject: expect.stringContaining('Payslip - March 2024'),
          message: '',
          template: 'default',
          dryRun: false
        });
      });

      // Modal should close
      expect(screen.queryByText('Email Payslip')).not.toBeInTheDocument();
    });
  });

  describe('Batch Payslip Actions', () => {
    it('downloads all payslips as ZIP', async () => {
      const mockBlob = new Blob(['fake zip'], { type: 'application/zip' });
      payslipApi.downloadPayrollArchive.mockResolvedValue(mockBlob);

      renderWithProviders(
        <PayrollRunDetail />
      );

      await waitFor(() => {
        expect(screen.getByText('Batch Actions')).toBeInTheDocument();
      });

      const downloadButton = screen.getByTitle('Download all payslips as ZIP');
      fireEvent.click(downloadButton);

      await waitFor(() => {
        expect(payslipApi.downloadPayrollArchive).toHaveBeenCalledWith(
          'payroll-run-123',
          { template: 'default' }
        );
      });

      expect(global.URL.createObjectURL).toHaveBeenCalledWith(mockBlob);
    });

    it('emails batch payslips to employees with emails', async () => {
      payslipApi.emailBatchPayslips.mockResolvedValue({
        success: true,
        sent: 2,
        failed: 0,
        results: [
          { payslip_id: 'payslip-1', success: true },
          { payslip_id: 'payslip-2', success: true }
        ]
      });

      renderWithProviders(
        <PayrollRunDetail />
      );

      await waitFor(() => {
        expect(screen.getByText('Email (2)')).toBeInTheDocument();
      });

      const emailButton = screen.getByText('Email (2)');
      fireEvent.click(emailButton);

      await waitFor(() => {
        expect(payslipApi.emailBatchPayslips).toHaveBeenCalledWith(
          ['payslip-1', 'payslip-2'], // Only payslips with emails
          { template: 'default', dryRun: false }
        );
      });
    });

    it('shows correct email count excluding employees without emails', async () => {
      renderWithProviders(
        <PayrollRunDetail />
      );

      await waitFor(() => {
        expect(screen.getByText('Email (2)')).toBeInTheDocument();
      });

      // Should show 2 even though there are 3 employees (Bob has no email)
      expect(screen.queryByText('Email (3)')).not.toBeInTheDocument();
    });
  });

  describe('Error Handling', () => {
    it('handles PDF generation errors gracefully', async () => {
      payslipApi.viewPayslipPdf.mockRejectedValue(new Error('PDF generation failed'));

      renderWithProviders(
        <PayrollRunDetail />
      );

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });

      const viewButtons = screen.getAllByTitle('View payslip in new tab');
      fireEvent.click(viewButtons[0]);

      await waitFor(() => {
        expect(payslipApi.viewPayslipPdf).toHaveBeenCalled();
      });

      // Should not crash the app
      expect(screen.getByText('John Doe')).toBeInTheDocument();
    });

    it('handles email sending errors in modal', async () => {
      payslipApi.emailPayslip.mockRejectedValue(new Error('Email sending failed'));

      renderWithProviders(
        <PayrollRunDetail />
      );

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });

      // Open email modal
      const emailButtons = screen.getAllByTitle('Email payslip to employee');
      fireEvent.click(emailButtons[0]);

      // Try to send email
      const sendButton = screen.getByText('Send Email');
      fireEvent.click(sendButton);

      await waitFor(() => {
        expect(payslipApi.emailPayslip).toHaveBeenCalled();
      });

      // Modal should remain open on error
      expect(screen.getByText('Email Payslip')).toBeInTheDocument();
    });

    it('handles batch email errors gracefully', async () => {
      payslipApi.emailBatchPayslips.mockRejectedValue(new Error('Batch email failed'));

      renderWithProviders(
        <PayrollRunDetail />
      );

      await waitFor(() => {
        expect(screen.getByText('Email (2)')).toBeInTheDocument();
      });

      const emailButton = screen.getByText('Email (2)');
      fireEvent.click(emailButton);

      await waitFor(() => {
        expect(payslipApi.emailBatchPayslips).toHaveBeenCalled();
      });

      // Should not crash the app
      expect(screen.getByText('Email (2)')).toBeInTheDocument();
    });
  });

  describe('Loading States', () => {
    it('shows loading state during batch operations', async () => {
      // Mock a slow API call
      let resolvePromise;
      const slowPromise = new Promise(resolve => {
        resolvePromise = resolve;
      });
      payslipApi.emailBatchPayslips.mockReturnValue(slowPromise);

      renderWithProviders(
        <PayrollRunDetail />
      );

      await waitFor(() => {
        expect(screen.getByText('Email (2)')).toBeInTheDocument();
      });

      const emailButton = screen.getByText('Email (2)');
      fireEvent.click(emailButton);

      // Should show loading state
      expect(screen.getByText('Emailing...')).toBeInTheDocument();

      // Resolve the promise
      resolvePromise({
        success: true,
        sent: 2,
        failed: 0,
        results: []
      });

      await waitFor(() => {
        expect(screen.queryByText('Emailing...')).not.toBeInTheDocument();
      });
    });
  });

  describe('Data Integration', () => {
    it('displays payslip data correctly in the interface', async () => {
      renderWithProviders(
        <PayrollRunDetail />
      );

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
        expect(screen.getByText('Jane Smith')).toBeInTheDocument();
        expect(screen.getByText('Bob Wilson')).toBeInTheDocument();
      });

      // Should display employee numbers
      expect(screen.getByText('EMP001')).toBeInTheDocument();
      expect(screen.getByText('EMP002')).toBeInTheDocument();
      expect(screen.getByText('EMP003')).toBeInTheDocument();

      // Should display financial amounts
      expect(screen.getAllByText('K5,000.00')).toHaveLength(3); // Gross amounts
      expect(screen.getAllByText('K3,750.00')).toHaveLength(3); // Net amounts
    });

    it('correctly filters payslips for batch email operations', async () => {
      payslipApi.emailBatchPayslips.mockResolvedValue({
        success: true,
        sent: 2,
        failed: 0,
        results: []
      });

      renderWithProviders(
        <PayrollRunDetail />
      );

      await waitFor(() => {
        expect(screen.getByText('Email (2)')).toBeInTheDocument();
      });

      const emailButton = screen.getByText('Email (2)');
      fireEvent.click(emailButton);

      await waitFor(() => {
        expect(payslipApi.emailBatchPayslips).toHaveBeenCalledWith(
          ['payslip-1', 'payslip-2'], // Only IDs of payslips with emails
          expect.any(Object)
        );
      });
    });
  });
});
