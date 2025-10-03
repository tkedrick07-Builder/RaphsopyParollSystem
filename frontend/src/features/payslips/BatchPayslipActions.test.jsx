/**
 * BatchPayslipActions Component Tests
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from 'react-query';
import BatchPayslipActions from './BatchPayslipActions';
import * as api from './api';

// Mock the API
jest.mock('./api');
jest.mock('../../lib/ui/toast', () => ({
  notify: {
    success: jest.fn(),
    error: jest.fn()
  }
}));

const mockPayslips = [
  {
    id: 'payslip-1',
    employee_id: 'emp-1',
    first_name: 'John',
    last_name: 'Doe',
    email: 'john@example.com'
  },
  {
    id: 'payslip-2',
    employee_id: 'emp-2',
    first_name: 'Jane',
    last_name: 'Smith',
    email: 'jane@example.com'
  },
  {
    id: 'payslip-3',
    employee_id: 'emp-3',
    first_name: 'Bob',
    last_name: 'Wilson',
    email: null // No email
  }
];

const mockPayrollRun = {
  id: 'payroll-run-123',
  pay_period: '2024-03',
  status: 'completed'
};

const renderWithQuery = (component) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  });
  
  return render(
    <QueryClientProvider client={queryClient}>
      {component}
    </QueryClientProvider>
  );
};

describe('BatchPayslipActions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Mock file download
    global.URL.createObjectURL = jest.fn(() => 'blob-url');
    global.URL.revokeObjectURL = jest.fn();
    
    // Mock link click for downloads
    const mockLink = {
      click: jest.fn(),
      setAttribute: jest.fn(),
      style: {}
    };
    document.createElement = jest.fn().mockReturnValue(mockLink);
    document.body.appendChild = jest.fn();
    document.body.removeChild = jest.fn();
  });

  it('renders batch action buttons', () => {
    renderWithQuery(
      <BatchPayslipActions 
        payslips={mockPayslips}
        payrollRun={mockPayrollRun}
      />
    );

    expect(screen.getByText('Batch Actions')).toBeInTheDocument();
    expect(screen.getByTitle('Download all payslips as ZIP')).toBeInTheDocument();
    expect(screen.getByTitle('Email all payslips to employees')).toBeInTheDocument();
    expect(screen.getByTitle('Print all payslips')).toBeInTheDocument();
  });

  it('shows correct email button text with count', () => {
    renderWithQuery(
      <BatchPayslipActions 
        payslips={mockPayslips}
        payrollRun={mockPayrollRun}
      />
    );

    // Should show 2 emails (John and Jane have emails, Bob doesn't)
    expect(screen.getByText('Email (2)')).toBeInTheDocument();
  });

  it('disables email button when no employees have emails', () => {
    const payslipsWithoutEmails = mockPayslips.map(p => ({ ...p, email: null }));
    
    renderWithQuery(
      <BatchPayslipActions 
        payslips={payslipsWithoutEmails}
        payrollRun={mockPayrollRun}
      />
    );

    const emailButton = screen.getByTitle('No employees with email addresses');
    expect(emailButton).toBeDisabled();
  });

  it('handles download ZIP action', async () => {
    const mockBlob = new Blob(['fake zip'], { type: 'application/zip' });
    api.downloadPayrollArchive.mockResolvedValue(mockBlob);

    renderWithQuery(
      <BatchPayslipActions 
        payslips={mockPayslips}
        payrollRun={mockPayrollRun}
      />
    );

    const downloadButton = screen.getByTitle('Download all payslips as ZIP');
    fireEvent.click(downloadButton);

    await waitFor(() => {
      expect(api.downloadPayrollArchive).toHaveBeenCalledWith(
        'payroll-run-123',
        { template: 'default' }
      );
    });

    expect(global.URL.createObjectURL).toHaveBeenCalledWith(mockBlob);
  });

  it('handles batch email action', async () => {
    api.emailBatchPayslips.mockResolvedValue({
      success: true,
      sent: 2,
      failed: 0,
      results: [
        { payslip_id: 'payslip-1', success: true },
        { payslip_id: 'payslip-2', success: true }
      ]
    });

    renderWithQuery(
      <BatchPayslipActions 
        payslips={mockPayslips}
        payrollRun={mockPayrollRun}
      />
    );

    const emailButton = screen.getByText('Email (2)');
    fireEvent.click(emailButton);

    await waitFor(() => {
      expect(api.emailBatchPayslips).toHaveBeenCalledWith(
        mockPayslips.filter(p => p.email).map(p => p.id),
        { template: 'default', dryRun: false }
      );
    });
  });

  it('handles print action', async () => {
    const mockBlob = new Blob(['fake zip'], { type: 'application/zip' });
    api.downloadPayrollArchive.mockResolvedValue(mockBlob);

    // Mock window.open for printing
    global.window.open = jest.fn();

    renderWithQuery(
      <BatchPayslipActions 
        payslips={mockPayslips}
        payrollRun={mockPayrollRun}
      />
    );

    const printButton = screen.getByTitle('Print all payslips');
    fireEvent.click(printButton);

    await waitFor(() => {
      expect(api.downloadPayrollArchive).toHaveBeenCalledWith(
        'payroll-run-123',
        { template: 'default' }
      );
    });
  });

  it('shows progress during batch operations', async () => {
    // Mock a slow API call
    let resolvePromise;
    const slowPromise = new Promise(resolve => {
      resolvePromise = resolve;
    });
    api.emailBatchPayslips.mockReturnValue(slowPromise);

    renderWithQuery(
      <BatchPayslipActions 
        payslips={mockPayslips}
        payrollRun={mockPayrollRun}
      />
    );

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

  it('calls onAction callback during operations', async () => {
    const mockOnAction = jest.fn();
    const mockBlob = new Blob(['fake zip'], { type: 'application/zip' });
    api.downloadPayrollArchive.mockResolvedValue(mockBlob);

    renderWithQuery(
      <BatchPayslipActions 
        payslips={mockPayslips}
        payrollRun={mockPayrollRun}
        onAction={mockOnAction}
      />
    );

    const downloadButton = screen.getByTitle('Download all payslips as ZIP');
    fireEvent.click(downloadButton);

    expect(mockOnAction).toHaveBeenCalledWith('download', 'started', {
      count: mockPayslips.length
    });

    await waitFor(() => {
      expect(mockOnAction).toHaveBeenCalledWith('download', 'completed', {
        count: mockPayslips.length
      });
    });
  });

  it('handles errors gracefully', async () => {
    const error = new Error('Network error');
    api.downloadPayrollArchive.mockRejectedValue(error);

    renderWithQuery(
      <BatchPayslipActions 
        payslips={mockPayslips}
        payrollRun={mockPayrollRun}
      />
    );

    const downloadButton = screen.getByTitle('Download all payslips as ZIP');
    fireEvent.click(downloadButton);

    await waitFor(() => {
      expect(api.downloadPayrollArchive).toHaveBeenCalled();
    });

    // Should handle error without crashing
    expect(screen.queryByText('Downloading...')).not.toBeInTheDocument();
  });

  it('disables buttons when no payslips provided', () => {
    renderWithQuery(
      <BatchPayslipActions 
        payslips={[]}
        payrollRun={mockPayrollRun}
      />
    );

    const downloadButton = screen.getByTitle('Download all payslips as ZIP');
    const emailButton = screen.getByTitle('No employees with email addresses');
    const printButton = screen.getByTitle('Print all payslips');

    expect(downloadButton).toBeDisabled();
    expect(emailButton).toBeDisabled();
    expect(printButton).toBeDisabled();
  });
});
