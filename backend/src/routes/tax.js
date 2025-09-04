const express = require('express');
const router = express.Router();

// tax routes - to be implemented
router.get('/', (req, res) => {
  res.status(200).json({ message: 'tax routes - coming soon' });
});

module.exports = router;
