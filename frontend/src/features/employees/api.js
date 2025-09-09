import api from '../../lib/api/client';
import { mockListEmployees, mockGetEmployee } from './mock';

const USE_MOCKS = (process.env.REACT_APP_USE_MOCKS || 'true') === 'true';

export async function listEmployees(params = {}) {
  if (USE_MOCKS) return mockListEmployees(params);
  const { page = 1, pageSize = 20, q = '', departmentId, positionId, status } = params;
  const resp = await api.get('/employees', {
    params: { page, pageSize, q, departmentId, positionId, status }
  });
  return resp.data;
}

export async function getEmployee(id) {
  if (USE_MOCKS) return mockGetEmployee(id);
  const resp = await api.get(`/employees/${id}`);
  return resp.data;
}

