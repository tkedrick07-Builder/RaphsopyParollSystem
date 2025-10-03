import React from 'react';
import { getJobStatus, getStreamToken, cancelJob } from './api';
import { notify } from '../../lib/ui/toast';

function listRecent() {
  try {
    const arr = JSON.parse(localStorage.getItem('jobsRecent') || '[]');
    if (Array.isArray(arr)) return arr;
    return [];
  } catch (_) { return []; }
}

function saveRecent(arr) {
  try { localStorage.setItem('jobsRecent', JSON.stringify(arr.slice(0, 50))); } catch (_) {}
}

function useJobTracker(id) {
  const [status, setStatus] = React.useState(null);
  const [progress, setProgress] = React.useState(0);
  const [error, setError] = React.useState(null);
  const [streaming, setStreaming] = React.useState(false);

  const fetchStatus = React.useCallback(async () => {
    try {
      const s = await getJobStatus(id);
      setStatus(s?.status || 'unknown');
      setProgress(typeof s?.progress === 'number' ? s.progress : 0);
    } catch (e) {
      setError(e?.response?.data?.message || e.message || 'Failed to fetch status');
    }
  }, [id]);

  const startStream = React.useCallback(async () => {
    try {
      const token = await getStreamToken(id);
      const API_BASE = process.env.REACT_APP_API_URL || '/api';
      const tenantId = localStorage.getItem('tenantId');
      const url = `${API_BASE}/jobs/${encodeURIComponent(id)}/stream?stream_token=${encodeURIComponent(token || '')}${tenantId ? `&tenantId=${encodeURIComponent(tenantId)}` : ''}`;
      const es = new EventSource(url);
      setStreaming(true);
      es.addEventListener('snapshot', (e) => {
        try { const d = JSON.parse(e.data); setStatus(d.status); setProgress(d.progress || 0); } catch (_) {}
      });
      es.addEventListener('progress', (e) => {
        try { const d = JSON.parse(e.data); setProgress(d.progress || 0); } catch (_) {}
      });
      es.addEventListener('completed', () => { setStatus('completed'); setStreaming(false); try { es.close(); } catch (_) {} });
      es.addEventListener('failed', (ev) => { setStatus('failed'); setStreaming(false); try { es.close(); } catch (_) {} });
      es.addEventListener('end', () => { setStreaming(false); try { es.close(); } catch (_) {} });
      es.addEventListener('error', () => { setStreaming(false); try { es.close(); } catch (_) {} });
      return () => { try { es.close(); } catch (_) {} };
    } catch (e) {
      setError('Stream failed');
      return () => {};
    }
  }, [id]);

  React.useEffect(() => { fetchStatus(); }, [fetchStatus]);

  return { status, progress, error, streaming, fetchStatus, startStream };
}

export default function JobsDashboard() {
  const [ids, setIds] = React.useState(listRecent());
  const [newId, setNewId] = React.useState('');

  const addId = () => {
    const id = String(newId || '').trim();
    if (!id) return;
    if (!ids.includes(id)) {
      const next = [id, ...ids];
      setIds(next); saveRecent(next);
    }
    setNewId('');
  };

  const removeId = (id) => {
    const next = ids.filter((x) => x !== id);
    setIds(next); saveRecent(next);
  };

  return (
    <div className="card">
      <h2>Jobs Dashboard</h2>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
        <input value={newId} onChange={(e) => setNewId(e.target.value)} placeholder="Enter job id" style={{ width: 360 }} />
        <button type="button" className="button" onClick={addId}>Track</button>
      </div>
      <div style={{ display: 'grid', gap: 8 }}>
        {ids.length === 0 ? (
          <div style={{ color: 'var(--color-muted)' }}>No tracked jobs yet. Queue an async payroll run to get a job id, or enter one above.</div>
        ) : ids.map((id) => (
          <JobRow key={id} id={id} onRemove={() => removeId(id)} />
        ))}
      </div>
    </div>
  );
}

function JobRow({ id, onRemove }) {
  const { status, progress, error, streaming, fetchStatus, startStream } = useJobTracker(id);

  React.useEffect(() => {
    // Start stream for each job
    let stop = null;
    (async () => { stop = await startStream(); })();
    return () => { if (typeof stop === 'function') stop(); };
  }, [startStream]);

  return (
    <div style={{ border: '1px solid #2b3759', borderRadius: 8, padding: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div><strong>Job:</strong> <code>{id}</code></div>
          <div style={{ color: 'var(--color-muted)' }}>Status: {status || 'unknown'} {typeof progress === 'number' && `( ${progress}% )`}</div>
          {error && <div style={{ color: 'var(--color-error)' }}>{error}</div>}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="button" onClick={fetchStatus}>Refresh</button>
          <button
            type="button"
            className="button"
            onClick={async () => { try { await cancelJob(id); notify.info('Cancel requested'); } catch (_) { notify.error('Cancel failed'); } }}
            disabled={status && !['queued', 'waiting', 'active'].includes(String(status))}
          >Cancel</button>
          <button type="button" className="button" onClick={onRemove}>Remove</button>
        </div>
      </div>
      {streaming && <div style={{ marginTop: 6, color: 'var(--color-muted)' }}>Streaming updates…</div>}
    </div>
  );
}

