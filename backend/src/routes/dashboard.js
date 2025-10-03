const express = require('express');

const router = express.Router();

// dashboard routes - to be implemented
router.get('/', (req, res) => {
  res.status(200).json({ message: 'dashboard routes - coming soon' });
});

module.exports = router;
