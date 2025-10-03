require('dotenv').config();
const { Worker } = require('bullmq');
const { getRedisConnection, QUEUES } = require('../queues/connection');
const PayrollRunService = require('../services/payrollRunService');
const { getTenantDb } = require('../config/database');
const { logger, performanceLog } = require('../utils/logger');

const connection = getRedisConnection();

async function processor(job) {
  const start = Date.now();
  const {
    tenantId, year, month, employeeIds = [], options = {}, requestedBy = null,
  } = job.data || {};

  if (!tenantId || !year || !month) {
    throw new Error('Missing required job data: tenantId, year, month');
  }

  await job.updateProgress(5);
  const tenantDb = getTenantDb(tenantId);

  const user = requestedBy ? { id: requestedBy } : null;
  const service = new PayrollRunService(tenantDb, tenantId, user);

  await job.updateProgress(10);
  const result = await service.runPayroll({
    year, month, employeeIds, options,
  });
  await job.updateProgress(100);

  performanceLog('PAYROLL_RUN_ASYNC', Date.now() - start, {
    tenantId, year, month, count: result?.totals?.count || 0,
  });
  logger.info('PAYROLL_ASYNC_COMPLETED', {
    jobId: job.id, tenantId, runId: result?.runId, year, month,
  });

  return {
    runId: result.runId, totals: result.totals, period: result.period, finalized: options?.finalize === true,
  };
}

function startWorker() {
  const worker = new Worker(QUEUES.PAYROLL, processor, { connection });

  worker.on('completed', (job, returnvalue) => {
    logger.info('PAYROLL_JOB_COMPLETED', { jobId: job.id, runId: returnvalue?.runId });
  });
  worker.on('failed', (job, err) => {
    logger.error('PAYROLL_JOB_FAILED', { jobId: job?.id, error: err?.message });
  });

  logger.info('✅ Payroll worker started');
}

if (process.env.BULLMQ_WORKER_ENABLED === 'true') {
  startWorker();
} else {
  // If launched via npm script, start regardless of env flag
  if (require.main === module) {
    startWorker();
  }
}
