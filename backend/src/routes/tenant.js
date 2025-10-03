const express = require('express');

const router = express.Router();

// tenant routes - to be implemented
router.get('/', (req, res) => {
  res.status(200).json({ message: 'tenant routes - coming soon' });
});

module.exports = router;
