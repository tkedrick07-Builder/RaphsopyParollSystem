import api from '../../lib/api/client';

export async function listExportProfiles(params = {}) {
  const resp = await api.get('/payroll/export-profiles', { params });
  return resp.data?.data || resp.data;
}

export async function createExportProfile(payload) {
  const resp = await api.post('/payroll/export-profiles', payload);
  return resp.data?.data || resp.data;
}

export async function updateExportProfile(id, payload) {
  const resp = await api.put(`/payroll/export-profiles/${id}`, payload);
  return resp.data?.data || resp.data;
}

export async function deleteExportProfile(id) {
  const resp = await api.delete(`/payroll/export-profiles/${id}`);
  return resp.data?.data || resp.data;
}
