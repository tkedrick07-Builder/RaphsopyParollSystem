import api from '../../lib/api/client';

export async function getJobStatus(id) {
  const resp = await api.get(`/jobs/${encodeURIComponent(id)}`);
  return resp.data?.data || resp.data;
}

export async function cancelJob(id) {
  const resp = await api.post(`/jobs/${encodeURIComponent(id)}/cancel`);
  return resp.data?.data || resp.data;
}

export async function getStreamToken(id) {
  const resp = await api.post(`/jobs/${encodeURIComponent(id)}/stream-token`);
  const data = resp.data?.data || resp.data;
  return data?.token || data;
}

