import React from 'react';
import { listExportProfiles, createExportProfile, updateExportProfile, deleteExportProfile } from './api';
import api from '../../lib/api/client';
import { notify } from '../../lib/ui/toast';
import { useAuth } from '../../lib/auth/AuthContext';

function PreviewPanel() {
  const [runId, setRunId] = React.useState('');
  const [category, setCategory] = React.useState('bank');
  const [format, setFormat] = React.useState('generic');
  const [delimiter, setDelimiter] = React.useState('csv');
  const [ref, setRef] = React.useState('');
  const [validate, setValidate] = React.useState(false);
  const [output, setOutput] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [profiles, setProfiles] = React.useState([]);
  const [profileId, setProfileId] = React.useState('');
  const [previewMode, setPreviewMode] = React.useState('full'); // 'full' or 'lines'
  const [previewLines, setPreviewLines] = React.useState(5);

  React.useEffect(() => {
    (async () => {
      try {
        const data = await listExportProfiles();
        const results = Array.isArray(data?.results) ? data.results : (Array.isArray(data) ? data : []);
        setProfiles(results);
      } catch (_) {}
    })();
  }, []);

  const profilesForKind = React.useMemo(() => (profiles || []).filter(p => p.category === category), [profiles, category]);

  const onSelectProfile = (id) => {
    setProfileId(id);
    if (!id) return;
    const p = profilesForKind.find(x => String(x.id) === String(id));
    if (p) {
      setFormat(p.format_key || 'generic');
      setDelimiter(p.delimiter || 'csv');
    }
  };

  const onPreview = async () => {
    if (!runId) return notify.warning('Enter a run ID');
    setLoading(true);
    try {
      const params = { format, delimiter };
      if (ref) params.ref = ref;
      if (category === 'bank') params.validateAccounts = validate ? 'true' : 'false';
      if (previewMode === 'lines') params.previewLines = previewLines;
      const resp = await api.get(`/payroll/runs/${encodeURIComponent(runId)}/export/${category}.csv`, { params, responseType: 'text', transformResponse: [(d) => d] });
      let result = resp.data || '';
      if (previewMode === 'lines' && result) {
        const lines = result.split('\n');
        if (lines.length > previewLines) {
          result = lines.slice(0, previewLines).join('\n') + `\n... (showing first ${previewLines} of ${lines.length} lines)`;
        }
      }
      setOutput(result);
    } catch (e) {
      setOutput(e?.response?.data?.message || e.message || 'Preview failed');
    } finally { setLoading(false); }
  };

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <label>Run ID <input value={runId} onChange={(e) => setRunId(e.target.value)} placeholder="UUID" style={{ width: 260 }} /></label>
        <label>Kind
          <select value={category} onChange={(e) => { setCategory(e.target.value); setProfileId(''); }}>
            <option value="bank">Bank</option>
            <option value="statutory">Statutory</option>
            <option value="gl">GL</option>
          </select>
        </label>
        <label>Profile
          <select value={profileId} onChange={(e) => onSelectProfile(e.target.value)}>
            <option value="">None (manual)</option>
            {profilesForKind.map((p) => (
              <option key={p.id} value={String(p.id)}>{p.format_key} ({p.delimiter})</option>
            ))}
          </select>
        </label>
        <label>Format <input value={format} onChange={(e) => setFormat(e.target.value)} disabled={!!profileId} placeholder="e.g. stanbic/zra/sage/generic" style={{ width: 200 }} /></label>
        <label>Delimiter <select value={delimiter} onChange={(e) => setDelimiter(e.target.value)} disabled={!!profileId}><option value="csv">CSV</option><option value="tab">Tab</option></select></label>
        <label>Reference <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. August Salaries" /></label>
        {category === 'bank' && (
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <input type="checkbox" checked={validate} onChange={(e) => setValidate(e.target.checked)} /> Validate accounts
          </label>
        )}
        <label>Preview mode
          <select value={previewMode} onChange={(e) => setPreviewMode(e.target.value)}>
            <option value="full">Full export</option>
            <option value="lines">First N lines</option>
          </select>
        </label>
        {previewMode === 'lines' && (
          <label>Lines to show
            <input type="number" value={previewLines} onChange={(e) => setPreviewLines(Math.max(1, Math.min(50, Number(e.target.value))))} min="1" max="50" style={{ width: 80 }} />
          </label>
        )}
        <button type="button" className="button" onClick={onPreview} disabled={loading}>
          {previewMode === 'lines' ? 'Test Export' : 'Preview'}
        </button>
      </div>
      <div style={{ position: 'relative' }}>
        <textarea 
          rows={previewMode === 'lines' ? Math.min(previewLines + 2, 10) : 8} 
          readOnly 
          value={output} 
          style={{ 
            width: '100%', 
            background: '#0f1730', 
            color: '#eee', 
            border: '1px solid #2b3759', 
            borderRadius: 8, 
            padding: 8, 
            fontFamily: 'monospace', 
            fontSize: 13 
          }} 
        />
        {output && (
          <div style={{ 
            position: 'absolute', 
            top: 8, 
            right: 8, 
            display: 'flex', 
            gap: 4 
          }}>
            <button 
              type="button" 
              className="button" 
              onClick={() => navigator.clipboard.writeText(output)}
              style={{ padding: '4px 8px', fontSize: 12 }}
              title="Copy to clipboard"
            >
              📋 Copy
            </button>
            <button 
              type="button" 
              className="button" 
              onClick={() => {
                const blob = new Blob([output], { type: 'text/plain' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `test_export_${Date.now()}.${delimiter === 'tab' ? 'tsv' : 'csv'}`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
              }}
              style={{ padding: '4px 8px', fontSize: 12 }}
              title="Download as file"
            >
              💾 Download
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ExportProfiles() {
  const { hasRole } = useAuth();
  const canManage = hasRole(['admin','hr_manager']);
  const canView = hasRole(['admin','hr_manager','payroll_officer']);
  const [items, setItems] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [form, setForm] = React.useState({ category: 'bank', format_key: '', delimiter: 'csv', columns: '[]', accountRegex: '' });
  const [editing, setEditing] = React.useState(null);
  const [columnsError, setColumnsError] = React.useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await listExportProfiles();
      setItems(data?.results || []);
    } catch (e) {
      notify.error('Failed to load profiles');
    } finally { setLoading(false); }
  };

  React.useEffect(() => { load(); }, []);

  const submit = async () => {
    try {
      let parsedColumns = [];
      try {
        parsedColumns = JSON.parse(form.columns || '[]');
        if (!Array.isArray(parsedColumns)) throw new Error('Columns must be an array');
        setColumnsError('');
      } catch (err) {
        setColumnsError(err.message || 'Invalid JSON for columns');
        notify.error('Columns must be valid JSON array');
        return;
      }
      const payload = {
        category: form.category,
        format_key: form.format_key,
        delimiter: form.delimiter,
        columns: parsedColumns,
        validation: form.accountRegex ? { accountValidation: form.accountRegex } : null,
      };
      if (editing) {
        await updateExportProfile(editing.id, payload);
        notify.success('Profile updated');
      } else {
        await createExportProfile(payload);
        notify.success('Profile created');
      }
      setForm({ category: 'bank', format_key: '', delimiter: 'csv', columns: '[]', accountRegex: '' });
      setEditing(null);
      load();
    } catch (e) {
      notify.error(e?.response?.data?.message || 'Save failed');
    }
  };

  const onEdit = (it) => {
    setEditing(it);
    setForm({
      category: it.category,
      format_key: it.format_key,
      delimiter: it.delimiter,
      columns: JSON.stringify(it.columns || [], null, 2),
      accountRegex: it.validation?.accountValidation || '',
    });
    setColumnsError('');
  };

  const onDelete = async (it) => {
    try { await deleteExportProfile(it.id); notify.success('Deleted'); load(); } catch (e) { notify.error('Delete failed'); }
  };

  return (
    <div className="card">
      <h2>Export Profiles</h2>
      {!canView ? (
        <div style={{ opacity: 0.85 }}>You do not have permission to view export profiles.</div>
      ) : (
        <>
          <div style={{ marginBottom: 12, padding: 12, border: '1px solid #2b3759', borderRadius: 8 }}>
            <h3 style={{ marginTop: 0 }}>Test export (preview)</h3>
            <PreviewPanel />
          </div>
          <div style={{ display: 'grid', gap: 12, gridTemplateColumns: '1fr 1fr' }}>
            <div>
              <div style={{ display: 'grid', gap: 8 }}>
                <label>Category
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} disabled={!canManage}>
                    <option value="bank">Bank</option>
                    <option value="statutory">Statutory</option>
                    <option value="gl">GL</option>
                  </select>
                </label>
                <label>Format key
                  <input value={form.format_key} onChange={(e) => setForm({ ...form, format_key: e.target.value })} disabled={!canManage} placeholder="e.g. stanbic, zra, sage" />
                </label>
                <label>Delimiter
                  <select value={form.delimiter} onChange={(e) => setForm({ ...form, delimiter: e.target.value })} disabled={!canManage}>
                    <option value="csv">CSV</option>
                    <option value="tab">Tab</option>
                  </select>
                </label>
                <label>Account validation regex (bank)
                  <input value={form.accountRegex} onChange={(e) => setForm({ ...form, accountRegex: e.target.value })} disabled={!canManage} placeholder="^[0-9]{6,}$" />
                </label>
                <label>Columns (JSON array)
                  <textarea rows={10} value={form.columns} onChange={(e) => setForm({ ...form, columns: e.target.value })} disabled={!canManage} />
                </label>
                {columnsError && <div style={{ color: 'var(--color-error)' }}>{columnsError}</div>}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="button" onClick={submit} disabled={!canManage}>{editing ? 'Update' : 'Create'}</button>
                  {editing && <button type="button" className="button" onClick={() => { setEditing(null); setForm({ category: 'bank', format_key: '', delimiter: 'csv', columns: '[]', accountRegex: '' }); setColumnsError(''); }} disabled={!canManage}>Cancel</button>}
                </div>
              </div>
            </div>
            <div>
              <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>Existing Profiles</strong>
                <button type="button" className="button" onClick={load} disabled={loading}>Refresh</button>
              </div>
              {loading ? (<div>Loading…</div>) : (
                <table width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ textAlign: 'left' }}>
                      <th>Category</th>
                      <th>Format</th>
                      <th>Delimiter</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(items || []).map((it) => (
                      <tr key={it.id}>
                        <td>{it.category}</td>
                        <td>{it.format_key}</td>
                        <td>{it.delimiter}</td>
                        <td style={{ display: 'flex', gap: 8 }}>
                          <button className="button" onClick={() => onEdit(it)} disabled={!canManage}>Edit</button>
                          <button className="button" onClick={() => onDelete(it)} disabled={!canManage}>Delete</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
