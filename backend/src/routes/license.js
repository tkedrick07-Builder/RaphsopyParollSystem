const express = require('express');

const router = express.Router();

// license routes - to be implemented
router.get('/', (req, res) => {
  res.status(200).json({ message: 'license routes - coming soon' });
});

module.exports = router;
