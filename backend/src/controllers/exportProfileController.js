const { asyncHandler } = require('../middleware/errorHandler');

class ExportProfileService {
  constructor(db) {
    this.db = db;
  }

  async list({
    category, format_key, page = 1, pageSize = 50,
  } = {}) {
    let q = this.db('export_profiles');
    if (category) q = q.where({ category });
    if (format_key) q = q.where({ format_key });
    const p = Math.max(1, Number(page) || 1);
    const ps = Math.min(200, Math.max(1, Number(pageSize) || 50));
    const [{ count }] = await q.clone().count('*');
    const total = Number(count);
    const rows = await q.orderBy('updated_at', 'desc').limit(ps).offset((p - 1) * ps);
    return {
      results: rows, total, page: p, pageSize: ps, totalPages: Math.max(1, Math.ceil(total / ps)),
    };
  }

  async get(id) { return this.db('export_profiles').where({ id }).first(); }

  async create(payload) {
    const row = {
      category: payload.category,
      format_key: payload.format_key,
      delimiter: payload.delimiter || 'csv',
      columns: payload.columns || [],
      validation: payload.validation || null,
      created_at: new Date(),
      updated_at: new Date(),
    };
    const [created] = await this.db('export_profiles').insert(row).returning('*');
    return created;
  }

  async update(id, patch) {
    const row = {
      ...(patch.category ? { category: patch.category } : {}),
      ...(patch.format_key ? { format_key: patch.format_key } : {}),
      ...(patch.delimiter ? { delimiter: patch.delimiter } : {}),
      ...(patch.columns ? { columns: patch.columns } : {}),
      ...(patch.validation ? { validation: patch.validation } : {}),
      updated_at: new Date(),
    };
    const [updated] = await this.db('export_profiles').where({ id }).update(row).returning('*');
    return updated;
  }

  async remove(id) { await this.db('export_profiles').where({ id }).del(); return { id, deleted: true }; }
}

exports.listExportProfiles = (req, res, next) => asyncHandler(async () => {
  const svc = new ExportProfileService(req.tenantDb);
  const data = await svc.list(req.query || {});
  res.status(200).json({ data });
})(req, res, next);

exports.createExportProfile = (req, res, next) => asyncHandler(async () => {
  const svc = new ExportProfileService(req.tenantDb);
  const created = await svc.create(req.body || {});
  res.status(201).json({ data: created });
})(req, res, next);

exports.updateExportProfile = (req, res, next) => asyncHandler(async () => {
  const svc = new ExportProfileService(req.tenantDb);
  const updated = await svc.update(req.params.id, req.body || {});
  res.status(200).json({ data: updated });
})(req, res, next);

exports.deleteExportProfile = (req, res, next) => asyncHandler(async () => {
  const svc = new ExportProfileService(req.tenantDb);
  const result = await svc.remove(req.params.id);
  res.status(200).json({ data: result });
})(req, res, next);
