/**
 * Authentication Controller for Rapsody Payroll System
 * Handles login, registration, password reset, and 2FA operations
 *
 * @author Rapsody Systems
 */

const moment = require('moment');
const authService = require('../services/authService');
const { getTenantDb } = require('../config/database');
const {
  AuthenticationError,
  ValidationError,
  AuthorizationError,
} = require('../middleware/errorHandler');
const {
  auditLog, securityLog, info, error,
} = require('../utils/logger');

/**
 * User login
 * Authenticates user credentials and returns JWT tokens
 */
const login = async (req, res, next) => {
  try {
    const {
      email, password, tenantId, twoFactorToken,
    } = req.body;

    // Validate required fields
    if (!email || !password || !tenantId) {
      throw new ValidationError('Email, password, and tenant ID are required');
    }

    // Get main database for tenant lookup
    const mainDb = require('../config/database').db;

    // Verify tenant exists and is active (lookup by slug)
    const tenant = await mainDb('tenants')
      .where({ slug: tenantId, status: 'active' })
      .first();

    if (!tenant) {
      authService.logAuthEvent('INVALID_TENANT', null, {
        email,
        tenantId,
        ip: req.ip,
      }, req);
      throw new AuthenticationError('Invalid tenant or tenant is inactive');
    }

    // Get tenant database (use the actual tenant UUID, not the slug)
    const tenantDb = getTenantDb(tenant.id);

    // Find user by email
    const user = await tenantDb('users')
      .where({ email: email.toLowerCase(), is_active: true })
      .first();

    if (!user) {
      authService.logAuthEvent('USER_NOT_FOUND', null, {
        email,
        tenantId,
        ip: req.ip,
      }, req);
      throw new AuthenticationError('Invalid email or password');
    }

    // Check if account is locked
    if (user.locked_until && new Date() < user.locked_until) {
      authService.logAuthEvent('ACCOUNT_LOCKED', user, {
        lockedUntil: user.locked_until,
        ip: req.ip,
      }, req);
      throw new AuthenticationError('Account is locked. Please try again later.');
    }

    // Validate password
    const isPasswordValid = await authService.validatePassword(password, user.password_hash);

    if (!isPasswordValid) {
      // Increment failed login attempts
      const failedAttempts = (user.failed_login_attempts || 0) + 1;
      const maxAttempts = 5;

      const updateData = {
        failed_login_attempts: failedAttempts,
      };

      // Lock account after max attempts
      if (failedAttempts >= maxAttempts) {
        updateData.locked_until = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
      }

      await tenantDb('users')
        .where({ id: user.id })
        .update(updateData);

      authService.logAuthEvent('FAILED_LOGIN', user, {
        failedAttempts,
        ip: req.ip,
        isLocked: failedAttempts >= maxAttempts,
      }, req);

      throw new AuthenticationError('Invalid email or password');
    }

    // Check 2FA if enabled
    if (user.two_factor_enabled) {
      if (!twoFactorToken) {
        throw new ValidationError('Two-factor authentication token required');
      }

      const is2FAValid = authService.validate2FAToken(
        twoFactorToken,
        user.two_factor_secret,
      );

      if (!is2FAValid) {
        authService.logAuthEvent('INVALID_2FA', user, {
          ip: req.ip,
        }, req);
        throw new AuthenticationError('Invalid two-factor authentication token');
      }
    }

    // Successful login - reset failed attempts and update last login
    await tenantDb('users')
      .where({ id: user.id })
      .update({
        failed_login_attempts: 0,
        locked_until: null,
        last_login: new Date(),
      });

    // Generate tokens
    const accessToken = authService.generateAccessToken(user, tenant);
    const refreshToken = authService.generateRefreshToken(user);

    // Log successful login
    authService.logAuthEvent('SUCCESSFUL_LOGIN', user, {
      tenantId,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
    }, req);

    // Return user data and tokens (exclude sensitive data)
    const userData = {
      id: user.id,
      email: user.email,
      role: user.role,
      tenantId: tenant.id,  // Use actual tenant UUID for subsequent API calls
      lastLogin: user.last_login,
      twoFactorEnabled: user.two_factor_enabled,
    };

    res.json({
      status: 'success',
      data: {
        user: userData,
        tokens: {
          accessToken,
          refreshToken,
          expiresIn: authService.calculateTokenExpiry(),
        },
        tenant: {
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * User registration
 * Creates new user account (admin or HR manager only)
 */
const register = async (req, res, next) => {
  try {
    const {
      email,
      password,
      role = 'employee',
      employeeId,
      firstName,
      lastName,
    } = req.body;

    // Validate required fields
    if (!email || !password || !firstName || !lastName) {
      throw new ValidationError('Email, password, first name, and last name are required');
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new ValidationError('Invalid email format');
    }

    // Validate password strength
    if (password.length < 8) {
      throw new ValidationError('Password must be at least 8 characters long');
    }

    const { tenantDb } = req;
    const { tenantId } = req;

    // Check if email already exists
    const existingUser = await tenantDb('users')
      .where({ email: email.toLowerCase() })
      .first();

    if (existingUser) {
      throw new ValidationError('Email already exists');
    }

    // Check if employee ID already exists (if provided)
    if (employeeId) {
      const existingEmployee = await tenantDb('users')
        .where({ employee_id: employeeId })
        .first();

      if (existingEmployee) {
        throw new ValidationError('Employee ID already exists');
      }
    }

    // Hash password
    const passwordHash = await authService.hashPassword(password);

    // Create user
    const [newUser] = await tenantDb('users')
      .insert({
        email: email.toLowerCase(),
        password_hash: passwordHash,
        role,
        employee_id: employeeId,
        is_active: true,
        password_changed_at: new Date(),
      })
      .returning('*');

    // Create corresponding employee record if needed
    if (employeeId && (role === 'employee' || role === 'supervisor')) {
      await tenantDb('employees').insert({
        employee_number: employeeId,
        user_id: newUser.id,
        first_name: firstName,
        last_name: lastName,
        email_work: email.toLowerCase(),
        hire_date: new Date(),
        basic_salary: 0, // To be set later
        is_active: true,
        created_by: req.user?.id,
      });
    }

    // Log user creation
    authService.logAuthEvent('USER_CREATED', req.user, {
      newUserId: newUser.id,
      newUserEmail: email,
      newUserRole: role,
      tenantId,
      ip: req.ip,
    }, req);

    // Return user data (exclude sensitive information)
    res.status(201).json({
      status: 'success',
      data: {
        user: {
          id: newUser.id,
          email: newUser.email,
          role: newUser.role,
          employeeId: newUser.employee_id,
          isActive: newUser.is_active,
          createdAt: newUser.created_at,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Refresh access token
 * Uses refresh token to generate new access token
 */
const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      throw new ValidationError('Refresh token is required');
    }

    // Validate refresh token
    const decoded = authService.validateToken(refreshToken, 'refresh');

    // Get user from database to ensure they still exist and are active
    const tenantDb = getTenantDb(decoded.tenantId || req.tenantId);
    const user = await tenantDb('users')
      .where({ id: decoded.userId, is_active: true })
      .first();

    if (!user) {
      throw new AuthenticationError('User not found or inactive');
    }

    // Get tenant info
    const mainDb = require('../config/database').db;
    const tenant = await mainDb('tenants')
      .where({ id: decoded.tenantId || req.tenantId, status: 'active' })
      .first();

    if (!tenant) {
      throw new AuthenticationError('Tenant not found or inactive');
    }

    // Generate new access token
    const newAccessToken = authService.generateAccessToken(user, tenant);

    authService.logAuthEvent('TOKEN_REFRESHED', user, {
      ip: req.ip,
    }, req);

    res.json({
      status: 'success',
      data: {
        accessToken: newAccessToken,
        expiresIn: authService.calculateTokenExpiry(),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Logout user
 * Invalidates refresh token (in a full implementation, we'd maintain a blacklist)
 */
const logout = async (req, res, next) => {
  try {
    authService.logAuthEvent('USER_LOGOUT', req.user, {
      ip: req.ip,
    }, req);

    // In a full implementation, we would:
    // 1. Add the refresh token to a blacklist
    // 2. Clear any server-side session data
    // 3. Notify other devices (if multi-device support exists)

    res.json({
      status: 'success',
      message: 'Logged out successfully',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get current user profile
 * Returns current user's profile information
 */
const getProfile = async (req, res, next) => {
  try {
    const { tenantDb } = req;

    // Get user with employee details if available
    const user = await tenantDb('users')
      .leftJoin('employees', 'users.id', 'employees.user_id')
      .select(
        'users.id',
        'users.email',
        'users.role',
        // employees table holds employee identifiers
        tenantDb.ref('employees.employee_id').as('employee_id'),
        'users.last_login',
        'users.two_factor_enabled',
        'users.created_at',
        'employees.first_name',
        'employees.last_name',
        'employees.phone_primary',
        // use users.avatar_url as profile image source
        tenantDb.ref('users.avatar_url').as('profile_image_url'),
      )
      .where('users.id', req.user.id)
      .first();

    if (!user) {
      throw new AuthenticationError('User not found');
    }

    res.json({
      status: 'success',
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Update user profile
 * Updates current user's profile information
 */
const updateProfile = async (req, res, next) => {
  try {
    const {
      firstName, lastName, phone, currentPassword, newPassword,
    } = req.body;
    const { tenantDb } = req;

    // If changing password, validate current password
    if (newPassword) {
      if (!currentPassword) {
        throw new ValidationError('Current password is required to set new password');
      }

      const user = await tenantDb('users')
        .where({ id: req.user.id })
        .first();

      const isCurrentPasswordValid = await authService.validatePassword(
        currentPassword,
        user.password_hash,
      );

      if (!isCurrentPasswordValid) {
        throw new AuthenticationError('Current password is incorrect');
      }

      // Hash new password
      const newPasswordHash = await authService.hashPassword(newPassword);

      await tenantDb('users')
        .where({ id: req.user.id })
        .update({
          password_hash: newPasswordHash,
          password_changed_at: new Date(),
        });

      authService.logAuthEvent('PASSWORD_CHANGED', req.user, {
        ip: req.ip,
      }, req);
    }

    // Update employee details if provided
    if (firstName || lastName || phone) {
      await tenantDb('employees')
        .where({ user_id: req.user.id })
        .update({
          first_name: firstName,
          last_name: lastName,
          phone_primary: phone,
          updated_at: new Date(),
        });

      authService.logAuthEvent('PROFILE_UPDATED', req.user, {
        updatedFields: { firstName, lastName, phone },
        ip: req.ip,
      }, req);
    }

    res.json({
      status: 'success',
      message: 'Profile updated successfully',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Setup 2FA
 * Generate 2FA secret and QR code for user
 */
const setup2FA = async (req, res, next) => {
  try {
    const { tenantDb } = req;

    // Get tenant name for QR code label
    const mainDb = require('../config/database').db;
    const tenant = await mainDb('tenants')
      .where({ id: req.tenantId })
      .first();

    // Generate 2FA secret
    const twoFASetup = authService.generate2FASecret(
      req.user.email,
      tenant?.name || 'Rapsody Payroll',
    );

    // Generate QR code
    const qrCodeDataUrl = await authService.generate2FAQRCode(twoFASetup.otpauthUrl);

    // Store secret temporarily (user needs to verify before it's permanently enabled)
    await tenantDb('users')
      .where({ id: req.user.id })
      .update({
        two_factor_secret: twoFASetup.secret,
        // Don't enable 2FA yet - wait for verification
      });

    res.json({
      status: 'success',
      data: {
        secret: twoFASetup.secret,
        qrCode: qrCodeDataUrl,
        backupCodes: [], // TODO: Generate backup codes
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Verify and enable 2FA
 * Verify 2FA token and enable 2FA for user
 */
const verify2FA = async (req, res, next) => {
  try {
    const { token } = req.body;

    if (!token) {
      throw new ValidationError('2FA token is required');
    }

    const { tenantDb } = req;

    const user = await tenantDb('users')
      .where({ id: req.user.id })
      .first();

    if (!user.two_factor_secret) {
      throw new ValidationError('2FA setup not initiated. Please setup 2FA first.');
    }

    // Verify token
    const isValid = authService.validate2FAToken(token, user.two_factor_secret);

    if (!isValid) {
      throw new ValidationError('Invalid 2FA token');
    }

    // Enable 2FA
    await tenantDb('users')
      .where({ id: req.user.id })
      .update({ two_factor_enabled: true });

    authService.logAuthEvent('2FA_ENABLED', req.user, {
      ip: req.ip,
    }, req);

    res.json({
      status: 'success',
      message: '2FA enabled successfully',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Disable 2FA
 * Disable two-factor authentication for user
 */
const disable2FA = async (req, res, next) => {
  try {
    const { password, token } = req.body;

    if (!password) {
      throw new ValidationError('Password is required to disable 2FA');
    }

    const { tenantDb } = req;

    const user = await tenantDb('users')
      .where({ id: req.user.id })
      .first();

    // Verify password
    const isPasswordValid = await authService.validatePassword(password, user.password_hash);

    if (!isPasswordValid) {
      throw new AuthenticationError('Invalid password');
    }

    // If 2FA is currently enabled, verify token
    if (user.two_factor_enabled) {
      if (!token) {
        throw new ValidationError('2FA token is required');
      }

      const isTokenValid = authService.validate2FAToken(token, user.two_factor_secret);
      if (!isTokenValid) {
        throw new ValidationError('Invalid 2FA token');
      }
    }

    // Disable 2FA
    await tenantDb('users')
      .where({ id: req.user.id })
      .update({
        two_factor_enabled: false,
        two_factor_secret: null,
      });

    authService.logAuthEvent('2FA_DISABLED', req.user, {
      ip: req.ip,
    }, req);

    res.json({
      status: 'success',
      message: '2FA disabled successfully',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  login,
  register,
  refreshToken,
  logout,
  getProfile,
  updateProfile,
  setup2FA,
  verify2FA,
  disable2FA,
};
