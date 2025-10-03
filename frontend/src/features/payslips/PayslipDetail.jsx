/**
 * PayslipDetail Component
 * Individual payslip viewing page with full actions
 */

import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from 'react-query';
import { FiArrowLeft, FiUser, FiCalendar, FiDollarSign } from 'react-icons/fi';
import { getPayslip } from './api';
import { useAuth } from '../../lib/auth/AuthContext';
import PayslipActions from './PayslipActions';
import Skeleton from '../../components/Skeleton';

const EmployerContributions = ({ contributions }) => {
  const { napsa, nhima, total } = contributions || {};
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium text-gray-700">Employer Contributions</div>
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-gray-600">NAPSA (Employer):</span>
        <span>{typeof napsa !== 'undefined' ? `ZMW ${Number(napsa || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '-'}</span>
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-gray-600">NHIMA (Employer):</span>
        <span>{typeof nhima !== 'undefined' ? `ZMW ${Number(nhima || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '-'}</span>
      </div>
      <div className="flex justify-between text-sm font-medium">
        <span>Total Employer Cost:</span>
        <span>{typeof total !== 'undefined' ? `ZMW ${Number(total || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '-'}</span>
      </div>
    </div>
  );
};

const PayslipDetail = () => {
  const { id } = useParams();
  const { hasRole } = useAuth();

  // Master detail toggle
  const [showDetails, setShowDetails] = useState(false);

  // Fetch payslip data
  const { data: payslip, isLoading, error } = useQuery(
    ['payslip', id],
    () => getPayslip(id),
    { enabled: !!id }
  );

  if (error && error.response?.status === 403) {
    return (
      <div className="card">
        <div className="text-center py-8">
          <div className="text-red-600 mb-4">Access Denied</div>
          <div className="text-gray-600">You don't have permission to view this payslip.</div>
          <Link to="/payroll" className="button mt-4">
            Back to Payroll
          </Link>
        </div>
      </div>
    );
  }

  if (error && error.response?.status === 404) {
    return (
      <div className="card">
        <div className="text-center py-8">
          <div className="text-gray-600 mb-4">Payslip not found</div>
          <Link to="/payroll" className="button mt-4">
            Back to Payroll
          </Link>
        </div>
      </div>
    );
  }

  const formatCurrency = (amount) => {
    return `ZMW ${Number(amount || 0).toLocaleString(undefined, { 
      minimumFractionDigits: 2, 
      maximumFractionDigits: 2 
    })}`;
  };

  const formatPeriod = (year, month) => {
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    return `${months[month - 1]} ${year}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link 
            to="/payroll" 
            className="flex items-center gap-2 text-blue-600 hover:text-blue-700"
          >
            <FiArrowLeft className="w-4 h-4" />
            Back to Payroll
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">Payslip Details</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-600">{showDetails ? 'Hide details' : 'Show details'}</span>
          <button
            type="button"
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${showDetails ? 'bg-blue-600' : 'bg-gray-300'}`}
            onClick={() => setShowDetails(v => !v)}
            aria-pressed={showDetails}
            aria-label="Toggle payslip details"
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${showDetails ? 'translate-x-5' : 'translate-x-1'}`}
            />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="card">
          <div className="space-y-4">
            <Skeleton height={24} width={200} />
            <Skeleton height={20} width={150} />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton height={16} width={100} />
                  <Skeleton height={20} width={80} />
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : !payslip ? (
        <div className="card">
          <div className="text-center py-8">
            <div className="text-gray-600">Unable to load payslip data</div>
          </div>
        </div>
      ) : (
        <>
          {/* Employee & Period Info */}
          <div className="card">
            <div className="flex items-start justify-between">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <FiUser className="w-5 h-5 text-blue-600" />
                  <div>
                    <h2 className="text-xl font-semibold text-gray-900">
                      {payslip.first_name} {payslip.last_name}
                    </h2>
                    <div className="text-gray-600">
                      Employee #{payslip.employee_number || payslip.employee_id}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-6 text-sm text-gray-600">
                  <div className="flex items-center gap-2">
                    <FiCalendar className="w-4 h-4" />
                    <span>{formatPeriod(payslip.period_year, payslip.period_month)}</span>
                  </div>
                  {payslip.department_name && (
                    <div>Department: {payslip.department_name}</div>
                  )}
                  {payslip.position_title && (
                    <div>Position: {payslip.position_title}</div>
                  )}
                </div>
              </div>

              {/* Actions */}
              <PayslipActions
                payslip={payslip}
                size="normal"
                showLabels={true}
                orientation="horizontal"
                onAction={(action, status, error) => {
                  console.log(`Payslip action: ${action} - ${status}`, error);
                }}
              />
            </div>
          </div>

          {/* Financial Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Earnings */}
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <FiDollarSign className="w-5 h-5 text-green-600" />
                  Earnings
                </h3>
              </div>
              <div className="space-y-3">
                {showDetails && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Basic Salary:</span>
                      <span className="font-medium">{formatCurrency(payslip.earnings?.basic)}</span>
                    </div>
                    {payslip.earnings?.allowances_breakdown?.taxable > 0 && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Taxable Allowances:</span>
                        <span className="font-medium">{formatCurrency(payslip.earnings.allowances_breakdown.taxable)}</span>
                      </div>
                    )}
                    {payslip.earnings?.allowances_breakdown?.non_taxable > 0 && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Non-taxable Allowances:</span>
                        <span className="font-medium">{formatCurrency(payslip.earnings.allowances_breakdown.non_taxable)}</span>
                      </div>
                    )}
                  </>
                )}
                <div className="border-t pt-3">
                  <div className="flex justify-between font-semibold text-lg">
                    <span>Gross Pay:</span>
                    <span className="text-green-600">{formatCurrency(payslip.gross)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Deductions */}
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Deductions</h3>
              </div>
              <div className="space-y-3">
                {showDetails && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-gray-600">PAYE Tax:</span>
                      <span className="font-medium">{formatCurrency(payslip.deductions?.paye)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">NAPSA (Employee):</span>
                      <span className="font-medium">{formatCurrency(payslip.deductions?.napsa_employee)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">NHIMA (Employee):</span>
                      <span className="font-medium">{formatCurrency(payslip.deductions?.nhima_employee)}</span>
                    </div>
                    {payslip.deductions?.other > 0 && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Other Deductions:</span>
                        <span className="font-medium">{formatCurrency(payslip.deductions.other)}</span>
                      </div>
                    )}
                  </>
                )}
                <div className="border-t pt-3">
                  <div className="flex justify-between font-semibold text-lg">
                    <span>Total Deductions:</span>
                    <span className="text-red-600">
                      {formatCurrency(
                        (payslip.deductions?.paye || 0) +
                        (payslip.deductions?.napsa_employee || 0) +
                        (payslip.deductions?.nhima_employee || 0) +
                        (payslip.deductions?.other || 0)
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Net Pay & Summary */}
            <div className="card">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Summary</h3>
              <div className="space-y-4">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <div className="text-center">
                    <div className="text-sm text-blue-600 font-medium mb-1">NET PAY</div>
                    <div className="text-2xl font-bold text-blue-900">
                      {formatCurrency(payslip.net)}
                    </div>
                  </div>
                </div>

                {/* Employer Contributions */}
                {payslip.details?.employerContributions && showDetails && (
                  <EmployerContributions
                    contributions={payslip.details.employerContributions}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Run Information */}
          {hasRole(['admin', 'hr_manager', 'payroll_officer']) && showDetails && (
            <div className="card">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Payroll Run Information</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-gray-600">Run Status:</span>
                  <div className="font-medium">{payslip.run_status}</div>
                </div>
                <div>
                  <span className="text-gray-600">Workflow Status:</span>
                  <div className="font-medium">{payslip.workflow_status}</div>
                </div>
                <div>
                  <span className="text-gray-600">Run ID:</span>
                  <div className="font-medium font-mono text-xs">{payslip.run_id}</div>
                </div>
                <div>
                  <span className="text-gray-600">Payslip ID:</span>
                  <div className="font-medium font-mono text-xs">{payslip.id}</div>
                </div>
              </div>
              {payslip.run_description && (
                <div className="mt-3 pt-3 border-t">
                  <span className="text-gray-600">Description:</span>
                  <div className="font-medium">{payslip.run_description}</div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default PayslipDetail;
