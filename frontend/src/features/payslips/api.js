/**
 * Payslip API Service
 * Comprehensive API functions for payslip operations
 */

const API_BASE = process.env.REACT_APP_API_URL || '/api';

// Build common headers for authenticated API requests
const buildAuthHeaders = () => {
  const headers = { 'Content-Type': 'application/json' };
  try {
    const token = localStorage.getItem('accessToken');
    const tenantId = localStorage.getItem('tenantId');
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (tenantId) headers['X-Tenant-Id'] = tenantId;
  } catch (_) {
    // localStorage may be unavailable in some contexts
  }
  return headers;
};

// Wrapper around fetch that attaches auth/tenant headers and better error messages
const apiFetch = async (url, init = {}) => {
  const headers = { ...buildAuthHeaders(), ...(init.headers || {}) };
  const opts = { credentials: 'include', ...init, headers };
  const resp = await fetch(url, opts);
  if (!resp.ok) {
    let message = `HTTP error! status: ${resp.status}`;
    try {
      // Try to decode error body as JSON to extract message
      const data = await resp.clone().json();
      if (data?.message) message = data.message;
      else if (data?.error) message = data.error;
    } catch (_) {
      try {
        const text = await resp.clone().text();
        if (text) message = text;
      } catch (_) {}
    }
    const error = new Error(message);
    // Attach status for callers that care
    error.status = resp.status;
    throw error;
  }
  return resp;
};

// Utility function to handle fetch errors for legacy callers (kept for API parity)
const handleFetchError = async (response) => {
  if (!response.ok) {
    let errorMessage = `HTTP error! status: ${response.status}`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.message || errorData.error || errorMessage;
    } catch (e) {
      // If can't parse JSON, keep default
    }
    throw new Error(errorMessage);
  }
  return response;
};

// Individual Payslip Operations

/**
 * Get payslip details
 */
export const getPayslipInfo = async (payslipId) => {
  const response = await apiFetch(`${API_BASE}/payslips/${payslipId}/info`, {
    method: 'GET',
  });
  return response.json();
};

// Backward-compatible alias expected by some components
export const getPayslip = async (payslipId) => getPayslipInfo(payslipId);

/**
 * View payslip PDF (returns blob for display)
 */
export const viewPayslipPdf = async (payslipId, options = {}) => {
  const { template = 'default', download = false } = options;
  const params = new URLSearchParams({ template, download: String(download) });
  const response = await apiFetch(`${API_BASE}/payslips/${payslipId}/pdf?${params.toString()}`, {
    method: 'GET',
  });
  return response.blob();
};

/**
 * Download payslip PDF with filename
 */
export const downloadPayslipPdf = async (payslipId, filename) => {
  const pdfBlob = await viewPayslipPdf(payslipId);
  downloadBlob(pdfBlob, filename);
};

/**
 * Email payslip to employee
 */
export const emailPayslip = async (payslipId, options = {}) => {
  const response = await apiFetch(`${API_BASE}/payslips/${payslipId}/email`, {
    method: 'POST',
    body: JSON.stringify(options)
  });
  return response.json();
};

/**
 * Email batch payslips
 */
export const emailBatchPayslips = async (payslipIds, options = {}) => {
  const response = await apiFetch(`${API_BASE}/payslips/batch/email`, {
    method: 'POST',
    body: JSON.stringify({ payslipIds, ...options })
  });
  return response.json();
};

/**
 * Download ZIP archive of payroll run payslips
 */
export const downloadPayrollArchive = async (payrollRunId, options = {}) => {
  const { template = 'default' } = options;
  const response = await apiFetch(`${API_BASE}/payroll-runs/${payrollRunId}/payslips/archive?template=${template}`, {
    method: 'GET',
  });
  return response.blob();
};

// Backward-compatible alias expected by some components
export const downloadRunArchive = async (runId, options = {}) =>
  downloadPayrollArchive(runId, options);

/**
 * List payslips with filtering and pagination
 */
export const listPayslips = async (options = {}) => {
  const {
    page = 1,
    limit = 50,
    sortBy = 'created_at',
    sortOrder = 'desc',
    employeeId,
    payrollRunId,
    year,
    month
  } = options;

  const params = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString(),
    sortBy,
    sortOrder
  });

  if (employeeId) params.append('employeeId', employeeId);
  if (payrollRunId) params.append('payrollRunId', payrollRunId);
  if (year) params.append('year', year.toString());
  if (month) params.append('month', month.toString());

const response = await apiFetch(`${API_BASE}/payslips?${params.toString()}`, {
    method: 'GET'
  });
  return response.json();
};

/**
 * Clean up old payslip files
 */
export const cleanupPayslipFiles = async (options = {}) => {
  const { olderThanDays = 30, dryRun = false } = options;
  const response = await apiFetch(`${API_BASE}/payslips/cleanup`, {
    method: 'POST',
    body: JSON.stringify({ olderThanDays, dryRun })
  });
  return response.json();
};

// Payroll run batch operations expected by some components
export const generateRunPayslips = async (runId, options = {}) => {
  const { template = 'default', regenerate = false, dryRun = false } = options;
  const response = await apiFetch(`${API_BASE}/payroll-runs/${runId}/payslips/generate`, {
    method: 'POST',
    body: JSON.stringify({ template, regenerate, dryRun })
  });
  return response.json();
};

export const emailRunPayslips = async (runId, options = {}) => {
  // Supports: template, subject, message, cc, bcc, dryRun, filterEmails
  const response = await apiFetch(`${API_BASE}/payroll-runs/${runId}/payslips/email`, {
    method: 'POST',
    body: JSON.stringify(options)
  });
  return response.json();
};

export const getPayslipGenerationStatus = async (runId) => {
  const response = await apiFetch(`${API_BASE}/payroll-runs/${runId}/payslips/status`, {
    method: 'GET',
  });
  return response.json();
};

// Utility Functions

/**
 * Create a downloadable PDF blob URL
 */
export const createPdfBlobUrl = (pdfBlob) => {
  // If this is already a PDF blob, use it directly; otherwise wrap in a PDF blob
  const blob = (pdfBlob instanceof Blob && pdfBlob.type === 'application/pdf')
    ? pdfBlob
    : new Blob([pdfBlob], { type: 'application/pdf' });
  return URL.createObjectURL(blob);
};

/**
 * Download file from blob
 */
export const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * Print PDF from blob
 */
export const printPdfBlob = (pdfBlob) => {
  const url = createPdfBlobUrl(pdfBlob);
  const printWindow = window.open(url, '_blank');
  
  if (printWindow) {
    printWindow.onload = () => {
      printWindow.print();
    };
  }
  
  // Cleanup URL after some time
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 30000);
};

/**
 * Open PDF in new tab
 */
export const openPdfInNewTab = (pdfBlob) => {
  const url = createPdfBlobUrl(pdfBlob);
  const newTab = window.open(url, '_blank');
  
  if (!newTab) {
    // If popup blocked, trigger download instead
    downloadBlob(pdfBlob, 'payslip.pdf');
  }
  
  // Cleanup URL after some time
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 30000);
};

/**
 * Format payslip filename
 */
export const formatPayslipFilename = (payslip) => {
  const { first_name, last_name, period_year, period_month } = payslip;
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                     'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthName = monthNames[period_month - 1];
  
  return `${first_name}_${last_name}_${monthName}${period_year}.pdf`;
};
