import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from 'react-query';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import Skeleton from '../../components/Skeleton';
import Pagination from '../../components/Pagination';
import { getPayrollRun, listRunPayslips, finalizePayrollRun, submitPayrollRun, approvePayrollRun, rejectPayrollRun, downloadRunExport } from './api';
import { notify } from '../../lib/ui/toast';
import { useAuth } from '../../lib/auth/AuthContext';
import PayslipBatchActions from '../payslips/PayslipBatchActions';
import PayslipActions from '../payslips/PayslipActions';
import { listExportProfiles } from '../exportProfiles/api';

function PayslipStatus({ runId }) {
  const [status, setStatus] = React.useState({ total: 0, generated: 0, pending: 0 });
  React.useEffect(() => {
    let mounted = true;
    const API_BASE = process.env.REACT_APP_API_URL || '/api';
    const tick = async () => {
      try {
        const resp = await fetch(`${API_BASE}/payroll/runs/${runId}/payslips/status`, { credentials: 'include', headers: { 'Authorization': `Bearer ${localStorage.getItem('accessToken') || ''}`, 'X-Tenant-Id': localStorage.getItem('tenantId') || '' } });
        if (!resp.ok) throw new Error('status');
        const json = await resp.json();
        const data = json?.data || json;
        if (mounted) setStatus({ total: data.total || 0, generated: data.generated || 0, pending: data.pending || 0 });
      } catch (_) { /* ignore */ }
    };
    tick();
    const t = setInterval(tick, 3000);
    return () => { mounted = false; clearInterval(t); };
  }, [runId]);
  const done = status.pending === 0 && status.total > 0;
  return (
    <div style={{ marginBottom: 8, fontSize: 13, opacity: 0.9 }}>
      Payslips: {status.generated}/{status.total} {done ? '✓' : '(generating…)'}
    </div>
  );
}


function FormatExportControls({ runId }) {
  const [selectedCategory, setSelectedCategory] = React.useState('Pay Employees');
  const [selectedTemplate, setSelectedTemplate] = React.useState('');
  const [reference, setReference] = React.useState('');
  const [exportProfiles, setExportProfiles] = React.useState([]);
  const [selectedProfile, setSelectedProfile] = React.useState('');

  // Load export profiles
  React.useEffect(() => {
    const loadProfiles = async () => {
      try {
        const data = await listExportProfiles();
        const results = Array.isArray(data?.results) ? data.results : (Array.isArray(data) ? data : []);
        setExportProfiles(results);
      } catch (error) {
        console.error('Failed to load export profiles:', error);
      }
    };
    loadProfiles();
  }, []);

  // Simplified export templates with user-friendly names
  const exportTemplates = {
    'Pay Employees': [
      { id: 'stanbic', name: 'Stanbic Bank', description: 'Ready for Stanbic online banking upload' },
      { id: 'zanaco', name: 'Zanaco Bank', description: 'Ready for Zanaco banking system' },
      { id: 'standard', name: 'Standard Chartered', description: 'Ready for Standard Chartered upload' },
      { id: 'generic-csv', name: 'Generic CSV', description: 'For other banks or manual processing' },
    ],
    'Government Filings': [
      { id: 'zra-paye', name: 'ZRA PAYE Returns', description: 'Submit to Zambia Revenue Authority' },
      { id: 'napsa', name: 'NAPSA Contributions', description: 'Submit to pension authority' },
      { id: 'nhima', name: 'NHIMA Contributions', description: 'Submit to health insurance' },
    ],
    'Accounting Systems': [
      { id: 'sage', name: 'Sage Accounting', description: 'Import to Sage software' },
      { id: 'quickbooks', name: 'QuickBooks', description: 'Import to QuickBooks' },
      { id: 'excel-summary', name: 'Excel Summary', description: 'Detailed Excel report' },
    ],
  };

  // Get profiles for current category
  const categoryMap = {
    'Pay Employees': 'bank',
    'Government Filings': 'statutory', 
    'Accounting Systems': 'gl',
  };
  const currentCategory = categoryMap[selectedCategory];
  const profilesForCategory = exportProfiles.filter(p => p.category === currentCategory);


  const doDownload = async () => {
    if (!selectedTemplate) {
      notify.warning('Please select an export template');
      return;
    }
    
    try {
      // Map template to format/delimiter based on predefined settings
      const templateMap = {
        'stanbic': { format: 'stanbic', delimiter: 'tab' },
        'zanaco': { format: 'zanaco', delimiter: 'csv' },
        'standard': { format: 'standard', delimiter: 'csv' },
        'generic-csv': { format: 'generic', delimiter: 'csv' },
        'zra-paye': { format: 'zra', delimiter: 'csv' },
        'napsa': { format: 'napsa', delimiter: 'csv' },
        'nhima': { format: 'nhima', delimiter: 'csv' },
        'sage': { format: 'sage', delimiter: 'csv' },
        'quickbooks': { format: 'quickbooks', delimiter: 'csv' },
        'excel-summary': { format: 'excel', delimiter: 'csv' },
      };
      
      let config = templateMap[selectedTemplate];
      
      // If a profile is selected, use its configuration
      if (selectedProfile) {
        const profile = exportProfiles.find(p => p.id === parseInt(selectedProfile));
        if (profile) {
          config = {
            format: profile.format_key,
            delimiter: profile.delimiter
          };
        }
      }
      
      if (!config) throw new Error('Invalid template or profile');
      
      const kind = currentCategory;
      const params = { 
        format: config.format, 
        delimiter: config.delimiter,
        ref: reference || undefined
      };
      
      // Add profile ID if selected
      if (selectedProfile) {
        params.profileId = selectedProfile;
      }
      
      if (kind === 'bank') {
        params.validateAccounts = 'true'; // Always validate for bank exports
      }
      
      const blob = await downloadRunExport(runId, kind, params);
      const ext = config.delimiter === 'tab' ? 'tsv' : 'csv';
      const template = exportTemplates[selectedCategory].find(t => t.id === selectedTemplate);
      const filename = `${template.name.replace(/\s+/g, '_')}_${runId}.${ext}`;
      
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      notify.success(`Downloaded ${template.name} export`);
    } catch (e) {
      notify.error('Export failed: ' + (e?.response?.data?.message || e.message));
    }
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 16 }}>
        {/* Left: Categories */}
        <div>
          <h4 style={{ margin: '0 0 12px 0' }}>Export For:</h4>
          <div style={{ display: 'grid', gap: 8 }}>
            {Object.keys(exportTemplates).map(category => (
              <button
                key={category}
                type="button"
                className={selectedCategory === category ? 'button button-primary' : 'button button-secondary'}
                onClick={() => {
                  setSelectedCategory(category);
                  setSelectedTemplate(''); // Reset template when category changes
                  setSelectedProfile(''); // Reset profile when category changes
                }}
                style={{ textAlign: 'left', padding: '8px 12px' }}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
        
        {/* Right: Templates and Download */}
        <div>
          <div style={{ marginBottom: 16 }}>
            <h4 style={{ margin: '0 0 12px 0' }}>Export Profile (Optional):</h4>
            {profilesForCategory.length > 0 ? (
              <div style={{ marginBottom: 16 }}>
                <select 
                  value={selectedProfile} 
                  onChange={(e) => {
                    setSelectedProfile(e.target.value);
                    if (e.target.value) {
                      setSelectedTemplate(''); // Clear template selection when profile is selected
                    }
                  }}
                  style={{ width: '100%', padding: '8px 12px' }}
                >
                  <option value="">Use template below...</option>
                  {profilesForCategory.map(profile => (
                    <option key={profile.id} value={profile.id}>
                      {profile.format_key} ({profile.delimiter.toUpperCase()}) - {profile.columns?.length || 0} columns
                    </option>
                  ))}
                </select>
                {selectedProfile && (
                  <div style={{ fontSize: 13, opacity: 0.7, marginTop: 4 }}>
                    💡 Using saved export profile configuration
                  </div>
                )}
              </div>
            ) : (
              <div style={{ fontSize: 13, opacity: 0.7, marginBottom: 16, padding: '8px 12px', background: 'rgba(43,55,89,0.1)', borderRadius: 6 }}>
                No saved profiles for {selectedCategory.toLowerCase()}. <Link to="/payroll/export-profiles">Create profiles</Link> for quick access.
              </div>
            )}
          </div>
          
          <h4 style={{ margin: '0 0 12px 0' }}>Or Choose Template:</h4>
          <div style={{ display: 'grid', gap: 8, marginBottom: 16, opacity: selectedProfile ? 0.5 : 1 }}>
            {exportTemplates[selectedCategory].map(template => (
              <label 
                key={template.id}
                style={{ 
                  display: 'flex', 
                  alignItems: 'flex-start', 
                  gap: 8, 
                  padding: '12px',
                  border: selectedTemplate === template.id ? '2px solid var(--color-primary)' : '1px solid #2b3759',
                  borderRadius: 8,
                  cursor: 'pointer',
                  backgroundColor: selectedTemplate === template.id ? 'rgba(52, 152, 219, 0.1)' : 'transparent'
                }}
              >
                <input 
                  type="radio" 
                  name="template" 
                  value={template.id} 
                  checked={selectedTemplate === template.id}
                  onChange={(e) => {
                    setSelectedTemplate(e.target.value);
                    if (e.target.value) {
                      setSelectedProfile(''); // Clear profile selection when template is selected
                    }
                  }}
                  disabled={!!selectedProfile}
                />
                <div>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>{template.name}</div>
                  <div style={{ fontSize: '13px', opacity: 0.8 }}>{template.description}</div>
                </div>
              </label>
            ))}
          </div>
          
          <div style={{ display: 'grid', gap: 8 }}>
            <label>
              Reference (optional)
              <input 
                value={reference} 
                onChange={(e) => setReference(e.target.value)} 
                placeholder="e.g. August 2024 Salaries" 
                style={{ width: '100%' }}
              />
            </label>
            
            <button 
              type="button" 
              className="button button-primary" 
              onClick={doDownload}
              disabled={!selectedTemplate && !selectedProfile}
              style={{ padding: '12px 24px', fontSize: '14px', fontWeight: 600 }}
            >
              {selectedProfile ? 
                `Download ${exportProfiles.find(p => p.id === parseInt(selectedProfile))?.format_key || 'Profile Export'}` :
                selectedTemplate ? 
                  `Download ${exportTemplates[selectedCategory].find(t => t.id === selectedTemplate)?.name}` : 
                  'Select Profile or Template Above'
              }
            </button>
          </div>
        </div>
      </div>
      
      <div style={{ fontSize: '13px', opacity: 0.7, borderTop: '1px solid #2b3759', paddingTop: 12 }}>
        💡 <strong>Need a different format?</strong> Contact your system administrator to add new export templates.
        <Link to="/payroll/export-templates" style={{ marginLeft: 8 }}>View all templates</Link>
      </div>
    </div>
  );
}

export default function RunDetail() {
  const { id } = useParams();
  const { hasRole } = useAuth();
  const [page, setPage] = React.useState(1);
  const [showDetails, setShowDetails] = React.useState(false);
  const [expandedRowById, setExpandedRowById] = React.useState({});

  const runQ = useQuery(['payroll-run', id], () => getPayrollRun(id), { enabled: !!id });
  const slipsQ = useQuery(['payroll-run-slips', id, page], () => listRunPayslips(id, { page, pageSize: 20 }), { enabled: !!id });

  const run = runQ.data || null;
  const slips = slipsQ.data?.results || [];
  const meta = slipsQ.data || { page: 1, totalPages: 1 };

  const finalize = async () => {
    try {
      await finalizePayrollRun(id);
      notify.success('Run finalized');
      runQ.refetch();
    } catch (e) {
      notify.error(e?.response?.data?.message || e.message || 'Failed to finalize run');
    }
  };

  const submit = async () => {
    try {
      await submitPayrollRun(id);
      notify.success('Run submitted for approval');
      runQ.refetch();
    } catch (e) {
      notify.error(e?.response?.data?.message || e.message || 'Failed to submit');
    }
  };

  const approve = async () => {
    try {
      await approvePayrollRun(id);
      notify.success('Run approved');
      runQ.refetch();
    } catch (e) {
      notify.error(e?.response?.data?.message || e.message || 'Failed to approve');
    }
  };

  const reject = async () => {
    try {
      const reason = window.prompt('Rejection reason (optional)') || '';
      await rejectPayrollRun(id, reason);
      notify.success('Run rejected');
      runQ.refetch();
    } catch (e) {
      notify.error(e?.response?.data?.message || e.message || 'Failed to reject');
    }
  };


  // Fetch all payslips for export
  const fetchAllPayslips = async () => {
    const pageSize = 200;
    let pageIdx = 1;
    const all = [];
    // Defensive: cap at 10k rows to avoid runaway
    const MAX_ROWS = 10000;
    while (true) {
      // eslint-disable-next-line no-await-in-loop
      const resp = await listRunPayslips(id, { page: pageIdx, pageSize });
      const rows = resp?.results || [];
      all.push(...rows);
      const totalPages = resp?.totalPages || 1;
      if (pageIdx >= totalPages) break;
      if (all.length >= MAX_ROWS) {
        notify.warn('Export truncated at 10,000 rows for safety.');
        break;
      }
      pageIdx += 1;
    }
    return all;
  };

  const exportCSV = async () => {
    try {
      const rows = await fetchAllPayslips();
      const period = run ? `${run.period_year}-${String(run.period_month).padStart(2, '0')}` : 'period';
      const filename = `payroll_run_${period}_${id}.csv`;
      const headers = [
        'employee_id','first_name','last_name','gross','paye','napsa_employee','nhima_employee','net','napsa_employer','nhima_employer','employer_costs'
      ];
      const lines = [headers.join(',')];
      rows.forEach((s) => {
        const emp = s.details?.employee || {};
        const paye = s.deductions?.paye || 0;
        const napsaEmp = s.deductions?.napsa_employee || 0;
        const nhimaEmp = s.deductions?.nhima_employee || 0;
        const napsaEr = s.details?.employerContributions?.napsa || 0;
        const nhimaEr = s.details?.employerContributions?.nhima || 0;
        const employerTotal = s.details?.employerContributions?.total || (napsaEr + nhimaEr);
        const vals = [
          (emp.id || ''),
          (emp.first_name || ''),
          (emp.last_name || ''),
          Number(s.gross || 0),
          Number(paye || 0),
          Number(napsaEmp || 0),
          Number(nhimaEmp || 0),
          Number(s.net || 0),
          Number(napsaEr || 0),
          Number(nhimaEr || 0),
          Number(employerTotal || 0),
        ];
        // Escape commas by quoting and replacing quotes
        const escaped = vals.map((v) => {
          const str = String(v).replace(/"/g, '""');
          return /[",\n]/.test(str) ? `"${str}"` : str;
        });
        lines.push(escaped.join(','));
      });
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      saveAs(blob, filename);
      notify.success('CSV exported');
    } catch (e) {
      notify.error('CSV export failed');
    }
  };

  const exportExcel = async () => {
    try {
      const rows = await fetchAllPayslips();
      const period = run ? `${run.period_year}-${String(run.period_month).padStart(2, '0')}` : 'period';
      const filename = `payroll_run_${period}_${id}.xlsx`;

      // Summary sheet
      const summary = [
        ['Run ID', run?.id || ''],
        ['Period', period],
        ['Status', run?.status || ''],
        ['Employees', run?.employee_count || 0],
        ['Gross', Number(run?.total_gross || 0)],
        ['PAYE', Number(run?.total_paye || 0)],
        ['NAPSA (Emp)', Number(run?.total_napsa_employee || 0)],
        ['NHIMA (Emp)', Number(run?.total_nhima_employee || 0)],
        ['NAPSA (Er)', Number(run?.total_napsa_employer || 0)],
        ['NHIMA (Er)', Number(run?.total_nhima_employer || 0)],
        ['Employer Costs', Number(run?.total_employer_costs || 0)],
        ['Deductions', Number(run?.total_deductions || 0)],
        ['Net', Number(run?.total_net || 0)],
      ];
      const wb = XLSX.utils.book_new();
      const wsSummary = XLSX.utils.aoa_to_sheet(summary);
      XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

      // Payslips sheet
      const header = ['employee_id','first_name','last_name','gross','paye','napsa_employee','nhima_employee','net','napsa_employer','nhima_employer','employer_costs'];
      const data = rows.map((s) => {
        const emp = s.details?.employee || {};
        const paye = s.deductions?.paye || 0;
        const napsaEmp = s.deductions?.napsa_employee || 0;
        const nhimaEmp = s.deductions?.nhima_employee || 0;
        const napsaEr = s.details?.employerContributions?.napsa || 0;
        const nhimaEr = s.details?.employerContributions?.nhima || 0;
        const employerTotal = s.details?.employerContributions?.total || (napsaEr + nhimaEr);
        return [
          emp.id || '', emp.first_name || '', emp.last_name || '',
          Number(s.gross || 0), Number(paye || 0), Number(napsaEmp || 0), Number(nhimaEmp || 0), Number(s.net || 0),
          Number(napsaEr || 0), Number(nhimaEr || 0), Number(employerTotal || 0),
        ];
      });
      const wsData = XLSX.utils.aoa_to_sheet([header, ...data]);
      XLSX.utils.book_append_sheet(wb, wsData, 'Payslips');

      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      saveAs(blob, filename);
      notify.success('Excel exported');
    } catch (e) {
      notify.error('Excel export failed');
    }
  };

  return (
    <div className="card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ margin: '0 0 4px 0' }}>Payroll Run {run?.run_number || 'Loading...'}</h2>
          <div style={{ fontSize: '14px', color: 'var(--color-muted)' }}>
            {run ? `${run.period_year}-${String(run.period_month).padStart(2, '0')}` : ''}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginRight: 8 }}>
            <span style={{ fontSize: 13, color: 'var(--color-muted)' }}>{showDetails ? 'Hide details' : 'Show details'}</span>
            <button
              type="button"
              onClick={() => setShowDetails(v => !v)}
              aria-pressed={showDetails}
              aria-label="Toggle run details visibility"
              style={{
                position: 'relative',
                width: 44,
                height: 24,
                borderRadius: 999,
                background: showDetails ? '#3498db' : '#cbd5e1',
                border: 'none',
                cursor: 'pointer',
                padding: 0
              }}
            >
              <span style={{
                position: 'absolute',
                top: 2,
                left: showDetails ? 22 : 2,
                width: 20,
                height: 20,
                borderRadius: 999,
                background: '#fff',
                transition: 'left 120ms ease'
              }} />
            </button>
          </div>
          <button type="button" className="button" onClick={exportCSV}>Export CSV (Client)</button>
          <button type="button" className="button" onClick={exportExcel}>Export Excel (Client)</button>
          {hasRole(['admin','hr_manager','payroll_officer']) ? (
            <a className="button" href={`${process.env.REACT_APP_API_URL || '/api'}/payroll/runs/${id}/payslips.zip`}>Download all PDFs (ZIP)</a>
          ) : null}
        </div>

        <div style={{ marginTop: 8, padding: 12, border: '1px solid #2b3759', borderRadius: 8 }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Export for Banking, Government & Accounting</div>
          {/** RBAC gating for exports UI */}
          {/** Admin, HR Manager, or Payroll */}
          {/** This mirrors backend route protections */}
          {/** Show message if not authorized */}
          {/** Otherwise render controls */}
          {/** hasRole(['admin','hr_manager','payroll_officer']) */}
          {/** Keep client-side buttons above visible to all for convenience */}
          {/** but server exports require role */}
          <div>
            {/* Conditional rendering based on role */}
            {/** eslint-disable-next-line no-nested-ternary */}
            {true ? (
              // This block is replaced below; keeping placeholder to preserve structure
              null
            ) : null}
          </div>
          {hasRole(['admin','hr_manager','payroll_officer']) ? (
            <FormatExportControls runId={id} />
          ) : (
            <div style={{ opacity: 0.8 }}>Contact your HR Manager or Payroll Officer to export data for banking and government filings.</div>
          )}
        </div>
      </div>
      {runQ.isLoading ? (
        <Skeleton height={20} width={220} />
      ) : !run ? (
        <div style={{ color: 'var(--color-error)' }}>Run not found</div>
      ) : (
        <div>
          {showDetails ? (
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', marginTop: 8 }}>
              <div><strong>Run Number:</strong> {run.run_number || 'Not assigned'}</div>
              <div><strong>Status:</strong> {run.status}</div>
              <div><strong>Workflow:</strong> {run.workflow_status || '-'}</div>
              <div><strong>Employees:</strong> {run.employee_count}</div>
              <div><strong>Gross:</strong> {Number(run.total_gross || 0).toLocaleString()}</div>
              <div><strong>PAYE:</strong> {Number(run.total_paye || 0).toLocaleString()}</div>
              <div><strong>NAPSA (Emp):</strong> {Number(run.total_napsa_employee || 0).toLocaleString()}</div>
              <div><strong>NHIMA (Emp):</strong> {Number(run.total_nhima_employee || 0).toLocaleString()}</div>
              <div><strong>Emp NAPSA:</strong> {Number(run.total_napsa_employer || 0).toLocaleString()}</div>
              <div><strong>Emp NHIMA:</strong> {Number(run.total_nhima_employer || 0).toLocaleString()}</div>
              <div><strong>Employer Costs:</strong> {Number(run.total_employer_costs || 0).toLocaleString()}</div>
              <div><strong>Deductions:</strong> {Number(run.total_deductions || 0).toLocaleString()}</div>
              <div><strong>Net:</strong> {Number(run.total_net || 0).toLocaleString()}</div>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', marginTop: 8 }}>
              <div><strong>Employees:</strong> {run.employee_count}</div>
              <div><strong>Net:</strong> {Number(run.total_net || 0).toLocaleString()}</div>
            </div>
          )}
          <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {run.workflow_status !== 'approved' && (hasRole(['admin','hr_manager','payroll_officer']) ? (
              <button className="button" type="button" onClick={submit}>Submit for Approval</button>
            ) : null)}
            {run.workflow_status === 'pending_approval' && hasRole(['admin','hr_manager']) && (
              <>
                <button className="button" type="button" onClick={approve}>Approve</button>
                <button className="button" type="button" onClick={reject}>Reject</button>
              </>
            )}
            {run.status === 'completed' && hasRole(['admin','hr_manager']) && (
              <button className="button" type="button" onClick={finalize}>Finalize</button>
            )}
          </div>
        </div>
      )}

      {/* Payslip Batch Operations */}
      {run && hasRole(['admin','hr_manager','payroll_officer']) && (
        <div style={{ marginTop: 16 }}>
          <PayslipBatchActions 
            runId={id}
            runStatus={run.status}
            payslipCount={run.employee_count}
            onStatusUpdate={(status) => {
              console.log('Payslip status updated:', status);
            }}
          />
        </div>
      )}

      <h3 style={{ marginTop: 16 }}>Payslips</h3>
      {slipsQ.isLoading ? (
        <div>
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} height={40} width={'100%'} style={{ marginTop: 8 }} />
          ))}
        </div>
      ) : (
        <div>
          <PayslipStatus runId={id} />
          <div style={{ marginBottom: 8 }}>
            <button type="button" className="button" onClick={() => {
              if (!slips || !slips[0]) return notify.warn('No payslips yet.');
              const a = document.createElement('a');
              a.href = `${process.env.REACT_APP_API_URL || '/api'}/payroll/payslips/${slips[0].id}.pdf`;
              a.target = '_blank';
              document.body.appendChild(a); a.click(); document.body.removeChild(a);
            }}>Open first payslip PDF</button>
          </div>
          <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
                {showDetails && <th style={{ padding: '8px 4px', width: 36 }} />}
                <th style={{ padding: '8px 4px' }}>Employee</th>
                {showDetails && <th style={{ padding: '8px 4px' }}>Gross</th>}
                {showDetails && <th style={{ padding: '8px 4px' }}>PAYE</th>}
                {showDetails && <th style={{ padding: '8px 4px' }}>NAPSA (Emp)</th>}
                {showDetails && <th style={{ padding: '8px 4px' }}>NHIMA (Emp)</th>}
                <th style={{ padding: '8px 4px' }}>Net</th>
                {showDetails && <th style={{ padding: '8px 4px' }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {slips.map((s) => {
                const emp = s.details?.employee || {};
                const paye = s.deductions?.paye || 0;
                const napsa = s.deductions?.napsa_employee || 0;
                const nhima = s.deductions?.nhima_employee || 0;
                const isExpanded = !!expandedRowById[s.id];
                const toggleExpanded = () => setExpandedRowById((prev) => ({ ...prev, [s.id]: !prev[s.id] }));
                return (
                  <React.Fragment key={s.id}>
                    <tr>
                      {showDetails && (
                        <td style={{ padding: '8px 4px' }}>
                          <button
                            type="button"
                            onClick={toggleExpanded}
                            aria-pressed={isExpanded}
                            aria-label={isExpanded ? 'Hide payslip details' : 'Show payslip details'}
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 6,
                              border: '1px solid #2b3759',
                              background: 'transparent',
                              cursor: 'pointer',
                              lineHeight: '24px',
                              textAlign: 'center'
                            }}
                          >
                            {isExpanded ? '−' : '+'}
                          </button>
                        </td>
                      )}
                      <td style={{ padding: '8px 4px' }}>{emp?.id ? `${emp.first_name || ''} ${emp.last_name || ''}` : '-'}</td>
                      {showDetails && <td style={{ padding: '8px 4px' }}>{Number(s.gross || 0).toLocaleString()}</td>}
                      {showDetails && <td style={{ padding: '8px 4px' }}>{Number(paye).toLocaleString()}</td>}
                      {showDetails && <td style={{ padding: '8px 4px' }}>{Number(napsa).toLocaleString()}</td>}
                      {showDetails && <td style={{ padding: '8px 4px' }}>{Number(nhima).toLocaleString()}</td>}
                      <td style={{ padding: '8px 4px' }}>{Number(s.net || 0).toLocaleString()}</td>
                      {showDetails && (
                        <td style={{ padding: '8px 4px' }}>
                          <PayslipActions
                            payslip={{
                              id: s.id,
                              employee_id: s.employee_id,
                              period_year: run.period_year,
                              period_month: run.period_month,
                              gross: s.gross,
                              net: s.net,
                              deductions: s.deductions,
                              earnings: s.earnings,
                              first_name: emp.first_name || '',
                              last_name: emp.last_name || '',
                              email: emp.email || null,
                              employee_number: emp.employee_number || emp.id
                            }}
                            size="normal"
                            showLabels={true}
                            onAction={(action, status, error) => {
                              console.log(`Payslip action: ${action} - ${status}`, error);
                            }}
                          />
                        </td>
                      )}
                    </tr>
                    {showDetails && isExpanded && (
                      <tr>
                        <td colSpan={1 + 1 + 4 + 1 + 1} style={{ padding: '8px 4px', background: 'rgba(43,55,89,0.05)' }}>
                          <div style={{ display: 'grid', gap: 12 }}>
                            <div style={{ fontWeight: 600, opacity: 0.85 }}>Payslip Details</div>
                            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
                              <div><strong>Basic:</strong> {Number(s.earnings?.basic || 0).toLocaleString()}</div>
                              <div><strong>Allowances (Taxable):</strong> {Number(s.earnings?.allowances_breakdown?.taxable || 0).toLocaleString()}</div>
                              <div><strong>Allowances (Non-tax):</strong> {Number(s.earnings?.allowances_breakdown?.non_taxable || 0).toLocaleString()}</div>
                              <div><strong>Other Deductions:</strong> {Number(s.deductions?.other || 0).toLocaleString()}</div>
                              <div><strong>Employer NAPSA:</strong> {Number(s.details?.employerContributions?.napsa || 0).toLocaleString()}</div>
                              <div><strong>Employer NHIMA:</strong> {Number(s.details?.employerContributions?.nhima || 0).toLocaleString()}</div>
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
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
            <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={(p) => setPage(p)} />
          </div>
        </div>
      )}
    </div>
  );
}

