const express = require('express');

const router = express.Router();

// report routes - to be implemented
router.get('/', (req, res) => {
  res.status(200).json({ message: 'report routes - coming soon' });
});

module.exports = router;
