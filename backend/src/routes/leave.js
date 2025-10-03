const express = require('express');

const router = express.Router();

// leave routes - to be implemented
router.get('/', (req, res) => {
  res.status(200).json({ message: 'leave routes - coming soon' });
});

module.exports = router;
