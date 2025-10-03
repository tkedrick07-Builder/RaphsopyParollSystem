import api from '../../lib/api/client';
import { positions as mockPositions } from '../employees/mock';

const USE_MOCKS = (process.env.REACT_APP_USE_MOCKS || 'true') === 'true';

export async function getPosition(id) {
  if (USE_MOCKS) {
    const p = mockPositions.find(x => x.id === id);
    return { data: p || null };
  }
  const resp = await api.get(`/positions/${id}`);
  return resp.data;
}

export async function createPosition(payload) {
  if (USE_MOCKS) {
    const id = payload.id || `pos-${Math.random().toString(36).slice(2, 8)}`;
    return { data: { id, ...payload } };
  }
  const resp = await api.post('/positions', payload);
  return resp.data;
}

export async function updatePosition(id, payload) {
  if (USE_MOCKS) {
    return { data: { id, ...payload } };
  }
  const resp = await api.put(`/positions/${id}`, payload);
  return resp.data;
}

