import React from 'react';
import Skeleton from '../components/Skeleton';

const RunPayroll = React.lazy(() => import('../features/payroll/RunPayroll'));
const RunsList = React.lazy(() => import('../features/payroll/RunsList'));
const RunDetail = React.lazy(() => import('../features/payroll/RunDetail'));
const AdjustmentTemplates = React.lazy(() => import('../features/adjustments/AdjustmentTemplates'));
const EmployeeOverrides = React.lazy(() => import('../features/adjustments/EmployeeOverrides'));
const SimpleAdjustments = React.lazy(() => import('../features/payroll/SimpleAdjustments'));
const LegacyAdjustments = React.lazy(() => import('../features/payroll/Adjustments'));
const ExportTemplates = React.lazy(() => import('../features/exportProfiles/ExportTemplates'));

export default function PayrollPage() {
  // Simple simulated loading to show skeleton once when landing
  const [loading, setLoading] = React.useState(true);
  React.useEffect(() => { const t = setTimeout(() => setLoading(false), 300); return () => clearTimeout(t); }, []);

  const tabs = [
    { key: 'run', label: 'Run Payroll' },
    { key: 'runs', label: 'View Runs' },
    { key: 'exports', label: 'Export Templates' },
    { key: 'simple', label: 'Simple Adjustments' },
    { key: 'templates', label: 'Adjustment Templates' },
    { key: 'overrides', label: 'Apply to Employees' },
    { key: 'legacy', label: 'Legacy Adjustments' }
  ];

  const [activeTab, setActiveTab] = React.useState(tabs[0].key);

  if (loading) {
    return (
      <div className="card">
        <Skeleton height={24} width={200} />
        <div style={{ display: 'grid', gap: 12, marginTop: 16 }}>
          <Skeleton height={60} width={'100%'} />
          <Skeleton height={60} width={'100%'} />
          <Skeleton height={60} width={'100%'} />
        </div>
      </div>
    );
  }

  function renderTabContent() {
    return (
      <React.Suspense fallback={<div style={{ padding: 16 }}><Skeleton height={24} width={180} /><div style={{ marginTop: 8 }}><Skeleton height={14} width={'100%'} /></div></div>}>
        {activeTab === 'run' && <RunPayroll />}
        {activeTab === 'runs' && <RunsList />}
        {activeTab === 'exports' && <ExportTemplates />}
        {activeTab === 'simple' && <SimpleAdjustments />}
        {activeTab === 'templates' && <AdjustmentTemplates />}
        {activeTab === 'overrides' && <EmployeeOverrides />}
        {activeTab === 'legacy' && <LegacyAdjustments />}
      </React.Suspense>
    );
  }

  return (
    <div className="card">
      <h2>Payroll</h2>
      <p style={{ color: 'var(--color-muted)' }}>Manage pay cycles, approvals, runs, and adjustments.</p>

      {/* Tabs */}
      <div style={{
        display: 'flex',
        gap: 4,
        marginTop: 12,
        borderBottom: '1px solid rgba(43,55,89,0.25)',
        overflowX: 'auto',
        paddingBottom: 4
      }}>
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className="button"
            style={{
              background: 'transparent',
              border: 'none',
              borderBottom: activeTab === tab.key ? '2px solid #2b3759' : '2px solid transparent',
              borderRadius: 0,
              padding: '10px 12px',
              color: activeTab === tab.key ? 'var(--color-text)' : 'var(--color-muted)',
              fontWeight: activeTab === tab.key ? 600 : 500,
              cursor: 'pointer'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab body */}
      <div style={{ marginTop: 16 }}>
        {renderTabContent()}
      </div>
    </div>
  );
}

