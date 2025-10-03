const { getRedisConnection, QUEUES } = require('./connection');
const { logger } = require('../utils/logger');

// Allow disabling queues in environments without Redis
const useQueues = (process.env.USE_QUEUES || '').toLowerCase() === 'true';

let connection = null;
let payrollQueue = null;
let payrollQueueEvents = { on: () => {}, off: () => {} };

if (useQueues) {
  // Lazy-require bullmq only if queues are enabled
  // eslint-disable-next-line global-require
  const { Queue, QueueEvents } = require('bullmq');
  connection = getRedisConnection();
  payrollQueue = new Queue(QUEUES.PAYROLL, {
    connection,
    defaultJobOptions: {
      attempts: 1,
      removeOnComplete: { age: 3600, count: 1000 },
      removeOnFail: false,
    },
  });
  payrollQueueEvents = new QueueEvents(QUEUES.PAYROLL, { connection });
}

async function addPayrollRunJob(data, opts = {}) {
  const { tenantId, year, month } = data;
  const jobId = opts.jobId || `run:${tenantId}:${year}:${month}`;

  if (!useQueues) {
    // Return a stub job object for environments without Redis
    logger.info('QUEUES_DISABLED_ENQUEUE_STUB', {
      jobId, tenantId, year, month,
    });
    return {
      id: jobId,
      data,
      getState: async () => 'waiting',
      getProgress: async () => 0,
      returnvalue: null,
    };
  }

  // If job already exists, return it instead of enqueuing
  const existing = await payrollQueue.getJob(jobId);
  if (existing) {
    logger.info('PAYROLL_JOB_EXISTS', {
      jobId, tenantId, year, month, state: await existing.getState(),
    });
    return existing;
  }
  const job = await payrollQueue.add('run', data, { ...opts, jobId });
  logger.info('ENQUEUE_PAYROLL_RUN', {
    jobId: job.id, tenantId: data?.tenantId, year: data?.year, month: data?.month,
  });
  return job;
}

async function getJob(jobId) {
  if (!useQueues) {
    return {
      id: jobId, getState: async () => 'waiting', getProgress: async () => 0, returnvalue: null,
    };
  }
  return payrollQueue.getJob(jobId);
}

module.exports = {
  connection,
  payrollQueue,
  payrollQueueEvents,
  addPayrollRunJob,
  getJob,
};
