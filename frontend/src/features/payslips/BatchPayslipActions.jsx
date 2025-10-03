/**
 * BatchPayslipActions Component
 * Provides batch actions for payslips in a payroll run
 */

import React, { useState } from 'react';
import { FiDownload, FiMail, FiPrinter, FiLoader } from 'react-icons/fi';
import { 
  downloadPayrollArchive,
  emailBatchPayslips,
  printBatchPayslips
} from './api';
import { notify } from '../../lib/ui/toast';

const BatchPayslipActions = ({ 
  payslips = [], 
  payrollRun = {}, 
  onAction = () => {} 
}) => {
  const [loading, setLoading] = useState({});

  // Filter payslips that have emails
  const payslipsWithEmail = payslips.filter(p => p.email);
  
  const handleDownloadZip = async () => {
    try {
      setLoading(prev => ({ ...prev, download: true }));
      onAction('download', 'started', { count: payslips.length });
      
      const zipBlob = await downloadPayrollArchive(payrollRun.id, { template: 'default' });
      
      // Download the zip file
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Payslips-${payrollRun.pay_period}.zip`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      notify.success(`All payslips downloaded as ZIP file`);
      onAction('download', 'completed', { count: payslips.length });
    } catch (error) {
      console.error('Failed to download payslips:', error);
      notify.error(`Failed to download payslips: ${error.message}`);
      onAction('download', 'failed', { error: error.message });
    } finally {
      setLoading(prev => ({ ...prev, download: false }));
    }
  };

  const handleEmailAll = async () => {
    try {
      setLoading(prev => ({ ...prev, email: true }));
      onAction('email', 'started', { count: payslipsWithEmail.length });
      
      // Only email payslips that have emails
      const payslipIds = payslipsWithEmail.map(p => p.id);
      
      const result = await emailBatchPayslips(payslipIds, { 
        template: 'default',
        dryRun: false
      });
      
      notify.success(`Sent ${result.sent} payslips via email`);
      onAction('email', 'completed', { 
        count: payslipsWithEmail.length,
        sent: result.sent,
        failed: result.failed
      });
    } catch (error) {
      console.error('Failed to email payslips:', error);
      notify.error(`Failed to email payslips: ${error.message}`);
      onAction('email', 'failed', { error: error.message });
    } finally {
      setLoading(prev => ({ ...prev, email: false }));
    }
  };

  const handlePrintAll = async () => {
    try {
      setLoading(prev => ({ ...prev, print: true }));
      onAction('print', 'started', { count: payslips.length });
      
      // For printing, we'll download all PDFs and open them in a new window
      const pdfBlob = await downloadPayrollArchive(payrollRun.id, { template: 'default' });
      
      // Create a URL and open it in a new window for printing
      const url = URL.createObjectURL(pdfBlob);
      const printWindow = window.open(url, '_blank');
      
      if (printWindow) {
        printWindow.onload = function() {
          printWindow.print();
        };
      } else {
        throw new Error('Unable to open print window. Please disable popup blocker.');
      }
      
      notify.success(`Sent all payslips to printer`);
      onAction('print', 'completed', { count: payslips.length });
    } catch (error) {
      console.error('Failed to print payslips:', error);
      notify.error(`Failed to print payslips: ${error.message}`);
      onAction('print', 'failed', { error: error.message });
    } finally {
      setLoading(prev => ({ ...prev, print: false }));
    }
  };
  
  // Disable batch actions if no payslips
  const isDisabled = payslips.length === 0;
  const isEmailDisabled = isDisabled || payslipsWithEmail.length === 0;

  return (
    <div className="mb-4">
      <h3 className="text-sm font-medium text-gray-700 mb-2">Batch Actions</h3>
      
      <div className="flex flex-wrap gap-2">
        {/* Download ZIP */}
        <button
          onClick={handleDownloadZip}
          disabled={isDisabled || loading.download}
          className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md 
                    text-white bg-blue-600 hover:bg-blue-700 focus:outline-none disabled:opacity-50"
          title="Download all payslips as ZIP"
        >
          {loading.download ? (
            <>
              <FiLoader className="animate-spin mr-2" />
              <span>Downloading...</span>
            </>
          ) : (
            <>
              <FiDownload className="mr-2" />
              <span>Download All</span>
            </>
          )}
        </button>
        
        {/* Email All */}
        <button
          onClick={handleEmailAll}
          disabled={isEmailDisabled || loading.email}
          className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md 
                    text-white bg-purple-600 hover:bg-purple-700 focus:outline-none disabled:opacity-50"
          title={payslipsWithEmail.length > 0 ? "Email all payslips to employees" : "No employees with email addresses"}
        >
          {loading.email ? (
            <>
              <FiLoader className="animate-spin mr-2" />
              <span>Emailing...</span>
            </>
          ) : (
            <>
              <FiMail className="mr-2" />
              <span>Email {payslipsWithEmail.length > 0 ? `(${payslipsWithEmail.length})` : ''}</span>
            </>
          )}
        </button>
        
        {/* Print All */}
        <button
          onClick={handlePrintAll}
          disabled={isDisabled || loading.print}
          className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md 
                    text-white bg-gray-600 hover:bg-gray-700 focus:outline-none disabled:opacity-50"
          title="Print all payslips"
        >
          {loading.print ? (
            <>
              <FiLoader className="animate-spin mr-2" />
              <span>Printing...</span>
            </>
          ) : (
            <>
              <FiPrinter className="mr-2" />
              <span>Print All</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default BatchPayslipActions;
