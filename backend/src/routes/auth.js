/**
 * Authentication routes for Rapsody Payroll System
 * Handles login, registration, and token management
 */

const express = require('express');
const router = express.Router();

// Auth routes will be implemented in next step
router.post('/login', (req, res) => {
  res.status(200).json({ message: 'Auth routes - coming soon' });
});

module.exports = router;
