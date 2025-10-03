/**
 * EmailPayslipModal Component
 * Modal for emailing payslips with customizable options
 */

import React, { useState, useEffect } from 'react';
import { FiMail, FiX, FiLoader } from 'react-icons/fi';

const EmailPayslipModal = ({ 
  isOpen, 
  onClose, 
  onSubmit, 
  payslip, 
  loading = false 
}) => {
  const [formData, setFormData] = useState({
    template: 'default',
    subject: '',
    cc: '',
    bcc: ''
  });

  // Generate default subject when modal opens or payslip changes
  useEffect(() => {
    if (isOpen && payslip) {
      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];
      
      const periodName = monthNames[payslip.period_month - 1] + ' ' + payslip.period_year;
      const defaultSubject = `Payslip for ${periodName}`;
      
      setFormData(prev => ({
        ...prev,
        subject: prev.subject || defaultSubject
      }));
    }
  }, [isOpen, payslip]);

  const handleSubmit = (e) => {
    e.preventDefault();
    
    const emailOptions = {
      template: formData.template,
      subject: formData.subject,
      cc: formData.cc ? formData.cc.split(',').map(email => email.trim()) : undefined,
      bcc: formData.bcc ? formData.bcc.split(',').map(email => email.trim()) : undefined
    };
    
    onSubmit(emailOptions);
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  if (!isOpen) return null;

  const employeeName = payslip ? `${payslip.first_name || ''} ${payslip.last_name || ''}`.trim() : '';

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center gap-3">
            <FiMail className="w-5 h-5 text-purple-600" />
            <h3 className="text-lg font-semibold text-gray-900">Email Payslip</h3>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
            disabled={loading}
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6">
          {/* Employee Info */}
          <div className="mb-4 p-3 bg-gray-50 rounded-lg">
            <div className="text-sm font-medium text-gray-700">Sending to:</div>
            <div className="text-gray-900">{employeeName}</div>
            <div className="text-sm text-gray-600">{payslip?.email}</div>
          </div>

          {/* Template Selection */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Template
            </label>
            <select
              value={formData.template}
              onChange={(e) => handleInputChange('template', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              disabled={loading}
            >
              <option value="default">Default Template</option>
              <option value="compact">Compact Template</option>
            </select>
          </div>

          {/* Subject */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Subject *
            </label>
            <input
              type="text"
              value={formData.subject}
              onChange={(e) => handleInputChange('subject', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              placeholder="Email subject line"
              required
              disabled={loading}
            />
          </div>

          {/* CC */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              CC (optional)
            </label>
            <input
              type="text"
              value={formData.cc}
              onChange={(e) => handleInputChange('cc', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              placeholder="email1@example.com, email2@example.com"
              disabled={loading}
            />
            <div className="text-xs text-gray-500 mt-1">
              Separate multiple emails with commas
            </div>
          </div>

          {/* BCC */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              BCC (optional)
            </label>
            <input
              type="text"
              value={formData.bcc}
              onChange={(e) => handleInputChange('bcc', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              placeholder="email1@example.com, email2@example.com"
              disabled={loading}
            />
            <div className="text-xs text-gray-500 mt-1">
              Separate multiple emails with commas
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              disabled={loading || !formData.subject}
            >
              {loading && <FiLoader className="w-4 h-4 animate-spin" />}
              {loading ? 'Sending...' : 'Send Email'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EmailPayslipModal;
