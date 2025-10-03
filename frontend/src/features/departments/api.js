import api from '../../lib/api/client';
import { departments as mockDepartments } from '../employees/mock';

const USE_MOCKS = (process.env.REACT_APP_USE_MOCKS || 'true') === 'true';

export async function getDepartment(id) {
  if (USE_MOCKS) {
    const d = mockDepartments.find(x => x.id === id);
    return { data: d || null };
    }
  const resp = await api.get(`/departments/${id}`);
  return resp.data;
}

export async function createDepartment(payload) {
  if (USE_MOCKS) {
    const id = payload.id || `dept-${Math.random().toString(36).slice(2, 8)}`;
    return { data: { id, ...payload } };
  }
  const resp = await api.post('/departments', payload);
  return resp.data;
}

export async function updateDepartment(id, payload) {
  if (USE_MOCKS) {
    return { data: { id, ...payload } };
  }
  const resp = await api.put(`/departments/${id}`, payload);
  return resp.data;
}

