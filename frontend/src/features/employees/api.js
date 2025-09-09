import api from '../../lib/api/client';

export async function listEmployees(params = {}) {
  const { page = 1, pageSize = 20, q = '', departmentId, positionId, status } = params;
  // Assumed backend route to be implemented: GET /employees
  const resp = await api.get('/employees', {
    params: { page, pageSize, q, departmentId, positionId, status }
  });
  return resp.data;
}

export async function getEmployee(id) {
  const resp = await api.get(`/employees/${id}`);
  return resp.data;
}

