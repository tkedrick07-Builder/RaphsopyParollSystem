const { asyncHandler } = require('../middleware/errorHandler');
const { getJob, payrollQueueEvents } = require('../queues/payrollQueue');
const authService = require('../services/authService');

// GET /api/jobs/:id
exports.getJobStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const job = await getJob(id);
  if (!job) return res.status(404).json({ message: 'Job not found' });
  const state = await job.getState();
  const progress = await job.getProgress();
  const returnvalue = job.returnvalue || null;
  res.status(200).json({
    data: {
      id: job.id,
      status: state,
      progress: typeof progress === 'number' ? progress : 0,
      runId: returnvalue?.runId || null,
      result: returnvalue || null,
    },
  });
});

// POST /api/jobs/:id/stream-token
exports.getStreamToken = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const job = await getJob(id);
  if (!job) return res.status(404).json({ message: 'Job not found' });
  const token = authService.generateStreamToken(req.user, req.tenantId || req.user?.tenantId, id, '2m');
  res.status(200).json({ data: { token } });
});

// POST /api/jobs/:id/cancel
exports.cancelJob = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const job = await getJob(id);
  if (!job) return res.status(404).json({ message: 'Job not found' });
  const state = await job.getState();
  if (state === 'waiting' || state === 'delayed') {
    await job.remove();
    return res.status(200).json({ data: { id, cancelled: true } });
  }
  return res.status(409).json({ message: `Cannot cancel job in state: ${state}` });
});

// GET /api/jobs/:id/stream (SSE)
exports.streamJob = asyncHandler(async (req, res) => {
  const { id } = req.params;
  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const send = (event, data) => {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  // Send initial snapshot
  try {
    const job = await getJob(id);
    if (!job) {
      send('error', { message: 'Job not found' });
      return res.end();
    }
    const state = await job.getState();
    const progress = await job.getProgress();
    send('snapshot', { id, status: state, progress: typeof progress === 'number' ? progress : 0 });
  } catch (e) {
    send('error', { message: 'Failed to load job' });
    return res.end();
  }

  // Keepalive pings and max stream age to encourage token refresh
  const pingMs = Number(process.env.SSE_PING_MS || 25000);
  const maxMs = Number(process.env.SSE_MAX_AGE_MS || 110000);
  const pingTimer = setInterval(() => {
    try { send('ping', { t: Date.now() }); } catch (_) { /* noop */ }
  }, pingMs);
  const endTimer = setTimeout(() => {
    try { send('end', { reason: 'refresh' }); } catch (_) { /* noop */ }
    cleanup();
    res.end();
  }, maxMs);

  const onProgress = async ({ jobId, data }) => {
    if (String(jobId) !== String(id)) return;
    try {
      const job = await getJob(id);
      const progress = await job.getProgress();
      send('progress', { id, progress: typeof progress === 'number' ? progress : 0 });
    } catch (_) {}
  };
  const onCompleted = async ({ jobId, returnvalue }) => {
    if (String(jobId) !== String(id)) return;
    send('completed', { id, result: returnvalue });
    cleanup();
    res.end();
  };
  const onFailed = async ({ jobId, failedReason }) => {
    if (String(jobId) !== String(id)) return;
    send('failed', { id, error: failedReason });
    cleanup();
    res.end();
  };

  const cleanup = () => {
    clearInterval(pingTimer);
    clearTimeout(endTimer);
    payrollQueueEvents.off('progress', onProgress);
    payrollQueueEvents.off('completed', onCompleted);
    payrollQueueEvents.off('failed', onFailed);
  };

  payrollQueueEvents.on('progress', onProgress);
  payrollQueueEvents.on('completed', onCompleted);
  payrollQueueEvents.on('failed', onFailed);

  // Cleanup on client disconnect
  req.on('close', () => {
    cleanup();
  });
});
