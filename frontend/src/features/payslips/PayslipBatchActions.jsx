/**
 * PayslipBatchActions Component
 * Handles batch operations for payroll runs (generate all, email all, download archive)
 */

import React, { useState, useEffect } from 'react';
import { FiDownload, FiMail, FiFileText, FiLoader, FiCheck, FiAlertCircle } from 'react-icons/fi';
import { 
  generateRunPayslips, 
  emailRunPayslips, 
  downloadRunArchive, 
  getPayslipGenerationStatus,
  downloadBlob
} from './api';
import { notify } from '../../lib/ui/toast';
import EmailPayslipModal from './EmailPayslipModal';

const PayslipBatchActions = ({ 
  runId, 
  runStatus, 
  payslipCount = 0, 
  onStatusUpdate = () => {} 
}) => {
  const [loading, setLoading] = useState({});
  const [generationStatus, setGenerationStatus] = useState({
    totalCount: 0,
    generatedCount: 0,
    percentComplete: 0,
    allGenerated: false
  });
  const [emailModalOpen, setEmailModalOpen] = useState(false);

  const setActionLoading = (action, isLoading) => {
    setLoading(prev => ({ ...prev, [action]: isLoading }));
  };

  // Fetch generation status
  const fetchGenerationStatus = async () => {
    try {
      const result = await getPayslipGenerationStatus(runId);
      setGenerationStatus(result.data);
      onStatusUpdate(result.data);
    } catch (error) {
      console.error('Failed to fetch generation status:', error);
    }
  };

  // Fetch status on mount and when runId changes
  useEffect(() => {
    if (runId) {
      fetchGenerationStatus();
    }
  }, [runId]);

  const handleGenerateAll = async () => {
    try {
      setActionLoading('generate', true);
      
      const result = await generateRunPayslips(runId, { template: 'default' });
      
      notify.success(
        `Payslip generation completed. ` +
        `${result.data.successCount} generated, ${result.data.failureCount} failed.`
      );
      
      // Refresh status
      await fetchGenerationStatus();
      
    } catch (error) {
      console.error('Failed to generate payslips:', error);
      notify.error('Failed to generate payslips: ' + (error.response?.data?.message || error.message));
    } finally {
      setActionLoading('generate', false);
    }
  };

  const handleEmailAll = () => {
    setEmailModalOpen(true);
  };

  const handleEmailSubmit = async (emailOptions) => {
    try {
      setActionLoading('email', true);
      
      const result = await emailRunPayslips(runId, emailOptions);
      
      notify.success(
        `Email operation completed. ` +
        `${result.data.successCount} sent, ${result.data.failureCount} failed.`
      );
      
      setEmailModalOpen(false);
      
    } catch (error) {
      console.error('Failed to email payslips:', error);
      notify.error('Failed to email payslips: ' + (error.response?.data?.message || error.message));
    } finally {
      setActionLoading('email', false);
    }
  };

  const handleDownloadArchive = async () => {
    try {
      setActionLoading('archive', true);
      
      const archiveBlob = await downloadRunArchive(runId, { template: 'default' });
      const filename = `payslips_run_${runId}_${new Date().toISOString().split('T')[0]}.zip`;
      
      downloadBlob(archiveBlob, filename);
      
      notify.success('Payslip archive downloaded');
      
    } catch (error) {
      console.error('Failed to download archive:', error);
      notify.error('Failed to download archive: ' + (error.response?.data?.message || error.message));
    } finally {
      setActionLoading('archive', false);
    }
  };

  const canGeneratePayslips = runStatus === 'completed' || runStatus === 'finalized';
  const canEmailPayslips = runStatus === 'finalized' && generationStatus.allGenerated;
  const canDownloadArchive = generationStatus.allGenerated && generationStatus.totalCount > 0;

  return (
    <>
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <FiFileText className="w-5 h-5" />
            Payslip Operations
          </h3>
          <button
            onClick={fetchGenerationStatus}
            className="text-sm text-blue-600 hover:text-blue-700 underline"
          >
            Refresh Status
          </button>
        </div>

        {/* Generation Status */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">Generation Progress</span>
            <span className="text-sm text-gray-600">
              {generationStatus.generatedCount} / {generationStatus.totalCount} PDFs
            </span>
          </div>
          
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className={`h-2 rounded-full transition-all duration-300 ${
                generationStatus.allGenerated ? 'bg-green-600' : 'bg-blue-600'
              }`}
              style={{ width: `${generationStatus.percentComplete}%` }}
            ></div>
          </div>
          
          <div className="flex items-center justify-between mt-2 text-sm text-gray-600">
            <span>{generationStatus.percentComplete}% complete</span>
            {generationStatus.allGenerated && (
              <div className="flex items-center gap-1 text-green-600">
                <FiCheck className="w-4 h-4" />
                All generated
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Generate All Button */}
          <button
            onClick={handleGenerateAll}
            disabled={!canGeneratePayslips || loading.generate}
            className="flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white rounded-lg transition-colors disabled:cursor-not-allowed"
            title={!canGeneratePayslips ? 'Run must be completed to generate payslips' : 'Generate all payslip PDFs'}
          >
            {loading.generate ? (
              <FiLoader className="w-4 h-4 animate-spin" />
            ) : (
              <FiFileText className="w-4 h-4" />
            )}
            <span className="font-medium">
              {loading.generate ? 'Generating...' : 'Generate All PDFs'}
            </span>
          </button>

          {/* Email All Button */}
          <button
            onClick={handleEmailAll}
            disabled={!canEmailPayslips || loading.email}
            className="flex items-center justify-center gap-2 px-4 py-3 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-300 text-white rounded-lg transition-colors disabled:cursor-not-allowed"
            title={!canEmailPayslips ? 'Run must be finalized and PDFs generated to email payslips' : 'Email all payslips to employees'}
          >
            {loading.email ? (
              <FiLoader className="w-4 h-4 animate-spin" />
            ) : (
              <FiMail className="w-4 h-4" />
            )}
            <span className="font-medium">
              {loading.email ? 'Emailing...' : 'Email All'}
            </span>
          </button>

          {/* Download Archive Button */}
          <button
            onClick={handleDownloadArchive}
            disabled={!canDownloadArchive || loading.archive}
            className="flex items-center justify-center gap-2 px-4 py-3 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white rounded-lg transition-colors disabled:cursor-not-allowed"
            title={!canDownloadArchive ? 'PDFs must be generated to download archive' : 'Download ZIP archive of all payslips'}
          >
            {loading.archive ? (
              <FiLoader className="w-4 h-4 animate-spin" />
            ) : (
              <FiDownload className="w-4 h-4" />
            )}
            <span className="font-medium">
              {loading.archive ? 'Creating...' : 'Download ZIP'}
            </span>
          </button>
        </div>

        {/* Status Messages */}
        {!canGeneratePayslips && (
          <div className="mt-4 flex items-center gap-2 text-amber-600 bg-amber-50 px-3 py-2 rounded-lg">
            <FiAlertCircle className="w-4 h-4" />
            <span className="text-sm">
              Complete the payroll run to generate payslips
            </span>
          </div>
        )}

        {canGeneratePayslips && !canEmailPayslips && (
          <div className="mt-4 flex items-center gap-2 text-blue-600 bg-blue-50 px-3 py-2 rounded-lg">
            <FiAlertCircle className="w-4 h-4" />
            <span className="text-sm">
              Finalize the payroll run and generate PDFs to enable emailing
            </span>
          </div>
        )}
      </div>

      {/* Email Modal */}
      <EmailPayslipModal
        isOpen={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        onSubmit={handleEmailSubmit}
        payslip={{
          // Mock payslip data for batch email
          period_year: new Date().getFullYear(),
          period_month: new Date().getMonth() + 1,
          first_name: 'All',
          last_name: 'Employees',
          email: 'multiple-recipients'
        }}
        loading={loading.email}
      />
    </>
  );
};

export default PayslipBatchActions;
