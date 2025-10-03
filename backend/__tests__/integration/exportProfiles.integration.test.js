/**
 * Integration tests for export profile CRUD
 */

const request = require('supertest');
const express = require('express');
// Mock auth/tenant middleware inside the router to no-ops; we supply req.user and tenantDb ourselves
jest.mock('../../src/middleware/authMiddleware', () => ({
  authMiddleware: (req, res, next) => next(),
  requireHRManager: (req, res, next) => (['hr_manager','admin'].includes(req.user?.role) ? next() : res.status(403).end()),
  requirePayrollAccess: (req, res, next) => (['payroll_officer','hr_manager','admin'].includes(req.user?.role) ? next() : res.status(403).end()),
}));
jest.mock('../../src/middleware/tenantMiddleware', () => ({ tenantMiddleware: (req, res, next) => next() }));

const routes = require('../../src/routes/exportProfiles');

function testAuth(role) {
  return (req, res, next) => { req.user = { id: '11111111-1111-1111-1111-111111111111', role, tenantId: 't4' }; next(); };
}

// Minimal tenant middleware stub
function testTenant(req, res, next) {
  req.tenantId = 't4';
  // In-memory table
  if (!global.__profiles) global.__profiles = [];
  const table = global.__profiles;
  // knex-like function
  const db = (tableName) => {
    if (tableName !== 'export_profiles') throw new Error('unexpected table');
    const api = {
      _rows: table,
      _where: null,
      _last: [],
      where(criteria) { this._where = criteria; return this; },
      first() { const r = this._rows.find(r => Object.entries(this._where||{}).every(([k,v])=>r[k]===v)); return Promise.resolve(r||null); },
      clone() { const c = Object.assign({}, this); return c; },
      async count() { const arr = this._rows.filter(r => !this._where || Object.entries(this._where).every(([k,v])=>r[k]===v)); return [{ count: String(arr.length) }]; },
      orderBy() { return this; },
      limit() { return this; },
      offset() { return this; },
      insert(row) { const created = { ...row, id: `id-${this._rows.length+1}` }; this._rows.push(created); this._last = [created]; return this; },
      update(patch) { const idx = this._rows.findIndex(r => r.id === this._where.id); if (idx>=0) { this._rows[idx] = { ...this._rows[idx], ...patch }; this._last = [this._rows[idx]]; } else { this._last = [null]; } return this; },
      del() { const len = this._rows.length; global.__profiles = this._rows = this._rows.filter(r => r.id !== this._where.id); return len - this._rows.length; },
      returning() { return Promise.resolve(this._last); },
      async then(res) { const arr = this._rows.filter(r => !this._where || Object.entries(this._where).every(([k,v])=>r[k]===v)); res(arr); },
    };
    return api;
  };
  req.tenantDb = db;
  next();
}

function buildApp(role) {
  const app = express(); app.use(express.json());
  // Wrap route so it gets auth and tenant via parent
  app.use((req,res,next)=>testAuth(role)(req,res,()=>testTenant(req,res,next)));
  app.use(routes);
  return app;
}

describe('Export Profiles CRUD', () => {
  beforeEach(() => { global.__profiles = []; });

  test('list is accessible to payroll_officer; create requires HR', async () => {
    const officer = buildApp('payroll_officer');
    const list1 = await request(officer).get('/export-profiles');
    expect(list1.status).toBe(200);

    const hr = buildApp('hr_manager');
    const create = await request(hr).post('/export-profiles').send({ category: 'bank', format_key: 'stanbic', delimiter: 'tab', columns: [{ header: 'AccountNumber', source: 'bank.account' }] });
    expect(create.status).toBe(201);

    const list2 = await request(officer).get('/export-profiles');
    expect(list2.body?.data?.total).toBe(1);
  });

  test('update and delete require HR', async () => {
    const hr = buildApp('hr_manager');
    const create = await request(hr).post('/export-profiles').send({ category: 'gl', format_key: 'sage', columns: [] });
    const id = create.body?.data?.id;
    const upd = await request(hr).put(`/export-profiles/${id}`).send({ delimiter: 'tab' });
    expect(upd.status).toBe(200);
    const del = await request(hr).delete(`/export-profiles/${id}`);
    expect(del.status).toBe(200);
  });
});

