const express = require('express');
const router = express.Router();

// payroll routes - to be implemented
router.get('/', (req, res) => {
  res.status(200).json({ message: 'payroll routes - coming soon' });
});

module.exports = router;
