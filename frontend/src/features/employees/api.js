import api from '../../lib/api/client';
import { mockListEmployees, mockGetEmployee, mockCreateEmployee, mockUpdateEmployee, departments as mockDepartments, positions as mockPositions } from './mock';

const USE_MOCKS = (process.env.REACT_APP_USE_MOCKS || 'true') === 'true';

export async function listDepartments(params = {}) {
  const { q = '', page = 1, pageSize = 500, activeOnly = true, sortBy = 'name', sortDir = 'asc' } = params;
  if (USE_MOCKS) {
    let data = [...mockDepartments];
    if (q) {
      const lw = q.toLowerCase();
      data = data.filter(d => d.name.toLowerCase().includes(lw) || (d.code || '').toLowerCase().includes(lw));
    }
    const dir = sortDir === 'desc' ? -1 : 1;
    data.sort((a,b) => {
      const av = (sortBy === 'code' ? (a.code || '') : a.name || '').toLowerCase();
      const bv = (sortBy === 'code' ? (b.code || '') : b.name || '').toLowerCase();
      if (av < bv) return -1 * dir; if (av > bv) return 1 * dir; return 0;
    });
    return { data, pagination: { page: 1, pageSize: data.length, total: data.length, totalPages: 1 } };
  }
  const resp = await api.get('/departments', { params: { q, page, pageSize, activeOnly, sortBy, sortDir } });
  return resp.data;
}

export async function listPositions(params = {}) {
  const { q = '', page = 1, pageSize = 500, activeOnly = true, departmentId, employmentType, sortBy = 'title', sortDir = 'asc' } = params;
  if (USE_MOCKS) {
    let rows = departmentId ? mockPositions.filter(p => p.department_id === departmentId) : mockPositions;
    if (q) {
      const lw = q.toLowerCase();
      rows = rows.filter(p => p.title.toLowerCase().includes(lw) || (p.code || '').toLowerCase().includes(lw));
    }
    if (employmentType) {
      rows = rows.filter(p => (p.employment_type || '').toLowerCase() === employmentType.toLowerCase());
    }
    const dir = sortDir === 'desc' ? -1 : 1;
    const data = [...rows].sort((a,b) => {
      const av = (() => sortBy === 'code' ? (a.code || '') : (a.title || ''))().toLowerCase();
      const bv = (() => sortBy === 'code' ? (b.code || '') : (b.title || ''))().toLowerCase();
      if (av < bv) return -1 * dir; if (av > bv) return 1 * dir; return 0;
    });
    return { data, pagination: { page: 1, pageSize: data.length, total: data.length, totalPages: 1 } };
  }
  const resp = await api.get('/positions', { params: { q, page, pageSize, activeOnly, departmentId, employmentType, sortBy, sortDir } });
  return resp.data;
}

export async function listEmployees(params = {}) {
  if (USE_MOCKS) return mockListEmployees(params);
  const { page = 1, pageSize = 20, q = '', departmentId, positionId, status, sortBy = 'employee_id', sortDir = 'asc' } = params;
  const resp = await api.get('/employees', {
    params: { page, pageSize, q, departmentId, positionId, status, sortBy, sortDir }
  });
  return resp.data;
}

export async function getEmployee(id) {
  if (USE_MOCKS) return mockGetEmployee(id);
  const resp = await api.get(`/employees/${id}`);
  return resp.data;
}

export async function createEmployee(payload) {
  if (USE_MOCKS) return mockCreateEmployee(payload);
  const resp = await api.post('/employees', payload);
  return resp.data;
}

export async function updateEmployee(id, payload) {
  if (USE_MOCKS) return mockUpdateEmployee(id, payload);
  const resp = await api.put(`/employees/${id}`, payload);
  return resp.data;
}

export async function deleteDepartment(id) {
  if (USE_MOCKS) {
    const idx = mockDepartments.findIndex(d => d.id === id);
    if (idx !== -1) mockDepartments.splice(idx, 1);
    return { success: true };
  }
  const resp = await api.delete(`/departments/${id}`);
  return resp.data;
}

export async function deletePosition(id) {
  if (USE_MOCKS) {
    const idx = mockPositions.findIndex(p => p.id === id);
    if (idx !== -1) mockPositions.splice(idx, 1);
    return { success: true };
  }
  const resp = await api.delete(`/positions/${id}`);
  return resp.data;
}

export async function restoreDepartment(item) {
  // item may be an object or id; prefer object for mocks to reinsert
  if (USE_MOCKS) {
    const exists = mockDepartments.some(d => d.id === (item?.id || item));
    if (!exists) {
      if (item && typeof item === 'object') mockDepartments.push(item);
    }
    return { success: true };
  }
  const id = typeof item === 'object' ? item.id : item;
  const resp = await api.post(`/departments/${id}/restore`);
  return resp.data;
}

export async function restorePosition(item) {
  if (USE_MOCKS) {
    const exists = mockPositions.some(p => p.id === (item?.id || item));
    if (!exists) {
      if (item && typeof item === 'object') mockPositions.push(item);
    }
    return { success: true };
  }
  const id = typeof item === 'object' ? item.id : item;
  const resp = await api.post(`/positions/${id}/restore`);
  return resp.data;
}
