import api from '../../lib/api/client';

const USE_MOCKS = (process.env.REACT_APP_USE_MOCKS || 'false') === 'true';

// Allowance Types Management
export async function listAllowanceTypes() {
  if (USE_MOCKS) {
    return [
      {
        id: 1,
        name: 'Transport Allowance',
        description: 'Monthly transportation allowance for employees',
        is_taxable: true,
        is_fixed: false,
        default_amount: 500,
        calculation_method: 'fixed',
        is_active: true,
        created_at: '2024-01-15T10:00:00Z'
      },
      {
        id: 2,
        name: 'Housing Allowance',
        description: 'Housing benefit for eligible employees',
        is_taxable: true,
        is_fixed: false,
        default_amount: 20,
        calculation_method: 'percentage',
        is_active: true,
        created_at: '2024-01-15T10:00:00Z'
      },
      {
        id: 3,
        name: 'Meal Allowance',
        description: 'Daily meal subsidy',
        is_taxable: false,
        is_fixed: true,
        default_amount: 100,
        calculation_method: 'fixed',
        is_active: true,
        created_at: '2024-01-20T09:30:00Z'
      },
      {
        id: 4,
        name: 'Performance Bonus',
        description: 'Quarterly performance-based bonus',
        is_taxable: true,
        is_fixed: false,
        default_amount: null,
        calculation_method: 'formula',
        is_active: false,
        created_at: '2024-02-01T14:15:00Z'
      }
    ];
  }
  
  const resp = await api.get('/allowance-types');
  return resp.data?.data || resp.data || [];
}

export async function createAllowanceType(payload) {
  if (USE_MOCKS) {
    return {
      id: Date.now(),
      ...payload,
      created_at: new Date().toISOString()
    };
  }
  
  const resp = await api.post('/allowance-types', payload);
  return resp.data?.data || resp.data;
}

export async function updateAllowanceType(id, payload) {
  if (USE_MOCKS) {
    return { id, ...payload };
  }
  
  const resp = await api.put(`/allowance-types/${id}`, payload);
  return resp.data?.data || resp.data;
}

export async function deleteAllowanceType(id) {
  if (USE_MOCKS) {
    return { id, deleted: true };
  }
  
  const resp = await api.delete(`/allowance-types/${id}`);
  return resp.data?.data || resp.data;
}

// Deduction Types Management
export async function listDeductionTypes() {
  if (USE_MOCKS) {
    return [
      {
        id: 1,
        name: 'Medical Insurance',
        description: 'Employee contribution to medical insurance',
        is_taxable: true, // Tax benefit - reduces taxable income
        is_fixed: false,
        default_amount: 150,
        calculation_method: 'fixed',
        is_active: true,
        created_at: '2024-01-15T10:00:00Z'
      },
      {
        id: 2,
        name: 'Loan Repayment',
        description: 'Company loan repayment deduction',
        is_taxable: false,
        is_fixed: false,
        default_amount: null,
        calculation_method: 'fixed',
        is_active: true,
        created_at: '2024-01-15T10:00:00Z'
      },
      {
        id: 3,
        name: 'Union Dues',
        description: 'Monthly union membership fees',
        is_taxable: false,
        is_fixed: true,
        default_amount: 25,
        calculation_method: 'fixed',
        is_active: true,
        created_at: '2024-01-20T11:45:00Z'
      },
      {
        id: 4,
        name: 'Disciplinary Fine',
        description: 'Disciplinary action fine deduction',
        is_taxable: false,
        is_fixed: false,
        default_amount: null,
        calculation_method: 'fixed',
        is_active: true,
        created_at: '2024-02-05T13:20:00Z'
      }
    ];
  }
  
  const resp = await api.get('/deduction-types');
  return resp.data?.data || resp.data || [];
}

export async function createDeductionType(payload) {
  if (USE_MOCKS) {
    return {
      id: Date.now(),
      ...payload,
      created_at: new Date().toISOString()
    };
  }
  
  const resp = await api.post('/deduction-types', payload);
  return resp.data?.data || resp.data;
}

export async function updateDeductionType(id, payload) {
  if (USE_MOCKS) {
    return { id, ...payload };
  }
  
  const resp = await api.put(`/deduction-types/${id}`, payload);
  return resp.data?.data || resp.data;
}

export async function deleteDeductionType(id) {
  if (USE_MOCKS) {
    return { id, deleted: true };
  }
  
  const resp = await api.delete(`/deduction-types/${id}`);
  return resp.data?.data || resp.data;
}

// Employee Allowance Assignments
export async function listEmployeeAllowances(employeeId) {
  if (USE_MOCKS) {
    const mockData = {
      1: [ // John Doe
        {
          id: 1,
          allowance_type_id: 1,
          allowance_type: { id: 1, name: 'Transport Allowance', calculation_method: 'fixed' },
          amount: 500,
          start_date: '2024-01-01',
          end_date: null,
          is_active: true,
          notes: 'Standard transport allowance'
        },
        {
          id: 2,
          allowance_type_id: 2,
          allowance_type: { id: 2, name: 'Housing Allowance', calculation_method: 'percentage' },
          amount: 20,
          start_date: '2024-01-01',
          end_date: null,
          is_active: true,
          notes: '20% of basic salary'
        }
      ],
      2: [ // Jane Smith
        {
          id: 3,
          allowance_type_id: 1,
          allowance_type: { id: 1, name: 'Transport Allowance', calculation_method: 'fixed' },
          amount: 600,
          start_date: '2024-01-01',
          end_date: null,
          is_active: true,
          notes: 'Enhanced transport allowance for senior role'
        }
      ]
    };
    
    return mockData[employeeId] || [];
  }
  
  const resp = await api.get(`/employees/${employeeId}/allowances`);
  return resp.data?.data || resp.data || [];
}

export async function listEmployeeDeductions(employeeId) {
  if (USE_MOCKS) {
    const mockData = {
      1: [ // John Doe
        {
          id: 1,
          deduction_type_id: 1,
          deduction_type: { id: 1, name: 'Medical Insurance', calculation_method: 'fixed' },
          amount: 150,
          start_date: '2024-01-01',
          end_date: null,
          is_active: true,
          notes: 'Standard medical plan'
        }
      ],
      2: [ // Jane Smith
        {
          id: 2,
          deduction_type_id: 1,
          deduction_type: { id: 1, name: 'Medical Insurance', calculation_method: 'fixed' },
          amount: 200,
          start_date: '2024-01-01',
          end_date: null,
          is_active: true,
          notes: 'Premium medical plan'
        },
        {
          id: 3,
          deduction_type_id: 2,
          deduction_type: { id: 2, name: 'Loan Repayment', calculation_method: 'fixed' },
          amount: 300,
          start_date: '2024-02-01',
          end_date: '2024-12-31',
          is_active: true,
          notes: 'Personal loan - 11 months remaining'
        }
      ]
    };
    
    return mockData[employeeId] || [];
  }
  
  const resp = await api.get(`/employees/${employeeId}/deductions`);
  return resp.data?.data || resp.data || [];
}

export async function assignAllowanceToEmployee(employeeId, allowanceTypeId, assignment) {
  if (USE_MOCKS) {
    return {
      id: Date.now(),
      employee_id: employeeId,
      allowance_type_id: allowanceTypeId,
      ...assignment,
      created_at: new Date().toISOString()
    };
  }
  
  const resp = await api.post(`/employees/${employeeId}/allowances`, {
    allowance_type_id: allowanceTypeId,
    ...assignment
  });
  return resp.data?.data || resp.data;
}

export async function assignDeductionToEmployee(employeeId, deductionTypeId, assignment) {
  if (USE_MOCKS) {
    return {
      id: Date.now(),
      employee_id: employeeId,
      deduction_type_id: deductionTypeId,
      ...assignment,
      created_at: new Date().toISOString()
    };
  }
  
  const resp = await api.post(`/employees/${employeeId}/deductions`, {
    deduction_type_id: deductionTypeId,
    ...assignment
  });
  return resp.data?.data || resp.data;
}

export async function removeEmployeeAllowance(employeeId, allowanceId) {
  if (USE_MOCKS) {
    return { id: allowanceId, deleted: true };
  }
  
  const resp = await api.delete(`/employees/${employeeId}/allowances/${allowanceId}`);
  return resp.data?.data || resp.data;
}

export async function removeEmployeeDeduction(employeeId, deductionId) {
  if (USE_MOCKS) {
    return { id: deductionId, deleted: true };
  }
  
  const resp = await api.delete(`/employees/${employeeId}/deductions/${deductionId}`);
  return resp.data?.data || resp.data;
}

// Bulk Assignment Functions
export async function bulkAssignAllowances(allowanceTypeId, assignments) {
  if (USE_MOCKS) {
    return {
      allowance_type_id: allowanceTypeId,
      assignments: assignments.map((assignment, index) => ({
        id: Date.now() + index,
        ...assignment,
        created_at: new Date().toISOString()
      })),
      success_count: assignments.length,
      failed_count: 0
    };
  }
  
  const resp = await api.post(`/allowance-types/${allowanceTypeId}/bulk-assign`, {
    assignments
  });
  return resp.data?.data || resp.data;
}

export async function bulkAssignDeductions(deductionTypeId, assignments) {
  if (USE_MOCKS) {
    return {
      deduction_type_id: deductionTypeId,
      assignments: assignments.map((assignment, index) => ({
        id: Date.now() + index,
        ...assignment,
        created_at: new Date().toISOString()
      })),
      success_count: assignments.length,
      failed_count: 0
    };
  }
  
  const resp = await api.post(`/deduction-types/${deductionTypeId}/bulk-assign`, {
    assignments
  });
  return resp.data?.data || resp.data;
}

// Payroll Impact Calculations
export async function calculatePayrollImpact(employeeId, allowances = [], deductions = []) {
  if (USE_MOCKS) {
    // Mock calculation logic
    const basicSalary = 5000; // Mock basic salary
    let totalAllowances = 0;
    let totalDeductions = 0;
    let taxableAllowances = 0;
    let taxDeductibleDeductions = 0;

    allowances.forEach(allowance => {
      const amount = allowance.calculation_method === 'percentage' 
        ? (basicSalary * allowance.amount / 100)
        : (allowance.amount || 0);
      totalAllowances += amount;
      if (allowance.is_taxable) {
        taxableAllowances += amount;
      }
    });

    deductions.forEach(deduction => {
      const amount = deduction.calculation_method === 'percentage'
        ? (basicSalary * deduction.amount / 100)
        : (deduction.amount || 0);
      totalDeductions += amount;
      if (deduction.is_taxable) { // Tax benefit
        taxDeductibleDeductions += amount;
      }
    });

    const grossSalary = basicSalary + totalAllowances;
    const taxableIncome = basicSalary + taxableAllowances - taxDeductibleDeductions;
    const estimatedPAYE = Math.max(0, (taxableIncome - 4200) * 0.25); // Simplified PAYE calculation
    const netSalary = grossSalary - totalDeductions - estimatedPAYE;

    return {
      employee_id: employeeId,
      basic_salary: basicSalary,
      total_allowances: totalAllowances,
      total_deductions: totalDeductions,
      gross_salary: grossSalary,
      taxable_income: taxableIncome,
      estimated_paye: estimatedPAYE,
      net_salary: netSalary,
      breakdown: {
        allowances: allowances.map(allowance => ({
          ...allowance,
          calculated_amount: allowance.calculation_method === 'percentage' 
            ? (basicSalary * allowance.amount / 100)
            : allowance.amount
        })),
        deductions: deductions.map(deduction => ({
          ...deduction,
          calculated_amount: deduction.calculation_method === 'percentage'
            ? (basicSalary * deduction.amount / 100)
            : deduction.amount
        }))
      }
    };
  }
  
  const resp = await api.post(`/payroll/calculate-impact`, {
    employee_id: employeeId,
    allowances,
    deductions
  });
  return resp.data?.data || resp.data;
}

// Bulk Import/Export Functions
export async function exportAllowanceTemplate() {
  const headers = [
    'employee_id',
    'allowance_type_name',
    'amount',
    'start_date',
    'end_date',
    'notes'
  ];
  
  const csvContent = headers.join(',') + '\n' +
    '# Example data - replace with actual employee data\n' +
    'EMP001,Transport Allowance,500,2024-01-01,,Standard transport allowance\n' +
    'EMP001,Housing Allowance,20,2024-01-01,,20% of basic salary\n' +
    'EMP002,Transport Allowance,600,2024-01-01,,Enhanced transport for senior role';
  
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  return blob;
}

export async function exportDeductionTemplate() {
  const headers = [
    'employee_id',
    'deduction_type_name', 
    'amount',
    'start_date',
    'end_date',
    'notes'
  ];
  
  const csvContent = headers.join(',') + '\n' +
    '# Example data - replace with actual employee data\n' +
    'EMP001,Medical Insurance,150,2024-01-01,,Standard medical plan\n' +
    'EMP002,Medical Insurance,200,2024-01-01,,Premium medical plan\n' +
    'EMP002,Loan Repayment,300,2024-02-01,2024-12-31,Personal loan repayment';
  
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  return blob;
}

export async function bulkImportAllowances(csvData, validateOnly = false) {
  if (USE_MOCKS) {
    // Mock validation/import results
    const mockResults = {
      total_rows: 3,
      valid_rows: 2,
      invalid_rows: 1,
      imported_count: validateOnly ? 0 : 2,
      validation_errors: [
        {
          row: 3,
          employee_id: 'EMP999',
          errors: ['Employee not found', 'Invalid allowance type']
        }
      ],
      imported_data: validateOnly ? [] : [
        {
          employee_id: 'EMP001',
          allowance_type: 'Transport Allowance',
          amount: 500,
          status: 'imported'
        },
        {
          employee_id: 'EMP001',
          allowance_type: 'Housing Allowance', 
          amount: 20,
          status: 'imported'
        }
      ]
    };
    
    return mockResults;
  }
  
  const formData = new FormData();
  formData.append('csv_file', new Blob([csvData], { type: 'text/csv' }));
  formData.append('validate_only', validateOnly.toString());
  
  const resp = await api.post('/allowances/bulk-import', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
  return resp.data?.data || resp.data;
}

export async function bulkImportDeductions(csvData, validateOnly = false) {
  if (USE_MOCKS) {
    // Mock validation/import results
    const mockResults = {
      total_rows: 3,
      valid_rows: 3,
      invalid_rows: 0,
      imported_count: validateOnly ? 0 : 3,
      validation_errors: [],
      imported_data: validateOnly ? [] : [
        {
          employee_id: 'EMP001',
          deduction_type: 'Medical Insurance',
          amount: 150,
          status: 'imported'
        },
        {
          employee_id: 'EMP002',
          deduction_type: 'Medical Insurance',
          amount: 200,
          status: 'imported'
        },
        {
          employee_id: 'EMP002',
          deduction_type: 'Loan Repayment',
          amount: 300,
          status: 'imported'
        }
      ]
    };
    
    return mockResults;
  }
  
  const formData = new FormData();
  formData.append('csv_file', new Blob([csvData], { type: 'text/csv' }));
  formData.append('validate_only', validateOnly.toString());
  
  const resp = await api.post('/deductions/bulk-import', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
  return resp.data?.data || resp.data;
}
