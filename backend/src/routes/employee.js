const express = require('express');
const router = express.Router();

// employee routes - to be implemented
router.get('/', (req, res) => {
  res.status(200).json({ message: 'employee routes - coming soon' });
});

module.exports = router;
