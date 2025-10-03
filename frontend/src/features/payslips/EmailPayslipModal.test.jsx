/**
 * EmailPayslipModal Component Tests
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from 'react-query';
import EmailPayslipModal from './EmailPayslipModal';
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

describe('EmailPayslipModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders modal with payslip information', () => {
    renderWithQuery(
      <EmailPayslipModal 
        isOpen={true}
        onClose={() => {}}
        payslip={mockPayslip}
      />
    );

    expect(screen.getByText('Email Payslip')).toBeInTheDocument();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('john.doe@example.com')).toBeInTheDocument();
    expect(screen.getByText('March 2024')).toBeInTheDocument();
  });

  it('does not render when isOpen is false', () => {
    renderWithQuery(
      <EmailPayslipModal 
        isOpen={false}
        onClose={() => {}}
        payslip={mockPayslip}
      />
    );

    expect(screen.queryByText('Email Payslip')).not.toBeInTheDocument();
  });

  it('shows custom email input field', () => {
    renderWithQuery(
      <EmailPayslipModal 
        isOpen={true}
        onClose={() => {}}
        payslip={mockPayslip}
      />
    );

    const emailInput = screen.getByLabelText('Email Address');
    expect(emailInput).toBeInTheDocument();
    expect(emailInput.value).toBe('john.doe@example.com');
  });

  it('allows editing email address', () => {
    renderWithQuery(
      <EmailPayslipModal 
        isOpen={true}
        onClose={() => {}}
        payslip={mockPayslip}
      />
    );

    const emailInput = screen.getByLabelText('Email Address');
    fireEvent.change(emailInput, { target: { value: 'newemail@example.com' } });
    
    expect(emailInput.value).toBe('newemail@example.com');
  });

  it('shows custom subject input field', () => {
    renderWithQuery(
      <EmailPayslipModal 
        isOpen={true}
        onClose={() => {}}
        payslip={mockPayslip}
      />
    );

    const subjectInput = screen.getByLabelText('Email Subject');
    expect(subjectInput).toBeInTheDocument();
    expect(subjectInput.value).toContain('Payslip - March 2024');
  });

  it('shows custom message textarea', () => {
    renderWithQuery(
      <EmailPayslipModal 
        isOpen={true}
        onClose={() => {}}
        payslip={mockPayslip}
      />
    );

    const messageTextarea = screen.getByLabelText('Custom Message (Optional)');
    expect(messageTextarea).toBeInTheDocument();
  });

  it('handles successful email sending', async () => {
    api.emailPayslip.mockResolvedValue({
      success: true,
      messageId: 'test-message-id'
    });

    const mockOnSuccess = jest.fn();
    const mockOnClose = jest.fn();

    renderWithQuery(
      <EmailPayslipModal 
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
        payslip={mockPayslip}
      />
    );

    const sendButton = screen.getByText('Send Email');
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(api.emailPayslip).toHaveBeenCalledWith('test-payslip-123', {
        to: 'john.doe@example.com',
        subject: expect.stringContaining('Payslip - March 2024'),
        message: '',
        template: 'default',
        dryRun: false
      });
    });

    expect(mockOnSuccess).toHaveBeenCalled();
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('handles email sending with custom values', async () => {
    api.emailPayslip.mockResolvedValue({
      success: true,
      messageId: 'test-message-id'
    });

    renderWithQuery(
      <EmailPayslipModal 
        isOpen={true}
        onClose={() => {}}
        payslip={mockPayslip}
      />
    );

    // Change email
    const emailInput = screen.getByLabelText('Email Address');
    fireEvent.change(emailInput, { target: { value: 'custom@example.com' } });

    // Change subject
    const subjectInput = screen.getByLabelText('Email Subject');
    fireEvent.change(subjectInput, { target: { value: 'Custom Subject' } });

    // Add custom message
    const messageTextarea = screen.getByLabelText('Custom Message (Optional)');
    fireEvent.change(messageTextarea, { target: { value: 'Custom message content' } });

    const sendButton = screen.getByText('Send Email');
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(api.emailPayslip).toHaveBeenCalledWith('test-payslip-123', {
        to: 'custom@example.com',
        subject: 'Custom Subject',
        message: 'Custom message content',
        template: 'default',
        dryRun: false
      });
    });
  });

  it('validates email format', async () => {
    renderWithQuery(
      <EmailPayslipModal 
        isOpen={true}
        onClose={() => {}}
        payslip={mockPayslip}
      />
    );

    const emailInput = screen.getByLabelText('Email Address');
    fireEvent.change(emailInput, { target: { value: 'invalid-email' } });

    const sendButton = screen.getByText('Send Email');
    fireEvent.click(sendButton);

    // Should not call API with invalid email
    expect(api.emailPayslip).not.toHaveBeenCalled();
  });

  it('shows loading state during email sending', async () => {
    let resolvePromise;
    const slowPromise = new Promise(resolve => {
      resolvePromise = resolve;
    });
    api.emailPayslip.mockReturnValue(slowPromise);

    renderWithQuery(
      <EmailPayslipModal 
        isOpen={true}
        onClose={() => {}}
        payslip={mockPayslip}
      />
    );

    const sendButton = screen.getByText('Send Email');
    fireEvent.click(sendButton);

    // Should show loading state
    expect(screen.getByText('Sending...')).toBeInTheDocument();
    expect(sendButton).toBeDisabled();

    // Resolve the promise
    resolvePromise({
      success: true,
      messageId: 'test-id'
    });

    await waitFor(() => {
      expect(screen.queryByText('Sending...')).not.toBeInTheDocument();
    });
  });

  it('handles email sending errors', async () => {
    const error = new Error('Email sending failed');
    api.emailPayslip.mockRejectedValue(error);

    renderWithQuery(
      <EmailPayslipModal 
        isOpen={true}
        onClose={() => {}}
        payslip={mockPayslip}
      />
    );

    const sendButton = screen.getByText('Send Email');
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(api.emailPayslip).toHaveBeenCalled();
    });

    // Should still show the modal (not close on error)
    expect(screen.getByText('Email Payslip')).toBeInTheDocument();
  });

  it('closes modal when cancel button is clicked', () => {
    const mockOnClose = jest.fn();

    renderWithQuery(
      <EmailPayslipModal 
        isOpen={true}
        onClose={mockOnClose}
        payslip={mockPayslip}
      />
    );

    const cancelButton = screen.getByText('Cancel');
    fireEvent.click(cancelButton);

    expect(mockOnClose).toHaveBeenCalled();
  });

  it('closes modal when clicking outside', () => {
    const mockOnClose = jest.fn();

    renderWithQuery(
      <EmailPayslipModal 
        isOpen={true}
        onClose={mockOnClose}
        payslip={mockPayslip}
      />
    );

    // Click on the backdrop
    const backdrop = screen.getByRole('dialog').parentElement;
    fireEvent.click(backdrop);

    expect(mockOnClose).toHaveBeenCalled();
  });

  it('shows dry run option', () => {
    renderWithQuery(
      <EmailPayslipModal 
        isOpen={true}
        onClose={() => {}}
        payslip={mockPayslip}
      />
    );

    const dryRunCheckbox = screen.getByLabelText('Test Mode (Dry Run)');
    expect(dryRunCheckbox).toBeInTheDocument();
    expect(dryRunCheckbox).not.toBeChecked();
  });

  it('handles dry run mode', async () => {
    api.emailPayslip.mockResolvedValue({
      success: true,
      dryRun: true,
      messageId: null
    });

    renderWithQuery(
      <EmailPayslipModal 
        isOpen={true}
        onClose={() => {}}
        payslip={mockPayslip}
      />
    );

    const dryRunCheckbox = screen.getByLabelText('Test Mode (Dry Run)');
    fireEvent.click(dryRunCheckbox);

    const sendButton = screen.getByText('Send Email');
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(api.emailPayslip).toHaveBeenCalledWith('test-payslip-123', 
        expect.objectContaining({
          dryRun: true
        })
      );
    });
  });
});
