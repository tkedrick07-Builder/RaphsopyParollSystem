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

export function mockListEmployees({ q = '', page = 1, pageSize = 20, departmentId, positionId, status } = {}) {
  let rows = employees;
  if (q) {
    const qq = q.toLowerCase();
    rows = rows.filter(e => `${e.first_name} ${e.last_name}`.toLowerCase().includes(qq) || e.employee_id.toLowerCase().includes(qq));
  }
  if (departmentId) rows = rows.filter(e => e.department_id === departmentId);
  if (positionId) rows = rows.filter(e => e.position_id === positionId);
  if (status) rows = rows.filter(e => e.employment_status === status);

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
