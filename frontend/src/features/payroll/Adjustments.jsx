import React from 'react';
import { useAuth } from '../../lib/auth/AuthContext';
import { notify } from '../../lib/ui/toast';
import { listAdjustments, createAdjustment, updateAdjustment, deleteAdjustment } from './api';

export default function Adjustments() {
  const { hasRole } = useAuth();
  const canManage = hasRole(['admin', 'hr_manager']);

  const today = new Date();
  const [year, setYear] = React.useState(today.getFullYear());
  const [month, setMonth] = React.useState(today.getMonth() + 1);
  const [employeeId, setEmployeeId] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [items, setItems] = React.useState([]);
  const [editing, setEditing] = React.useState(null);
  const [form, setForm] = React.useState({ employee_id: '', period_year: year, period_month: month, type: 'allowance', code: '', amount: 0, taxable: true });

  const load = async () => {
    setLoading(true);
    try {
      const res = await listAdjustments({ year, month, employeeId: employeeId || undefined, pageSize: 200 });
      setItems(res?.results || []);
    } catch (e) {
      // Handled by api client toast
    } finally { setLoading(false); }
  };

  React.useEffect(() => { load(); }, [year, month, employeeId]);

  const onEdit = (it) => {
    setEditing(it);
    setForm({
      employee_id: it.employee_id,
      period_year: it.period_year,
      period_month: it.period_month,
      type: it.type,
      code: it.code,
      amount: Number(it.amount || 0),
      taxable: !!it.taxable,
    });
  };

  const onClear = () => {
    setEditing(null);
    setForm({ employee_id: '', period_year: year, period_month: month, type: 'allowance', code: '', amount: 0, taxable: true });
  };

  const onSubmit = async () => {
    try {
      const payload = { ...form, period_year: Number(form.period_year), period_month: Number(form.period_month), amount: Number(form.amount) };
      if (!payload.employee_id || !payload.period_year || !payload.period_month || !payload.type || !payload.code) {
        notify.error('All fields are required');
        return;
      }
      if (editing) {
        await updateAdjustment(editing.id, payload);
        notify.success('Adjustment updated');
      } else {
        await createAdjustment(payload);
        notify.success('Adjustment created');
      }
      onClear();
      load();
    } catch (e) {
      // message handled by api client toast; do nothing here
    }
  };

  const onDelete = async (it) => {
    try {
      await deleteAdjustment(it.id);
      notify.success('Adjustment deleted');
      load();
    } catch (_) {}
  };

  return (
    <div className="card">
      <h2>Payroll Adjustments</h2>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <label>Year <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} style={{ width: 100 }} /></label>
        <label>Month
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {Array.from({ length: 12 }).map((_, i) => <option key={i+1} value={i+1}>{i+1}</option>)}
          </select>
        </label>
        <label>Employee ID <input value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} placeholder="optional" style={{ width: 220 }} /></label>
        <button type="button" className="button" onClick={load} disabled={loading}>Refresh</button>
      </div>

      {canManage && (
        <div style={{ marginTop: 12, padding: 12, border: '1px solid #2b3759', borderRadius: 8 }}>
          <h3 style={{ marginTop: 0 }}>{editing ? 'Edit Adjustment' : 'New Adjustment'}</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <label>Employee ID <input value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })} placeholder="employee uuid" style={{ width: 260 }} /></label>
            <label>Year <input type="number" value={form.period_year} onChange={(e) => setForm({ ...form, period_year: Number(e.target.value) })} style={{ width: 100 }} /></label>
            <label>Month
              <select value={form.period_month} onChange={(e) => setForm({ ...form, period_month: Number(e.target.value) })}>
                {Array.from({ length: 12 }).map((_, i) => <option key={i+1} value={i+1}>{i+1}</option>)}
              </select>
            </label>
            <label>Type
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="allowance">allowance</option>
                <option value="deduction">deduction</option>
              </select>
            </label>
            <label>Code <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="e.g. OVERTIME, LOAN" style={{ width: 160 }} /></label>
            <label>Amount <input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} style={{ width: 140 }} /></label>
            {form.type === 'allowance' && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <input type="checkbox" checked={!!form.taxable} onChange={(e) => setForm({ ...form, taxable: e.target.checked })} /> Taxable
              </label>
            )}
          </div>
          <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
            <button type="button" className="button" onClick={onSubmit}>{editing ? 'Update' : 'Create'}</button>
            {editing && <button type="button" className="button" onClick={onClear} style={{ background: 'transparent', border: '1px solid #2b3759' }}>Cancel</button>}
          </div>
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        {loading ? (
          <div>Loading…</div>
        ) : (
          <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--color-muted)' }}>
                <th style={{ padding: '8px 4px' }}>Employee</th>
                <th style={{ padding: '8px 4px' }}>Year</th>
                <th style={{ padding: '8px 4px' }}>Month</th>
                <th style={{ padding: '8px 4px' }}>Type</th>
                <th style={{ padding: '8px 4px' }}>Code</th>
                <th style={{ padding: '8px 4px' }}>Amount</th>
                <th style={{ padding: '8px 4px' }}>Taxable</th>
                <th style={{ padding: '8px 4px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(items || []).map((it) => (
                <tr key={it.id}>
                  <td style={{ padding: '10px 4px' }}>{it.employee_id}</td>
                  <td style={{ padding: '10px 4px' }}>{it.period_year}</td>
                  <td style={{ padding: '10px 4px' }}>{it.period_month}</td>
                  <td style={{ padding: '10px 4px' }}>{it.type}</td>
                  <td style={{ padding: '10px 4px' }}>{it.code}</td>
                  <td style={{ padding: '10px 4px' }}>{Number(it.amount || 0).toFixed(2)}</td>
                  <td style={{ padding: '10px 4px' }}>{it.type === 'allowance' ? (it.taxable ? 'Yes' : 'No') : '—'}</td>
                  <td style={{ padding: '10px 4px', display: 'flex', gap: 8 }}>
                    <button className="button" onClick={() => onEdit(it)} disabled={!canManage}>Edit</button>
                    <button className="button" onClick={() => onDelete(it)} disabled={!canManage}>Delete</button>
                  </td>
                </tr>
              ))}
              {(!items || items.length === 0) && (
                <tr><td colSpan={8} style={{ padding: '10px 4px', color: 'var(--color-muted)' }}>No adjustments</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
