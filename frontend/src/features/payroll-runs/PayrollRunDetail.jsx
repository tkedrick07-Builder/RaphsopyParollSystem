/**
 * PayrollRunDetail Component
 * Mock implementation for testing payslip features
 */

import React from 'react';
import { useQuery } from 'react-query';
import { useParams } from 'react-router-dom';
import { getPayrollRun, getPayrollRunPayslips } from './api';
import PayslipActions from '../payslips/PayslipActions';
import BatchPayslipActions from '../payslips/BatchPayslipActions';

const PayrollRunDetail = () => {
  const { runId } = useParams();
  
  const { data: payrollRun } = useQuery(
    ['payrollRun', runId],
    () => getPayrollRun(runId),
    { enabled: !!runId }
  );
  
  const { data: payslipsData } = useQuery(
    ['payrollRunPayslips', runId],
    () => getPayrollRunPayslips(runId),
    { enabled: !!runId }
  );
  
  const payslips = payslipsData?.payslips || [];
  
  if (!payrollRun) {
    return <div>Loading...</div>;
  }
  
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Payroll Run Details</h1>
      
      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-4">Run Information</h2>
        <div className="bg-white shadow rounded-lg p-4">
          <p><strong>Pay Period:</strong> {payrollRun.pay_period}</p>
          <p><strong>Status:</strong> {payrollRun.status}</p>
          <p><strong>Total Employees:</strong> {payrollRun.total_employees}</p>
        </div>
      </div>
      
      <div className="mb-8">
        <BatchPayslipActions payslips={payslips} payrollRun={payrollRun} />
      </div>
      
      <div>
        <h2 className="text-xl font-semibold mb-4">Employee Payslips</h2>
        <div className="bg-white shadow rounded-lg overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Employee
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Employee #
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Gross
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Net
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {payslips.map((payslip) => (
                <tr key={payslip.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {payslip.first_name} {payslip.last_name}
                    </div>
                    <div className="text-sm text-gray-500">
                      {payslip.email || 'No email'}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {payslip.employee_number}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    K{payslip.gross?.toLocaleString() || '0.00'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    K{payslip.net?.toLocaleString() || '0.00'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <PayslipActions 
                      payslip={payslip}
                      size="small"
                      showLabels={false}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default PayrollRunDetail;
