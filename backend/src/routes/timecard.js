const express = require('express');

const router = express.Router();

// timecard routes - to be implemented
router.get('/', (req, res) => {
  res.status(200).json({ message: 'timecard routes - coming soon' });
});

module.exports = router;
