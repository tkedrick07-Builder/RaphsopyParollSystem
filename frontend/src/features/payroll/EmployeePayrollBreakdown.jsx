import React from 'react';
import { useQuery } from 'react-query';
import Skeleton from '../../components/Skeleton';
import { listEmployeeAllowances, listEmployeeDeductions, calculatePayrollImpact } from '../allowances/api';

function EmployeeDetailModal({ employee, onClose, year, month }) {
  const [activeTab, setActiveTab] = React.useState('breakdown');
  
  const allowancesQuery = useQuery(
    ['employee-allowances', employee.id],
    () => listEmployeeAllowances(employee.id),
    { enabled: !!employee.id }
  );

  const deductionsQuery = useQuery(
    ['employee-deductions', employee.id],
    () => listEmployeeDeductions(employee.id),
    { enabled: !!employee.id }
  );

  const allowances = allowancesQuery.data || [];
  const deductions = deductionsQuery.data || [];

  // Calculate active allowances/deductions for the current period
  const currentDate = new Date(year, month - 1, 1);
  const activeAllowances = allowances.filter(a => {
    const startDate = new Date(a.start_date);
    const endDate = a.end_date ? new Date(a.end_date) : null;
    return a.is_active && startDate <= currentDate && (!endDate || endDate >= currentDate);
  });

  const activeDeductions = deductions.filter(d => {
    const startDate = new Date(d.start_date);
    const endDate = d.end_date ? new Date(d.end_date) : null;
    return d.is_active && startDate <= currentDate && (!endDate || endDate >= currentDate);
  });

  // Payroll impact calculation
  const impactQuery = useQuery(
    ['payroll-impact', employee.id, activeAllowances.length, activeDeductions.length],
    () => calculatePayrollImpact(employee.id, activeAllowances, activeDeductions),
    { 
      enabled: !!employee.id && (activeAllowances.length > 0 || activeDeductions.length > 0)
    }
  );

  const impact = impactQuery.data;
  const basicSalary = employee.basic_salary || 0;

  if (!employee) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.7)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div style={{
        background: 'var(--color-background)',
        borderRadius: 12,
        padding: 24,
        maxWidth: 900,
        width: '90%',
        maxHeight: '90vh',
        overflow: 'auto'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h3 style={{ margin: 0 }}>
              {employee.first_name} {employee.last_name} ({employee.employee_id})
            </h3>
            <div style={{ fontSize: 14, opacity: 0.7, marginTop: 4 }}>
              Payroll Impact Preview - {year}-{String(month).padStart(2, '0')}
            </div>
          </div>
          <button 
            type="button" 
            onClick={onClose}
            style={{ 
              background: 'transparent', 
              border: 'none', 
              fontSize: 20, 
              cursor: 'pointer',
              color: 'var(--color-muted)'
            }}
          >
            ×
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 24, borderBottom: '1px solid #2b3759' }}>
          <button
            type="button"
            className={`button ${activeTab === 'breakdown' ? 'button-primary' : 'button-secondary'}`}
            onClick={() => setActiveTab('breakdown')}
            style={{ borderRadius: '6px 6px 0 0' }}
          >
            Breakdown
          </button>
          <button
            type="button"
            className={`button ${activeTab === 'allowances' ? 'button-primary' : 'button-secondary'}`}
            onClick={() => setActiveTab('allowances')}
            style={{ borderRadius: '6px 6px 0 0' }}
          >
            Allowances ({activeAllowances.length})
          </button>
          <button
            type="button"
            className={`button ${activeTab === 'deductions' ? 'button-primary' : 'button-secondary'}`}
            onClick={() => setActiveTab('deductions')}
            style={{ borderRadius: '6px 6px 0 0' }}
          >
            Deductions ({activeDeductions.length})
          </button>
        </div>

        {activeTab === 'breakdown' && (
          <div>
            {impactQuery.isLoading ? (
              <div style={{ display: 'grid', gap: 12 }}>
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                    <Skeleton height={14} width={150} />
                    <Skeleton height={14} width={80} />
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 16 }}>
                {/* Basic Information */}
                <div style={{
                  border: '1px solid #2b3759',
                  borderRadius: 8,
                  padding: 16,
                  background: 'rgba(43,55,89,0.05)'
                }}>
                  <h4 style={{ margin: '0 0 16px 0', color: 'var(--color-primary)' }}>Basic Information</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Basic Salary:</span>
                      <span style={{ fontWeight: 600 }}>K{Number(basicSalary).toLocaleString()}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Department:</span>
                      <span>{employee.department_name || employee.department?.name || '-'}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Position:</span>
                      <span>{employee.position_title || employee.position?.title || '-'}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Employment Status:</span>
                      <span>{employee.employment_status}</span>
                    </div>
                  </div>
                </div>

                {/* Payroll Calculation */}
                {impact ? (
                  <div style={{
                    border: '1px solid #2b3759',
                    borderRadius: 8,
                    padding: 16
                  }}>
                    <h4 style={{ margin: '0 0 16px 0', color: 'var(--color-primary)' }}>Payroll Calculation</h4>
                    <div style={{ display: 'grid', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        <span>Basic Salary:</span>
                        <span style={{ fontWeight: 600 }}>K{Number(impact.basic_salary).toLocaleString()}</span>
                      </div>
                      
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        <span style={{ color: '#22c55e' }}>Total Allowances:</span>
                        <span style={{ fontWeight: 600, color: '#22c55e' }}>+K{Number(impact.total_allowances).toLocaleString()}</span>
                      </div>
                      
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', fontWeight: 600, fontSize: 16 }}>
                        <span>Gross Salary:</span>
                        <span>K{Number(impact.gross_salary).toLocaleString()}</span>
                      </div>
                      
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        <span>Taxable Income:</span>
                        <span>K{Number(impact.taxable_income).toLocaleString()}</span>
                      </div>
                      
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        <span style={{ color: '#ef4444' }}>Estimated PAYE:</span>
                        <span style={{ color: '#ef4444' }}>-K{Number(impact.estimated_paye).toLocaleString()}</span>
                      </div>
                      
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                        <span style={{ color: '#ef4444' }}>Other Deductions:</span>
                        <span style={{ color: '#ef4444' }}>-K{Number(impact.total_deductions).toLocaleString()}</span>
                      </div>
                      
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderTop: '2px solid var(--color-primary)', fontWeight: 600, fontSize: 18, color: 'var(--color-primary)' }}>
                        <span>Net Salary:</span>
                        <span>K{Number(impact.net_salary).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div style={{ 
                    border: '1px solid #2b3759', 
                    borderRadius: 8, 
                    padding: 16, 
                    textAlign: 'center',
                    opacity: 0.7
                  }}>
                    <div style={{ marginBottom: 8, fontWeight: 600 }}>Standard Calculation</div>
                    <div style={{ fontSize: 14 }}>
                      No active allowances or deductions for this period.
                      Net salary will be basic salary minus statutory deductions (PAYE, NAPSA, NHIMA).
                    </div>
                    <div style={{ marginTop: 12, padding: '8px 16px', background: 'rgba(52, 152, 219, 0.1)', borderRadius: 6 }}>
                      Estimated Net: K{(Number(basicSalary) * 0.7).toLocaleString()} 
                      <span style={{ fontSize: 12, opacity: 0.7, marginLeft: 8 }}>(~70% of basic)</span>
                    </div>
                  </div>
                )}

                {/* Detailed Breakdown */}
                {impact && impact.breakdown && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                    {/* Allowances Detail */}
                    <div style={{
                      border: '1px solid #2b3759',
                      borderRadius: 8,
                      padding: 16
                    }}>
                      <h4 style={{ margin: '0 0 12px 0', color: '#22c55e' }}>Allowances Detail</h4>
                      {impact.breakdown.allowances.length === 0 ? (
                        <div style={{ opacity: 0.6, fontSize: 14 }}>No allowances</div>
                      ) : (
                        <div style={{ display: 'grid', gap: 8 }}>
                          {impact.breakdown.allowances.map((allowance, index) => (
                            <div key={index} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                              <div>
                                <div style={{ fontSize: 14 }}>{allowance.allowance_type?.name}</div>
                                <div style={{ fontSize: 11, opacity: 0.7 }}>
                                  {allowance.calculation_method === 'percentage' ? `${allowance.amount}%` : `K${allowance.amount}`}
                                </div>
                              </div>
                              <div style={{ fontWeight: 500, color: '#22c55e' }}>
                                K{Number(allowance.calculated_amount || allowance.amount).toLocaleString()}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Deductions Detail */}
                    <div style={{
                      border: '1px solid #2b3759',
                      borderRadius: 8,
                      padding: 16
                    }}>
                      <h4 style={{ margin: '0 0 12px 0', color: '#ef4444' }}>Deductions Detail</h4>
                      {impact.breakdown.deductions.length === 0 ? (
                        <div style={{ opacity: 0.6, fontSize: 14 }}>No deductions</div>
                      ) : (
                        <div style={{ display: 'grid', gap: 8 }}>
                          {impact.breakdown.deductions.map((deduction, index) => (
                            <div key={index} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                              <div>
                                <div style={{ fontSize: 14 }}>{deduction.deduction_type?.name}</div>
                                <div style={{ fontSize: 11, opacity: 0.7 }}>
                                  {deduction.calculation_method === 'percentage' ? `${deduction.amount}%` : `K${deduction.amount}`}
                                  {deduction.is_taxable && <span style={{ color: '#fbbf24', marginLeft: 4 }}>TAX BENEFIT</span>}
                                </div>
                              </div>
                              <div style={{ fontWeight: 500, color: '#ef4444' }}>
                                K{Number(deduction.calculated_amount || deduction.amount).toLocaleString()}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'allowances' && (
          <div>
            {allowancesQuery.isLoading ? (
              <div style={{ display: 'grid', gap: 12 }}>
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} style={{ padding: 16, border: '1px solid #2b3759', borderRadius: 8 }}>
                    <Skeleton height={16} width={200} style={{ marginBottom: 8 }} />
                    <Skeleton height={12} width="100%" />
                  </div>
                ))}
              </div>
            ) : allowances.length === 0 ? (
              <div style={{ textAlign: 'center', opacity: 0.6, padding: 40 }}>
                No allowances assigned to this employee
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {allowances.map((allowance) => {
                  const isActive = activeAllowances.some(a => a.id === allowance.id);
                  return (
                    <div key={allowance.id} style={{
                      border: '1px solid #2b3759',
                      borderRadius: 8,
                      padding: 16,
                      opacity: isActive ? 1 : 0.5,
                      background: isActive ? 'rgba(34, 197, 94, 0.05)' : 'rgba(43,55,89,0.05)'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 8 }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 4 }}>
                            {allowance.allowance_type?.name}
                          </div>
                          <div style={{ fontSize: 12, opacity: 0.7 }}>
                            {allowance.allowance_type?.calculation_method === 'percentage' 
                              ? `${allowance.amount}% of basic salary`
                              : `K${Number(allowance.amount).toLocaleString()} fixed amount`
                            }
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 600, color: isActive ? '#22c55e' : 'var(--color-muted)' }}>
                            {allowance.allowance_type?.calculation_method === 'percentage'
                              ? `K${(Number(basicSalary) * Number(allowance.amount) / 100).toLocaleString()}`
                              : `K${Number(allowance.amount).toLocaleString()}`
                            }
                          </div>
                          <div style={{ fontSize: 11, opacity: 0.7 }}>
                            {isActive ? 'Active' : 'Inactive'}
                          </div>
                        </div>
                      </div>
                      
                      <div style={{ fontSize: 12, opacity: 0.8 }}>
                        <div>Period: {allowance.start_date} {allowance.end_date ? `to ${allowance.end_date}` : '(ongoing)'}</div>
                        {allowance.notes && (
                          <div style={{ marginTop: 4, fontStyle: 'italic' }}>{allowance.notes}</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'deductions' && (
          <div>
            {deductionsQuery.isLoading ? (
              <div style={{ display: 'grid', gap: 12 }}>
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} style={{ padding: 16, border: '1px solid #2b3759', borderRadius: 8 }}>
                    <Skeleton height={16} width={200} style={{ marginBottom: 8 }} />
                    <Skeleton height={12} width="100%" />
                  </div>
                ))}
              </div>
            ) : deductions.length === 0 ? (
              <div style={{ textAlign: 'center', opacity: 0.6, padding: 40 }}>
                No deductions assigned to this employee
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {deductions.map((deduction) => {
                  const isActive = activeDeductions.some(d => d.id === deduction.id);
                  return (
                    <div key={deduction.id} style={{
                      border: '1px solid #2b3759',
                      borderRadius: 8,
                      padding: 16,
                      opacity: isActive ? 1 : 0.5,
                      background: isActive ? 'rgba(239, 68, 68, 0.05)' : 'rgba(43,55,89,0.05)'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 8 }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 4 }}>
                            {deduction.deduction_type?.name}
                            {deduction.is_taxable && (
                              <span style={{ 
                                fontSize: 10, 
                                padding: '2px 6px', 
                                borderRadius: 10, 
                                background: 'rgba(251, 191, 36, 0.2)', 
                                color: '#fbbf24',
                                marginLeft: 8
                              }}>
                                TAX BENEFIT
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 12, opacity: 0.7 }}>
                            {deduction.deduction_type?.calculation_method === 'percentage' 
                              ? `${deduction.amount}% of basic salary`
                              : `K${Number(deduction.amount).toLocaleString()} fixed amount`
                            }
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 600, color: isActive ? '#ef4444' : 'var(--color-muted)' }}>
                            {deduction.deduction_type?.calculation_method === 'percentage'
                              ? `K${(Number(basicSalary) * Number(deduction.amount) / 100).toLocaleString()}`
                              : `K${Number(deduction.amount).toLocaleString()}`
                            }
                          </div>
                          <div style={{ fontSize: 11, opacity: 0.7 }}>
                            {isActive ? 'Active' : 'Inactive'}
                          </div>
                        </div>
                      </div>
                      
                      <div style={{ fontSize: 12, opacity: 0.8 }}>
                        <div>Period: {deduction.start_date} {deduction.end_date ? `to ${deduction.end_date}` : '(ongoing)'}</div>
                        {deduction.notes && (
                          <div style={{ marginTop: 4, fontStyle: 'italic' }}>{deduction.notes}</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function EmployeePayrollBreakdown({ employees, preview, year, month, calculating, onPreview }) {
  const [selectedEmployee, setSelectedEmployee] = React.useState(null);
  const [showDetailsFor, setShowDetailsFor] = React.useState(new Set());

  const toggleDetails = (empId) => {
    setShowDetailsFor(prev => {
      const newSet = new Set(prev);
      if (newSet.has(empId)) {
        newSet.delete(empId);
      } else {
        newSet.add(empId);
      }
      return newSet;
    });
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h4 style={{ margin: 0 }}>Employee Preview ({employees.length})</h4>
        <button 
          type="button" 
          className="button" 
          onClick={onPreview} 
          disabled={calculating}
          style={{ padding: '4px 12px', fontSize: 12 }}
        >
          {calculating ? 'Calculating...' : 'Refresh Preview'}
        </button>
      </div>

      <div style={{ 
        border: '1px solid #2b3759', 
        borderRadius: 8, 
        maxHeight: 400, 
        overflow: 'auto' 
      }}>
        <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
          <thead style={{ position: 'sticky', top: 0, background: 'var(--color-background)', zIndex: 1 }}>
            <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
              <th style={{ padding: '8px 4px', width: 32 }}></th>
              <th style={{ padding: '8px 4px' }}>Employee</th>
              <th style={{ padding: '8px 4px' }}>Basic</th>
              <th style={{ padding: '8px 4px' }}>Allowances</th>
              <th style={{ padding: '8px 4px' }}>Deductions</th>
              <th style={{ padding: '8px 4px' }}>Net (Est.)</th>
              <th style={{ padding: '8px 4px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((emp) => {
              const previewData = preview[emp.id];
              const showDetails = showDetailsFor.has(emp.id);
              const basic = Number(emp.basic_salary || 0);
              const gross = Number(previewData?.grossSalary || basic);
              const net = Number(previewData?.netSalaryAfterStatutory || gross * 0.7);
              const allowances = gross - basic;
              const deductions = gross - net;
              
              return (
                <React.Fragment key={emp.id}>
                  <tr style={{ 
                    borderBottom: '1px solid rgba(255,255,255,0.05)',
                    backgroundColor: showDetails ? 'rgba(52, 152, 219, 0.05)' : 'transparent'
                  }}>
                    <td style={{ padding: '8px 4px' }}>
                      <button
                        type="button"
                        onClick={() => toggleDetails(emp.id)}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 4,
                          border: '1px solid #2b3759',
                          background: 'transparent',
                          cursor: 'pointer',
                          fontSize: 12,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                        title={showDetails ? 'Hide details' : 'Show details'}
                      >
                        {showDetails ? '−' : '+'}
                      </button>
                    </td>
                    <td style={{ padding: '8px 4px' }}>
                      <div style={{ fontWeight: 500 }}>
                        {emp.first_name} {emp.last_name}
                      </div>
                      <div style={{ fontSize: 11, opacity: 0.7 }}>
                        {emp.employee_id} • {emp.department_name || '-'}
                      </div>
                    </td>
                    <td style={{ padding: '8px 4px', fontWeight: 500 }}>
                      K{basic.toLocaleString()}
                    </td>
                    <td style={{ padding: '8px 4px', color: allowances > 0 ? '#22c55e' : 'inherit' }}>
                      {allowances > 0 ? `+K${allowances.toLocaleString()}` : '-'}
                    </td>
                    <td style={{ padding: '8px 4px', color: deductions > 0 ? '#ef4444' : 'inherit' }}>
                      {deductions > 0 ? `-K${deductions.toLocaleString()}` : '-'}
                    </td>
                    <td style={{ padding: '8px 4px', fontWeight: 600, fontSize: 14 }}>
                      K{net.toLocaleString()}
                    </td>
                    <td style={{ padding: '8px 4px' }}>
                      <button
                        type="button"
                        className="button"
                        onClick={() => setSelectedEmployee(emp)}
                        style={{ padding: '4px 8px', fontSize: 11 }}
                        title="View detailed breakdown"
                      >
                        📊 Details
                      </button>
                    </td>
                  </tr>
                  
                  {showDetails && (
                    <tr>
                      <td colSpan={7} style={{ 
                        padding: 16, 
                        background: 'rgba(52, 152, 219, 0.02)',
                        borderBottom: '1px solid rgba(255,255,255,0.05)'
                      }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, fontSize: 12 }}>
                          <div>
                            <div style={{ fontWeight: 600, marginBottom: 8, color: 'var(--color-primary)' }}>Preview Calculation</div>
                            <div style={{ display: 'grid', gap: 4 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>Gross Salary:</span>
                                <span>K{gross.toLocaleString()}</span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>PAYE:</span>
                                <span>K{Number(previewData?.paye?.totalTax || 0).toLocaleString()}</span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>NAPSA (Employee):</span>
                                <span>K{Number(previewData?.napsa?.employeeContribution || 0).toLocaleString()}</span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>NHIMA (Employee):</span>
                                <span>K{Number(previewData?.nhima?.employeeContribution || 0).toLocaleString()}</span>
                              </div>
                            </div>
                          </div>
                          
                          <div>
                            <div style={{ fontWeight: 600, marginBottom: 8, color: '#22c55e' }}>Employer Costs</div>
                            <div style={{ display: 'grid', gap: 4 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>NAPSA (Employer):</span>
                                <span>K{Number(previewData?.napsa?.employerContribution || 0).toLocaleString()}</span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>NHIMA (Employer):</span>
                                <span>K{Number(previewData?.nhima?.employerContribution || 0).toLocaleString()}</span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 4 }}>
                                <span>Total Employer Cost:</span>
                                <span>K{Number(previewData?.employerCosts?.total || 0).toLocaleString()}</span>
                              </div>
                            </div>
                          </div>
                          
                          <div>
                            <div style={{ fontWeight: 600, marginBottom: 8, color: 'var(--color-primary)' }}>Summary</div>
                            <div style={{ display: 'grid', gap: 4 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>Total Deductions:</span>
                                <span>K{Number(previewData?.totalStatutoryDeductions || 0).toLocaleString()}</span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, color: 'var(--color-primary)', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 4 }}>
                                <span>Net Salary:</span>
                                <span>K{net.toLocaleString()}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {selectedEmployee && (
        <EmployeeDetailModal
          employee={selectedEmployee}
          year={year}
          month={month}
          onClose={() => setSelectedEmployee(null)}
        />
      )}
    </div>
  );
}
