/**
 * PayslipActions Component
 * Reusable component with buttons for viewing and emailing payslips
 */

import React, { useState } from 'react';
import { FiEye, FiMail, FiLoader } from 'react-icons/fi';
import { 
  viewPayslipPdf, 
  emailPayslip, 
  openPdfInNewTab
} from './api';
import { notify } from '../../lib/ui/toast';
import EmailPayslipModal from './EmailPayslipModal';

const PayslipActions = ({ 
  payslip, 
  size = 'normal', 
  showLabels = true, 
  orientation = 'horizontal',
  onAction = () => {} 
}) => {
  const [loading, setLoading] = useState({});
  const [emailModalOpen, setEmailModalOpen] = useState(false);

  const setActionLoading = (action, isLoading) => {
    setLoading(prev => ({ ...prev, [action]: isLoading }));
  };

  const handleViewPayslip = async () => {
    try {
      setActionLoading('view', true);
      onAction('view', 'started');
      
      const pdfBlob = await viewPayslipPdf(payslip.id, { template: 'default' });
      openPdfInNewTab(pdfBlob);
      
      onAction('view', 'completed');
      notify.success('Payslip opened in new tab');
    } catch (error) {
      console.error('Failed to view payslip:', error);
      onAction('view', 'failed', error);
      notify.error('Failed to view payslip: ' + (error.response?.data?.message || error.message));
    } finally {
      setActionLoading('view', false);
    }
  };


  const handleEmailPayslip = () => {
    setEmailModalOpen(true);
  };

  const handleEmailSubmit = async (emailOptions) => {
    try {
      setActionLoading('email', true);
      onAction('email', 'started');
      
      await emailPayslip(payslip.id, emailOptions);
      
      onAction('email', 'completed');
      notify.success(`Payslip emailed to ${payslip.email || 'employee'}`);
      setEmailModalOpen(false);
    } catch (error) {
      console.error('Failed to email payslip:', error);
      onAction('email', 'failed', error);
      notify.error('Failed to email payslip: ' + (error.response?.data?.message || error.message));
    } finally {
      setActionLoading('email', false);
    }
  };

  const buttonSizeClasses = {
    small: 'px-2 py-1 text-xs',
    normal: 'px-3 py-2 text-sm',
    large: 'px-4 py-2 text-base'
  };

  const iconSizeClasses = {
    small: 'w-3 h-3',
    normal: 'w-4 h-4', 
    large: 'w-5 h-5'
  };

  const containerClasses = orientation === 'horizontal' 
    ? 'flex flex-wrap gap-2 items-center' 
    : 'flex flex-col gap-2';

  const baseButtonClasses = `
    button inline-flex items-center gap-2 
    ${buttonSizeClasses[size]}
    disabled:opacity-50 disabled:cursor-not-allowed
    transition-all duration-200 hover:opacity-90
  `;

  const LoadingSpinner = ({ show }) => 
    show ? <FiLoader className={`${iconSizeClasses[size]} animate-spin`} /> : null;

  return (
    <>
      <div className={containerClasses}>
        {/* View Button (opens in new tab; use browser to print/download) */}
        <button
          onClick={handleViewPayslip}
          disabled={loading.view}
          className={`${baseButtonClasses} bg-blue-600 hover:bg-blue-700 text-white`}
          title="View payslip (you can print or download from the viewer)"
        >
          {loading.view ? (
            <LoadingSpinner show={true} />
          ) : (
            <FiEye className={iconSizeClasses[size]} />
          )}
          {showLabels && <span>View</span>}
        </button>

        {/* Email Button */}
        <button
          onClick={handleEmailPayslip}
          disabled={loading.email || !payslip.email}
          className={`${baseButtonClasses} bg-purple-600 hover:bg-purple-700 text-white`}
          title={payslip.email ? 'Email payslip to employee' : 'No email address available'}
        >
          {loading.email ? (
            <LoadingSpinner show={true} />
          ) : (
            <FiMail className={iconSizeClasses[size]} />
          )}
          {showLabels && <span>Email</span>}
        </button>
      </div>

      {/* Email Modal */}
      <EmailPayslipModal
        isOpen={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        onSubmit={handleEmailSubmit}
        payslip={payslip}
        loading={loading.email}
      />
    </>
  );
};

export default PayslipActions;
