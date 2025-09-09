import api from '../../lib/api/client';
import { mockListEmployees, mockGetEmployee, departments as mockDepartments, positions as mockPositions } from './mock';

const USE_MOCKS = (process.env.REACT_APP_USE_MOCKS || 'true') === 'true';

export async function listDepartments(params = {}) {
  if (USE_MOCKS) {
    const data = [...mockDepartments];
    return { data, pagination: { page: 1, pageSize: data.length, total: data.length, totalPages: 1 } };
  }
  const { q = '', page = 1, pageSize = 500, activeOnly = true } = params;
  const resp = await api.get('/departments', { params: { q, page, pageSize, activeOnly } });
  return resp.data;
}

export async function listPositions(params = {}) {
  if (USE_MOCKS) {
    const { departmentId } = params;
    const rows = departmentId ? mockPositions.filter(p => p.department_id === departmentId) : mockPositions;
    const data = [...rows];
    return { data, pagination: { page: 1, pageSize: data.length, total: data.length, totalPages: 1 } };
  }
  const { q = '', page = 1, pageSize = 500, activeOnly = true, departmentId, employmentType } = params;
  const resp = await api.get('/positions', { params: { q, page, pageSize, activeOnly, departmentId, employmentType } });
  return resp.data;
}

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

