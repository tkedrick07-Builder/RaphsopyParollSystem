const express = require('express');
const { authMiddleware, requirePayrollAccess, authOrStreamMiddleware } = require('../middleware/authMiddleware');
const {
  getJobStatus, cancelJob, streamJob, getStreamToken,
} = require('../controllers/jobsController');

const router = express.Router();

// SSE stream route: accept stream tokens
router.get('/:id/stream', authOrStreamMiddleware, requirePayrollAccess, streamJob);

// Require auth for other job routes
router.use(authMiddleware);

router.get('/:id', requirePayrollAccess, getJobStatus);
router.post('/:id/cancel', requirePayrollAccess, cancelJob);
router.post('/:id/stream-token', requirePayrollAccess, getStreamToken);

module.exports = router;
