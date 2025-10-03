import React from 'react';
import { useAuth } from '../../lib/auth/AuthContext';
import { notify } from '../../lib/ui/toast';

// Built-in templates that come with the system
const BUILT_IN_TEMPLATES = [
  {
    category: 'Pay Employees',
    templates: [
      { 
        id: 'stanbic', 
        name: 'Stanbic Bank', 
        description: 'Tab-delimited format for Stanbic online banking upload',
        status: 'Built-in',
        format: 'stanbic',
        delimiter: 'tab'
      },
      { 
        id: 'zanaco', 
        name: 'Zanaco Bank', 
        description: 'CSV format for Zanaco banking system',
        status: 'Built-in',
        format: 'zanaco',
        delimiter: 'csv'
      },
      { 
        id: 'standard', 
        name: 'Standard Chartered', 
        description: 'CSV format for Standard Chartered upload',
        status: 'Built-in',
        format: 'standard',
        delimiter: 'csv'
      },
      { 
        id: 'generic-csv', 
        name: 'Generic CSV', 
        description: 'Basic CSV for other banks or manual processing',
        status: 'Built-in',
        format: 'generic',
        delimiter: 'csv'
      },
    ]
  },
  {
    category: 'Government Filings',
    templates: [
      { 
        id: 'zra-paye', 
        name: 'ZRA PAYE Returns', 
        description: 'Format for submitting PAYE to Zambia Revenue Authority',
        status: 'Built-in',
        format: 'zra',
        delimiter: 'csv'
      },
      { 
        id: 'napsa', 
        name: 'NAPSA Contributions', 
        description: 'Format for pension authority submissions',
        status: 'Built-in',
        format: 'napsa',
        delimiter: 'csv'
      },
      { 
        id: 'nhima', 
        name: 'NHIMA Contributions', 
        description: 'Format for health insurance submissions',
        status: 'Built-in',
        format: 'nhima',
        delimiter: 'csv'
      },
    ]
  },
  {
    category: 'Accounting Systems',
    templates: [
      { 
        id: 'sage', 
        name: 'Sage Accounting', 
        description: 'CSV import format for Sage accounting software',
        status: 'Built-in',
        format: 'sage',
        delimiter: 'csv'
      },
      { 
        id: 'quickbooks', 
        name: 'QuickBooks', 
        description: 'CSV format for QuickBooks import',
        status: 'Built-in',
        format: 'quickbooks',
        delimiter: 'csv'
      },
      { 
        id: 'excel-summary', 
        name: 'Excel Summary', 
        description: 'Detailed Excel report with all payroll data',
        status: 'Built-in',
        format: 'excel',
        delimiter: 'csv'
      },
    ]
  }
];

function TemplateCard({ template, onTest }) {
  const statusColors = {
    'Built-in': '#28a745',
    'Custom': '#17a2b8',
    'Disabled': '#6c757d'
  };

  return (
    <div style={{
      border: '1px solid #2b3759',
      borderRadius: 8,
      padding: 16,
      marginBottom: 12,
      backgroundColor: 'var(--color-card-bg, #1a2332)'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
        <div>
          <h4 style={{ margin: '0 0 4px 0', color: 'var(--color-text)' }}>{template.name}</h4>
          <div style={{ 
            fontSize: 12, 
            color: statusColors[template.status], 
            fontWeight: 600,
            marginBottom: 8
          }}>
            {template.status}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button 
            type="button" 
            className="button button-small"
            onClick={() => onTest(template)}
            style={{ fontSize: 12 }}
          >
            Test Export
          </button>
        </div>
      </div>
      
      <p style={{ 
        margin: '0 0 12px 0', 
        fontSize: 14, 
        opacity: 0.85,
        color: 'var(--color-text)'
      }}>
        {template.description}
      </p>
      
      <div style={{ fontSize: 12, opacity: 0.7, display: 'flex', gap: 16 }}>
        <span>Format: <code>{template.format}</code></span>
        <span>File type: <code>{template.delimiter === 'tab' ? 'TSV' : 'CSV'}</code></span>
      </div>
    </div>
  );
}

function TestExportPanel({ onClose }) {
  const [runId, setRunId] = React.useState('');
  const [selectedTemplate, setSelectedTemplate] = React.useState(null);
  const [testing, setTesting] = React.useState(false);

  const testExport = async () => {
    if (!runId || !selectedTemplate) {
      notify.warning('Please enter a Run ID and select a template');
      return;
    }

    setTesting(true);
    try {
      // This would make a test API call
      const API_BASE = process.env.REACT_APP_API_URL || '/api';
      const categoryMap = {
        'Pay Employees': 'bank',
        'Government Filings': 'statutory', 
        'Accounting Systems': 'gl',
      };
      
      const category = Object.keys(categoryMap).find(cat => 
        BUILT_IN_TEMPLATES.find(group => group.category === cat)?.templates.some(t => t.id === selectedTemplate.id)
      );
      const kind = categoryMap[category];
      
      const params = new URLSearchParams({
        format: selectedTemplate.format,
        delimiter: selectedTemplate.delimiter,
        ref: 'Test Export'
      });

      if (kind === 'bank') {
        params.set('validateAccounts', 'false'); // Skip validation for testing
      }

      const response = await fetch(
        `${API_BASE}/payroll/runs/${runId}/export/${kind}.csv?${params}`,
        {
          credentials: 'include',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('accessToken') || ''}`,
            'X-Tenant-Id': localStorage.getItem('tenantId') || ''
          }
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      // Download the test file
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `test_${selectedTemplate.id}_${runId}.${selectedTemplate.delimiter === 'tab' ? 'tsv' : 'csv'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      notify.success(`Test export completed: ${selectedTemplate.name}`);
    } catch (error) {
      notify.error(`Test export failed: ${error.message}`);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.7)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div style={{
        backgroundColor: 'var(--color-card-bg, #1a2332)',
        padding: 24,
        borderRadius: 12,
        width: '90%',
        maxWidth: 500,
        border: '1px solid #2b3759'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h3 style={{ margin: 0 }}>Test Export Template</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer' }}>×</button>
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          <label>
            Payroll Run Number (to test with)
            <input
              type="text"
              value={runId}
              onChange={(e) => setRunId(e.target.value)}
              placeholder="Enter a run number like PR-2024-001 or UUID"
              style={{ width: '100%', marginTop: 4 }}
            />
            <small style={{ fontSize: '12px', opacity: 0.7, marginTop: '4px' }}>
              You can use either the run number (e.g., PR-2024-001) or the UUID
            </small>
          </label>

          <label>
            Template to test
            <select
              value={selectedTemplate?.id || ''}
              onChange={(e) => {
                const templateId = e.target.value;
                const template = BUILT_IN_TEMPLATES
                  .flatMap(group => group.templates)
                  .find(t => t.id === templateId);
                setSelectedTemplate(template);
              }}
              style={{ width: '100%', marginTop: 4 }}
            >
              <option value="">Select template...</option>
              {BUILT_IN_TEMPLATES.map(group =>
                group.templates.map(template => (
                  <option key={template.id} value={template.id}>
                    {template.name} ({group.category})
                  </option>
                ))
              )}
            </select>
          </label>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
            <button type="button" className="button" onClick={onClose}>
              Cancel
            </button>
            <button 
              type="button" 
              className="button button-primary" 
              onClick={testExport}
              disabled={!runId || !selectedTemplate || testing}
            >
              {testing ? 'Testing...' : 'Run Test Export'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ExportTemplates() {
  const { hasRole } = useAuth();
  const canManage = hasRole(['admin', 'hr_manager']);
  const canView = hasRole(['admin', 'hr_manager', 'payroll_officer']);
  const [showTestPanel, setShowTestPanel] = React.useState(false);

  if (!canView) {
    return (
      <div className="card">
        <h2>Export Templates</h2>
        <div style={{ opacity: 0.85 }}>
          You do not have permission to view export templates.
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h2>Export Templates</h2>
        <button 
          type="button" 
          className="button button-primary"
          onClick={() => setShowTestPanel(true)}
        >
          Test Template
        </button>
      </div>

      <div style={{ marginBottom: 24 }}>
        <p style={{ opacity: 0.85, fontSize: 14, lineHeight: 1.6 }}>
          Export templates provide ready-to-use formats for sending payroll data to banks, 
          government agencies, and accounting systems. These built-in templates are pre-configured 
          and maintained by your system administrator.
        </p>
      </div>

      {BUILT_IN_TEMPLATES.map((group, index) => (
        <div key={index} style={{ marginBottom: 32 }}>
          <h3 style={{ 
            margin: '0 0 16px 0', 
            color: 'var(--color-primary, #3498db)',
            borderBottom: '2px solid var(--color-primary, #3498db)',
            paddingBottom: 8
          }}>
            {group.category}
          </h3>
          
          {group.templates.map(template => (
            <TemplateCard 
              key={template.id} 
              template={template}
              onTest={() => setShowTestPanel(true)}
            />
          ))}
        </div>
      ))}

      <div style={{
        marginTop: 32,
        padding: 16,
        backgroundColor: 'rgba(52, 152, 219, 0.1)',
        border: '1px solid rgba(52, 152, 219, 0.3)',
        borderRadius: 8
      }}>
        <h4 style={{ margin: '0 0 8px 0', color: 'var(--color-primary)' }}>
          Need a Custom Template?
        </h4>
        <p style={{ margin: 0, fontSize: 14, opacity: 0.9 }}>
          If you need a template for a bank or system not listed above, contact your system 
          administrator. Custom templates can be created based on specific format requirements 
          and added to this list.
        </p>
      </div>

      {canManage && (
        <div style={{
          marginTop: 16,
          padding: 16,
          backgroundColor: 'rgba(255, 193, 7, 0.1)',
          border: '1px solid rgba(255, 193, 7, 0.3)',
          borderRadius: 8
        }}>
          <h4 style={{ margin: '0 0 8px 0', color: '#ffc107' }}>
            Administrator Options
          </h4>
          <p style={{ margin: '0 0 12px 0', fontSize: 14, opacity: 0.9 }}>
            As an administrator, you can create custom export templates using the legacy 
            Export Profiles interface, but we recommend using these built-in templates 
            for better user experience.
          </p>
          <a 
            href="/payroll/export-profiles" 
            className="button button-small"
            style={{ fontSize: 12 }}
          >
            Manage Custom Profiles (Advanced)
          </a>
        </div>
      )}

      {showTestPanel && (
        <TestExportPanel onClose={() => setShowTestPanel(false)} />
      )}
    </div>
  );
}
