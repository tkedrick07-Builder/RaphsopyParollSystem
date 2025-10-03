import api from '../../lib/api/client';

const USE_MOCKS = (process.env.REACT_APP_USE_MOCKS || 'true') === 'true';

const ROLES = ['admin', 'hr_manager', 'payroll_officer', 'supervisor', 'employee'];
function genUsers(n = 40) {
  return Array.from({ length: n }).map((_, i) => {
    const first = ['John', 'Jane', 'Alex', 'Faith', 'Grace', 'Peter', 'Moses', 'Martha'][i % 8];
    const last = ['Zimba', 'Phiri', 'Banda', 'Mwansa', 'Tembo', 'Sakala', 'Ngosa', 'Daka'][(i * 3) % 8];
    const role = ROLES[(i * 7) % ROLES.length];
    return {
      id: `user-${i + 1}`,
      email: `${first}.${last}@example.com`.toLowerCase(),
      first_name: first,
      last_name: last,
      role,
      status: Math.random() < 0.9 ? 'active' : 'disabled',
    };
  });
}
const MOCK_USERS = genUsers();

export async function listUsers(params = {}) {
  if (USE_MOCKS) {
    const { q = '', page = 1, pageSize = 20, role, status, sortBy = 'email', sortDir = 'asc' } = params;
    let rows = MOCK_USERS;
    if (q) {
      const lw = q.toLowerCase();
      rows = rows.filter(u => u.email.toLowerCase().includes(lw) || `${u.first_name} ${u.last_name}`.toLowerCase().includes(lw));
    }
    if (role) rows = rows.filter(u => u.role === role);
    if (status) rows = rows.filter(u => u.status === status);

    const dir = sortDir === 'desc' ? -1 : 1;
    rows = [...rows].sort((a,b) => {
      const av = (() => {
        switch (sortBy) {
          case 'name': return `${a.first_name || ''} ${a.last_name || ''}`.toLowerCase();
          case 'role': return (a.role || '').toLowerCase();
          case 'status': return (a.status || '').toLowerCase();
          case 'email':
          default: return (a.email || '').toLowerCase();
        }
      })();
      const bv = (() => {
        switch (sortBy) {
          case 'name': return `${b.first_name || ''} ${b.last_name || ''}`.toLowerCase();
          case 'role': return (b.role || '').toLowerCase();
          case 'status': return (b.status || '').toLowerCase();
          case 'email':
          default: return (b.email || '').toLowerCase();
        }
      })();
      if (av < bv) return -1 * dir; if (av > bv) return 1 * dir; return 0;
    });

    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const p = Math.min(Math.max(1, page), totalPages);
    const start = (p - 1) * pageSize;
    const data = rows.slice(start, start + pageSize);
    return { data, pagination: { page: p, pageSize, total, totalPages } };
  }
  const { page = 1, pageSize = 20, q = '', role, status, sortBy = 'email', sortDir = 'asc' } = params;
  const resp = await api.get('/users', { params: { page, pageSize, q, role, status, sortBy, sortDir } });
  return resp.data;
}

export async function getUser(id) {
  if (USE_MOCKS) {
    const u = MOCK_USERS.find(x => x.id === id);
    return { data: u || null };
  }
  const resp = await api.get(`/users/${id}`);
  return resp.data;
}

export async function createUser(payload) {
  if (USE_MOCKS) {
    const nextIndex = MOCK_USERS.length + 1;
    const id = payload.id || `user-${nextIndex}`;
    const user = {
      id,
      email: payload.email || `user${nextIndex}@example.com`,
      first_name: payload.first_name || '',
      last_name: payload.last_name || '',
      role: payload.role || 'employee',
      status: payload.status || 'active',
    };
    MOCK_USERS.push(user);
    return { data: user };
  }
  const resp = await api.post('/users', payload);
  return resp.data;
}

export async function updateUser(id, payload) {
  if (USE_MOCKS) {
    const idx = MOCK_USERS.findIndex(u => u.id === id);
    if (idx === -1) return { data: null };
    const current = MOCK_USERS[idx];
    const updated = { ...current, ...payload };
    MOCK_USERS[idx] = updated;
    return { data: updated };
  }
  const resp = await api.put(`/users/${id}`, payload);
  return resp.data;
}

