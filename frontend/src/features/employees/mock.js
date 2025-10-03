// Mock data for employees, departments, positions

const departments = [
  { id: 'dept-hr', name: 'Human Resources', code: 'HR' },
  { id: 'dept-fin', name: 'Finance', code: 'FIN' },
  { id: 'dept-eng', name: 'Engineering', code: 'ENG' },
  { id: 'dept-ops', name: 'Operations', code: 'OPS' }
];

const positions = [
  { id: 'pos-hrm', department_id: 'dept-hr', title: 'HR Manager', code: 'HRM', min_salary: 8000, max_salary: 15000 },
  { id: 'pos-rec', department_id: 'dept-hr', title: 'Recruiter', code: 'REC', min_salary: 6000, max_salary: 9000 },
  { id: 'pos-acc', department_id: 'dept-fin', title: 'Accountant', code: 'ACC', min_salary: 7000, max_salary: 12000 },
  { id: 'pos-se', department_id: 'dept-eng', title: 'Software Engineer', code: 'SE', min_salary: 9000, max_salary: 20000 },
  { id: 'pos-pe', department_id: 'dept-eng', title: 'Principal Engineer', code: 'PE', min_salary: 18000, max_salary: 30000 },
  { id: 'pos-ops', department_id: 'dept-ops', title: 'Operations Officer', code: 'OPS-O', min_salary: 6000, max_salary: 11000 }
];

const statuses = ['active', 'terminated', 'suspended', 'on_leave'];
const types = ['full_time', 'part_time', 'contract', 'temporary'];
const salaryFreqs = ['monthly', 'bi_weekly', 'weekly'];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

const employees = Array.from({ length: 60 }).map((_, i) => {
  const dept = pick(departments);
  const posPool = positions.filter(p => p.department_id === dept.id);
  const pos = posPool.length ? pick(posPool) : pick(positions);
  const status = Math.random() < 0.85 ? 'active' : pick(statuses);
  const first = ['John', 'Jane', 'Alex', 'Faith', 'Grace', 'Peter', 'Moses', 'Martha', 'Chipo', 'Tandiwe'][i % 10];
  const last = ['Zimba', 'Phiri', 'Banda', 'Mwansa', 'Tembo', 'Sakala', 'Ngosa', 'Daka', 'Lungu', 'Mulenga'][(i * 3) % 10];
  const salary = pos.min_salary + Math.floor(Math.random() * ((pos.max_salary - pos.min_salary) / 1000 + 1)) * 1000;
  const hireDate = new Date(2022, Math.floor(Math.random() * 12), 1 + Math.floor(Math.random() * 27));
  const termDate = status === 'terminated' ? new Date(2024, Math.floor(Math.random() * 12), 1 + Math.floor(Math.random() * 27)) : null;
  return {
    id: `emp-${i + 1}`,
    tenant_id: 'mock-tenant',
    employee_id: `EMP-${(i + 1).toString().padStart(3, '0')}`,
    first_name: first,
    last_name: last,
    email: `${first}.${last}@example.com`.toLowerCase(),
    department_id: dept.id,
    position_id: pos.id,
    department_name: dept.name,
    position_title: pos.title,
    employment_status: status,
    employment_type: pick(types),
    salary_frequency: pick(salaryFreqs),
    basic_salary: salary,
    hire_date: hireDate.toISOString().slice(0, 10),
    termination_date: termDate ? termDate.toISOString().slice(0, 10) : null,
    two_factor_enabled: Math.random() < 0.4,
  };
});

export function mockListEmployees({ q = '', page = 1, pageSize = 20, departmentId, positionId, status, sortBy = 'employee_id', sortDir = 'asc' } = {}) {
  let rows = employees;
  if (q) {
    const qq = q.toLowerCase();
    rows = rows.filter(e => `${e.first_name} ${e.last_name}`.toLowerCase().includes(qq) || e.employee_id.toLowerCase().includes(qq));
  }
  if (departmentId) rows = rows.filter(e => e.department_id === departmentId);
  if (positionId) rows = rows.filter(e => e.position_id === positionId);
  if (status) rows = rows.filter(e => e.employment_status === status);

  // Sorting
  const dir = sortDir === 'desc' ? -1 : 1;
  rows = [...rows].sort((a, b) => {
    const av = (() => {
      switch (sortBy) {
        case 'name': return `${a.first_name || ''} ${a.last_name || ''}`.toLowerCase();
        case 'department': return (a.department_name || a.department?.name || '').toLowerCase();
        case 'position': return (a.position_title || a.position?.title || '').toLowerCase();
        case 'status': return (a.employment_status || '').toLowerCase();
        case 'employee_id':
        default: return (a.employee_id || '').toLowerCase();
      }
    })();
    const bv = (() => {
      switch (sortBy) {
        case 'name': return `${b.first_name || ''} ${b.last_name || ''}`.toLowerCase();
        case 'department': return (b.department_name || b.department?.name || '').toLowerCase();
        case 'position': return (b.position_title || b.position?.title || '').toLowerCase();
        case 'status': return (b.employment_status || '').toLowerCase();
        case 'employee_id':
        default: return (b.employee_id || '').toLowerCase();
      }
    })();
    if (av < bv) return -1 * dir; if (av > bv) return 1 * dir; return 0;
  });

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const p = Math.min(Math.max(1, page), totalPages);
  const start = (p - 1) * pageSize;
  const data = rows.slice(start, start + pageSize);
  return Promise.resolve({
    data,
    pagination: { page: p, pageSize, total, totalPages }
  });
}

export function mockCreateEmployee(payload = {}) {
  const nextIndex = employees.length + 1;
  const id = payload.id || `emp-${nextIndex}`;
  const employee_id = payload.employee_id || `EMP-${String(nextIndex).padStart(3, '0')}`;
  const dept = departments.find(d => d.id === payload.department_id);
  const pos = positions.find(p => p.id === payload.position_id);
  const now = new Date();
  const item = {
    id,
    tenant_id: 'mock-tenant',
    employee_id,
    first_name: payload.first_name || 'New',
    last_name: payload.last_name || 'Employee',
    email: payload.email || `new.employee${nextIndex}@example.com`,
    department_id: payload.department_id || dept?.id || departments[0].id,
    position_id: payload.position_id || pos?.id || positions[0].id,
    department_name: (dept || departments.find(d => d.id === (payload.department_id || departments[0].id)))?.name,
    position_title: (pos || positions.find(p => p.id === (payload.position_id || positions[0].id)))?.title,
    employment_status: payload.employment_status || 'active',
    employment_type: payload.employment_type || 'full_time',
    salary_frequency: payload.salary_frequency || 'monthly',
    basic_salary: typeof payload.basic_salary === 'number' ? payload.basic_salary : 10000,
    hire_date: payload.hire_date || now.toISOString().slice(0, 10),
    termination_date: payload.termination_date || null,
    two_factor_enabled: false,
  };
  employees.push(item);
  return Promise.resolve({ data: item });
}

export function mockUpdateEmployee(id, payload = {}) {
  const idx = employees.findIndex(e => e.id === id);
  if (idx === -1) return Promise.resolve({ data: null });
  const current = employees[idx];
  let dept = null; let pos = null;
  if (payload.department_id) dept = departments.find(d => d.id === payload.department_id);
  if (payload.position_id) pos = positions.find(p => p.id === payload.position_id);
  const updated = {
    ...current,
    ...payload,
    department_name: dept ? dept.name : current.department_name,
    position_title: pos ? pos.title : current.position_title,
  };
  employees[idx] = updated;
  return Promise.resolve({ data: updated });
}

export function mockGetEmployee(id) {
  const e = employees.find(x => x.id === id);
  if (!e) return Promise.resolve({ data: null });
  const department = departments.find(d => d.id === e.department_id);
  const position = positions.find(p => p.id === e.position_id);
  const details = {
    ...e,
    department,
    position,
  };
  return Promise.resolve({ data: details });
}

export { departments, positions, employees, statuses };
