// Shared test helpers for mocking Knex-like query builders and function-like DBs

function createMockQueryBuilder() {
  const qb = {
    // chainable methods
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    whereIn: jest.fn().mockReturnThis(),
    whereNull: jest.fn().mockReturnThis(),
    whereNotNull: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    offset: jest.fn().mockReturnThis(),
    first: jest.fn().mockResolvedValue(undefined),

    // write methods
    insert: jest.fn(function insert(data) {
      this._lastData = data;
      return this; // allow .returning
    }),
    update: jest.fn(function update(data) {
      this._lastData = data;
      return this; // allow .returning
    }),
    delete: jest.fn().mockReturnThis(),
    del: jest.fn().mockReturnThis(),

    // returning resolves last write rows
    returning: jest.fn(function returning() {
      // resolve to last known rows if test prepared them, or echo last data
      const rows = this._lastReturnRows ?? (this._lastData ? [this._lastData] : []);
      return Promise.resolve(rows);
    }),

    // helpers/state for tests
    _table: undefined,
    _lastReturnRows: undefined,
    _lastData: undefined,
  };
  return qb;
}

function createFunctionLikeDb(tableMap = {}) {
  // function-like db that returns a builder per-table
  const fn = (table) => {
    const qb = tableMap[table] || createMockQueryBuilder();
    qb._table = table;
    return qb;
  };
  // also allow chaining directly (db.select() style) without table context
  const baseQb = createMockQueryBuilder();
  Object.assign(fn, baseQb);
  return fn;
}

module.exports = {
  createMockQueryBuilder,
  createFunctionLikeDb,
};

