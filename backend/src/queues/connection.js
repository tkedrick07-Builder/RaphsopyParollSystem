const getRedisConnection = () => {
  const url = process.env.REDIS_URL;
  if (url && url.trim().length > 0) {
    return { url };
  }
  const host = process.env.REDIS_HOST || '127.0.0.1';
  const port = Number(process.env.REDIS_PORT || 6379);
  const db = Number(process.env.REDIS_DB || 0);
  const password = process.env.REDIS_PASSWORD || undefined;
  return {
    host, port, db, password,
  };
};

module.exports = {
  getRedisConnection,
  QUEUES: {
    PAYROLL: 'payroll-run',
  },
};
