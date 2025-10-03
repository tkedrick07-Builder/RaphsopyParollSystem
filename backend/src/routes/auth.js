/**
 * Authentication routes for Rapsody Payroll System
 * Handles login, registration, and token management
 *
 * @author Rapsody Systems
 */

const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { authMiddleware, authRateLimit, requireHRManager } = require('../middleware/authMiddleware');
const { tenantMiddleware } = require('../middleware/tenantMiddleware');
const { asyncHandler } = require('../middleware/errorHandler');
const { validate } = require('../middleware/validationMiddleware');

const router = express.Router();

// Validation middleware
const loginValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .isLength({ min: 1 })
    .withMessage('Password is required'),
  body('tenantId')
    .isLength({ min: 3, max: 50 })
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Valid tenant ID is required'),
  body('twoFactorToken')
    .optional()
    .isLength({ min: 6, max: 6 })
    .isNumeric()
    .withMessage('2FA token must be 6 digits'),
];

const registerValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must be at least 8 characters with uppercase, lowercase, number and special character'),
  body('firstName')
    .isLength({ min: 2, max: 50 })
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage('First name must be 2-50 characters and contain only letters'),
  body('lastName')
    .isLength({ min: 2, max: 50 })
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage('Last name must be 2-50 characters and contain only letters'),
  body('role')
    .optional()
    .isIn(['admin', 'hr_manager', 'payroll_officer', 'supervisor', 'employee'])
    .withMessage('Invalid role'),
  body('employeeId')
    .optional()
    .isLength({ min: 3, max: 20 })
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Employee ID must be 3-20 characters and alphanumeric'),
];

const profileUpdateValidation = [
  body('firstName')
    .optional({ checkFalsy: true, nullable: true })
    .trim()
    .isLength({ min: 2, max: 50 })
    .matches(/^[\p{L}\s'.-]+$/u)
    .withMessage("First name must be 2-50 characters and may include letters (incl. accented), spaces, hyphens (-), apostrophes ('), or periods (.)"),
  body('lastName')
    .optional({ checkFalsy: true, nullable: true })
    .trim()
    .isLength({ min: 2, max: 50 })
    .matches(/^[\p{L}\s'.-]+$/u)
    .withMessage("Last name must be 2-50 characters and may include letters (incl. accented), spaces, hyphens (-), apostrophes ('), or periods (.)"),
  body('phone')
    .optional({ checkFalsy: true, nullable: true })
    .trim()
    // Accept common local formats (leading 0) and international (+), allowing spaces/dashes/parentheses
    .matches(/^\+?[0-9][0-9\s\-()]{6,19}$/)
    .withMessage('Invalid phone number format'),
  body('currentPassword')
    .if(body('newPassword').exists({ checkFalsy: true }))
    .isLength({ min: 1 })
    .withMessage('Current password is required when changing password'),
  body('newPassword')
    .optional()
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('New password must meet security requirements'),
];

// Public routes (no authentication required)
router.post(
  '/login',
  authRateLimit(5, 15 * 60 * 1000), // 5 attempts per 15 minutes
  loginValidation,
  validate,
  asyncHandler(authController.login),
);

router.post(
  '/refresh',
  authRateLimit(10, 15 * 60 * 1000), // 10 attempts per 15 minutes
  body('refreshToken').isLength({ min: 1 }).withMessage('Refresh token is required'),
  validate,
  asyncHandler(authController.refreshToken),
);

// Protected routes (authentication required)
router.use(authMiddleware); // All routes below require authentication
router.use(tenantMiddleware); // All routes below require tenant context

// User profile routes
router.get('/profile', asyncHandler(authController.getProfile));
router.put(
  '/profile',
  profileUpdateValidation,
  validate,
  asyncHandler(authController.updateProfile),
);

// Logout
router.post('/logout', asyncHandler(authController.logout));

// 2FA routes
router.post('/2fa/setup', asyncHandler(authController.setup2FA));
router.post(
  '/2fa/verify',
  body('token')
    .isLength({ min: 6, max: 6 })
    .isNumeric()
    .withMessage('2FA token must be 6 digits'),
  validate,
  asyncHandler(authController.verify2FA),
);
router.post(
  '/2fa/disable',
  body('password').isLength({ min: 1 }).withMessage('Password is required'),
  body('token')
    .optional()
    .isLength({ min: 6, max: 6 })
    .isNumeric()
    .withMessage('2FA token must be 6 digits'),
  validate,
  asyncHandler(authController.disable2FA),
);

// User management routes (admin/HR only)
router.post(
  '/register',
  requireHRManager,
  registerValidation,
  validate,
  asyncHandler(authController.register),
);

// Password reset routes (to be implemented)
// router.post('/password/forgot', forgotPasswordValidation, validate, asyncHandler(authController.forgotPassword));
// router.post('/password/reset', resetPasswordValidation, validate, asyncHandler(authController.resetPassword));

module.exports = router;
