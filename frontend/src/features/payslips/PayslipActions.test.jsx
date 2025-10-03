/**
 * PayslipActions Component Tests
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from 'react-query';
import PayslipActions from './PayslipActions';
import * as api from './api';

// Mock the API
jest.mock('./api');
jest.mock('../../lib/ui/toast', () => ({
  notify: {
    success: jest.fn(),
    error: jest.fn()
  }
}));

const mockPayslip = {
  id: 'test-payslip-123',
  employee_id: 'emp-123',
  period_year: 2024,
  period_month: 3,
  gross: 5000,
  net: 3750,
  deductions: {
    paye: 900,
    napsa_employee: 225,
    nhima_employee: 125
  },
  first_name: 'John',
  last_name: 'Doe',
  email: 'john.doe@example.com',
  employee_number: 'EMP001'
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

describe('PayslipActions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders all action buttons', () => {
    renderWithQuery(
      <PayslipActions payslip={mockPayslip} />
    );

    expect(screen.getByTitle('View payslip in new tab')).toBeInTheDocument();
    expect(screen.getByTitle('Print payslip')).toBeInTheDocument();
    expect(screen.getByTitle('Download payslip PDF')).toBeInTheDocument();
    expect(screen.getByTitle('Email payslip to employee')).toBeInTheDocument();
  });

  it('disables email button when employee has no email', () => {
    const payslipWithoutEmail = { ...mockPayslip, email: null };
    
    renderWithQuery(
      <PayslipActions payslip={payslipWithoutEmail} />
    );

    const emailButton = screen.getByTitle('No email address available');
    expect(emailButton).toBeDisabled();
  });

  it('calls viewPayslipPdf when view button is clicked', async () => {
    const mockPdfBlob = new Blob(['fake pdf'], { type: 'application/pdf' });
    api.viewPayslipPdf.mockResolvedValue(mockPdfBlob);
    
    // Mock window.open
    const mockOpen = jest.fn();
    global.window.open = mockOpen;

    renderWithQuery(
      <PayslipActions payslip={mockPayslip} />
    );

    const viewButton = screen.getByTitle('View payslip in new tab');
    fireEvent.click(viewButton);

    await waitFor(() => {
      expect(api.viewPayslipPdf).toHaveBeenCalledWith('test-payslip-123', {
        template: 'default'
      });
    });

    expect(mockOpen).toHaveBeenCalled();
  });

  it('calls printPdfBlob when print button is clicked', async () => {
    const mockPdfBlob = new Blob(['fake pdf'], { type: 'application/pdf' });
    api.viewPayslipPdf.mockResolvedValue(mockPdfBlob);
    
    // Mock window.open for printing
    const mockOpen = jest.fn(() => ({
      onload: null,
      print: jest.fn()
    }));
    global.window.open = mockOpen;

    renderWithQuery(
      <PayslipActions payslip={mockPayslip} />
    );

    const printButton = screen.getByTitle('Print payslip');
    fireEvent.click(printButton);

    await waitFor(() => {
      expect(api.viewPayslipPdf).toHaveBeenCalledWith('test-payslip-123', {
        template: 'default'
      });
    });
  });

  it('opens email modal when email button is clicked', () => {
    renderWithQuery(
      <PayslipActions payslip={mockPayslip} />
    );

    const emailButton = screen.getByTitle('Email payslip to employee');
    fireEvent.click(emailButton);

    expect(screen.getByText('Email Payslip')).toBeInTheDocument();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('john.doe@example.com')).toBeInTheDocument();
  });

  it('handles different button sizes', () => {
    renderWithQuery(
      <PayslipActions payslip={mockPayslip} size="small" />
    );

    const buttons = screen.getAllByRole('button');
    buttons.forEach(button => {
      expect(button).toHaveClass('px-2', 'py-1', 'text-xs');
    });
  });

  it('handles vertical orientation', () => {
    renderWithQuery(
      <PayslipActions 
        payslip={mockPayslip} 
        orientation="vertical" 
      />
    );

    const container = screen.getByRole('button').closest('div');
    expect(container).toHaveClass('flex-col');
  });

  it('calls onAction callback when actions are performed', async () => {
    const mockOnAction = jest.fn();
    const mockPdfBlob = new Blob(['fake pdf'], { type: 'application/pdf' });
    api.viewPayslipPdf.mockResolvedValue(mockPdfBlob);
    
    global.window.open = jest.fn();

    renderWithQuery(
      <PayslipActions 
        payslip={mockPayslip} 
        onAction={mockOnAction}
      />
    );

    const viewButton = screen.getByTitle('View payslip in new tab');
    fireEvent.click(viewButton);

    expect(mockOnAction).toHaveBeenCalledWith('view', 'started');
    
    await waitFor(() => {
      expect(mockOnAction).toHaveBeenCalledWith('view', 'completed');
    });
  });
});
