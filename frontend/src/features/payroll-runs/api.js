/**
 * Payroll Runs API Service
 * Mock implementation for testing
 */

export const getPayrollRun = async (runId) => {
  // Mock implementation
  return {
    id: runId,
    pay_period: '2024-03',
    status: 'completed',
    total_employees: 3,
    total_gross: 15000,
    total_net: 11250,
    created_at: '2024-03-15T10:00:00Z'
  };
};

export const getPayrollRunPayslips = async (runId) => {
  // Mock implementation
  return {
    payslips: [
      {
        id: 'payslip-1',
        employee_id: 'emp-1',
        payroll_run_id: runId,
        first_name: 'John',
        last_name: 'Doe',
        email: 'john@example.com',
        employee_number: 'EMP001',
        period_year: 2024,
        period_month: 3,
        gross: 5000,
        net: 3750
      },
      {
        id: 'payslip-2',
        employee_id: 'emp-2',
        payroll_run_id: runId,
        first_name: 'Jane',
        last_name: 'Smith',
        email: 'jane@example.com',
        employee_number: 'EMP002',
        period_year: 2024,
        period_month: 3,
        gross: 5000,
        net: 3750
      }
    ],
    total: 2
  };
};
