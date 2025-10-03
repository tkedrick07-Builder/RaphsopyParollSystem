/**
 * Authentication Service for Rapsody Payroll System
 * Handles JWT token generation, validation, and password operations
 *
 * @author Rapsody Systems
 */

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const { AuthenticationError, ValidationError } = require('../middleware/errorHandler');
const {
  auditLog, securityLog, info, error,
} = require('../utils/logger');

/**
 * Authentication Service Class
 * Provides comprehensive authentication functionality
 */
class AuthService {
  constructor() {
    this.jwtSecret = process.env.JWT_SECRET;
    this.jwtExpiresIn = process.env.JWT_EXPIRES_IN || '24h';
    this.refreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
    this.bcryptRounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;

    if (!this.jwtSecret) {
      throw new Error('JWT_SECRET environment variable is required');
    }

    if (this.jwtSecret.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters long');
    }
  }

  /**
   * Generate JWT access token
   *
   * @param {Object} user - User object
   * @param {Object} tenant - Tenant object (optional)
   * @returns {string} JWT token
   */
  generateAccessToken(user, tenant = null) {
    try {
      const payload = {
        userId: user.id,
        email: user.email,
        role: user.role,
        tenantId: tenant ? tenant.id : null,
        type: 'access',
        iat: Math.floor(Date.now() / 1000),
        jti: crypto.randomUUID(),
      };

      return jwt.sign(payload, this.jwtSecret, {
        expiresIn: this.jwtExpiresIn,
        issuer: 'rapsody-payroll',
        audience: 'rapsody-payroll-client',
      });
    } catch (err) {
      error('Token generation failed:', err);
      throw new Error('Token generation failed');
    }
  }

  /**
   * Generate JWT refresh token
   *
   * @param {Object} user - User object
   * @returns {string} Refresh token
   */
  generateRefreshToken(user) {
    try {
      const payload = {
        userId: user.id,
        email: user.email,
        type: 'refresh',
        iat: Math.floor(Date.now() / 1000),
        jti: crypto.randomUUID(), // Unique token ID for revocation
      };

      return jwt.sign(payload, this.jwtSecret, {
        expiresIn: this.refreshExpiresIn,
        issuer: 'rapsody-payroll',
        audience: 'rapsody-payroll-client',
      });
    } catch (err) {
      error('Refresh token generation failed:', err);
      throw new Error('Refresh token generation failed');
    }
  }

  /**
   * Generate short-lived stream token for SSE
   * @param {Object} user - Current user (id, email, role)
   * @param {string} tenantId - Tenant ID
   * @param {string} jobId - Job ID this token is scoped to
   * @param {string} expiresIn - Expiry, default 2m
   * @returns {string} JWT stream token
   */
  generateStreamToken(user, tenantId, jobId, expiresIn = '2m') {
    try {
      const payload = {
        userId: user?.id,
        email: user?.email,
        role: user?.role,
        tenantId,
        jobId,
        type: 'stream',
        iat: Math.floor(Date.now() / 1000),
        jti: crypto.randomUUID(),
      };

      return jwt.sign(payload, this.jwtSecret, {
        expiresIn,
        issuer: 'rapsody-payroll',
        audience: 'rapsody-payroll-client',
      });
    } catch (err) {
      error('Stream token generation failed:', err);
      throw new Error('Stream token generation failed');
    }
  }

  /**
   * Validate JWT token
   *
   * @param {string} token - JWT token to validate
   * @param {string} expectedType - Expected token type ('access' or 'refresh' or 'stream')
   * @returns {Object} Decoded token payload
   */
  validateToken(token, expectedType = 'access') {
    try {
      const decoded = jwt.verify(token, this.jwtSecret, {
        issuer: 'rapsody-payroll',
        audience: 'rapsody-payroll-client',
      });

      if (decoded.type !== expectedType) {
        throw new AuthenticationError(`Invalid token type. Expected ${expectedType}`);
      }

      return decoded;
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        throw new AuthenticationError('Token has expired');
      } else if (err.name === 'JsonWebTokenError') {
        throw new AuthenticationError('Invalid token');
      } else if (err instanceof AuthenticationError) {
        throw err;
      } else {
        error('Token validation error:', err);
        throw new AuthenticationError('Token validation failed');
      }
    }
  }

  /**
   * Hash password using bcrypt
   *
   * @param {string} password - Plain text password
   * @returns {Promise<string>} Hashed password
   */
  async hashPassword(password) {
    try {
      if (!password || typeof password !== 'string') {
        throw new ValidationError('Password is required and must be a string');
      }

      if (password.length < 8) {
        throw new ValidationError('Password must be at least 8 characters long');
      }

      return await bcrypt.hash(password, this.bcryptRounds);
    } catch (err) {
      if (err instanceof ValidationError) {
        throw err;
      }
      error('Password hashing failed:', err);
      throw new Error('Password hashing failed');
    }
  }

  /**
   * Validate password against hash
   *
   * @param {string} password - Plain text password
   * @param {string} hashedPassword - Hashed password from database
   * @returns {Promise<boolean>} Password validation result
   */
  async validatePassword(password, hashedPassword) {
    try {
      if (!password || !hashedPassword) {
        return false;
      }

      return await bcrypt.compare(password, hashedPassword);
    } catch (err) {
      error('Password validation failed:', err);
      return false;
    }
  }

  /**
   * Generate 2FA secret for user
   *
   * @param {string} userEmail - User's email
   * @param {string} tenantName - Tenant name for QR code label
   * @returns {Object} 2FA setup information
   */
  generate2FASecret(userEmail, tenantName = 'Rapsody Payroll') {
    try {
      const secret = speakeasy.generateSecret({
        name: `${tenantName} (${userEmail})`,
        issuer: 'Rapsody Payroll System',
        length: 32,
      });

      return {
        secret: secret.base32,
        otpauthUrl: secret.otpauth_url,
        qrCodeUrl: null, // Will be generated separately
      };
    } catch (err) {
      error('2FA secret generation failed:', err);
      throw new Error('2FA secret generation failed');
    }
  }

  /**
   * Generate QR code for 2FA setup
   *
   * @param {string} otpauthUrl - OTPAUTH URL from 2FA secret generation
   * @returns {Promise<string>} Base64 encoded QR code image
   */
  async generate2FAQRCode(otpauthUrl) {
    try {
      const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl, {
        errorCorrectionLevel: 'M',
        type: 'image/png',
        quality: 0.92,
        margin: 1,
        color: {
          dark: '#000000',
          light: '#FFFFFF',
        },
      });

      return qrCodeDataUrl;
    } catch (err) {
      error('QR code generation failed:', err);
      throw new Error('QR code generation failed');
    }
  }

  /**
   * Validate 2FA token
   *
   * @param {string} token - 6-digit TOTP token
   * @param {string} secret - User's 2FA secret
   * @param {number} window - Time window for validation (default: 1)
   * @returns {boolean} Validation result
   */
  validate2FAToken(token, secret, window = 1) {
    try {
      if (!token || !secret) {
        return false;
      }

      // Remove any spaces from token
      const cleanToken = token.replace(/\s+/g, '');

      if (!/^\d{6}$/.test(cleanToken)) {
        return false;
      }

      return speakeasy.totp.verify({
        secret,
        encoding: 'base32',
        token: cleanToken,
        window,
      });
    } catch (err) {
      error('2FA token validation failed:', err);
      return false;
    }
  }

  /**
   * Generate secure random password for initial user setup
   *
   * @param {number} length - Password length (default: 12)
   * @returns {string} Generated password
   */
  generateSecurePassword(length = 12) {
    try {
      const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
      let password = '';

      // Ensure at least one character from each type
      password += 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]; // lowercase
      password += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)]; // uppercase
      password += '0123456789'[Math.floor(Math.random() * 10)]; // number
      password += '!@#$%^&*'[Math.floor(Math.random() * 8)]; // special

      // Fill remaining length
      for (let i = password.length; i < length; i++) {
        password += charset[Math.floor(Math.random() * charset.length)];
      }

      // Shuffle password
      return password.split('').sort(() => Math.random() - 0.5).join('');
    } catch (err) {
      error('Secure password generation failed:', err);
      throw new Error('Secure password generation failed');
    }
  }

  /**
   * Create password reset token
   *
   * @param {string} userId - User ID
   * @returns {Object} Reset token information
   */
  createPasswordResetToken(userId) {
    try {
      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

      return {
        resetToken, // Send this to user
        resetTokenHash, // Store this in database
        expiresAt,
      };
    } catch (err) {
      error('Password reset token creation failed:', err);
      throw new Error('Password reset token creation failed');
    }
  }

  /**
   * Validate password reset token
   *
   * @param {string} resetToken - Reset token from user
   * @param {string} storedTokenHash - Hashed token from database
   * @param {Date} expiresAt - Token expiration date
   * @returns {boolean} Validation result
   */
  validatePasswordResetToken(resetToken, storedTokenHash, expiresAt) {
    try {
      if (!resetToken || !storedTokenHash || !expiresAt) {
        return false;
      }

      // Check if token has expired
      if (new Date() > new Date(expiresAt)) {
        return false;
      }

      // Hash the provided token and compare
      const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
      return tokenHash === storedTokenHash;
    } catch (err) {
      error('Password reset token validation failed:', err);
      return false;
    }
  }

  /**
   * Log authentication event for audit purposes
   *
   * @param {string} event - Event type
   * @param {Object} user - User object
   * @param {Object} details - Additional details
   * @param {Object} req - Express request object
   */
  logAuthEvent(event, user, details = {}, req = null) {
    try {
      const logData = {
        event,
        userId: user?.id,
        email: user?.email,
        tenantId: user?.tenantId,
        ip: req?.ip || details.ip,
        userAgent: req?.get('User-Agent') || details.userAgent,
        ...details,
      };

      // Determine log level based on event type
      const securityEvents = [
        'FAILED_LOGIN',
        'ACCOUNT_LOCKED',
        'PASSWORD_RESET_REQUESTED',
        'SUSPICIOUS_ACTIVITY',
        'BRUTE_FORCE_ATTEMPT',
      ];

      if (securityEvents.includes(event)) {
        securityLog(event, user, logData);
      } else {
        auditLog(event, user, 'authentication', logData);
      }

      info(`Auth event: ${event}`, logData);
    } catch (err) {
      error('Auth event logging failed:', err);
      // Don't throw error - logging failures shouldn't break auth flow
    }
  }

  /**
   * Extract token from Authorization header
   *
   * @param {Object} req - Express request object
   * @returns {string|null} JWT token or null
   */
  extractTokenFromHeader(req) {
    try {
      const authHeader = req.headers.authorization;

      if (authHeader && authHeader.startsWith('Bearer ')) {
        return authHeader.substring(7); // Remove 'Bearer ' prefix
      }

      // Fallback for SSE or environments where custom headers are difficult
      // Accept stream_token or access_token via query parameter ONLY if provided
      if (req.query) {
        if (typeof req.query.stream_token === 'string' && req.query.stream_token.length > 0) {
          return req.query.stream_token;
        }
        if (typeof req.query.access_token === 'string' && req.query.access_token.length > 0) {
          return req.query.access_token;
        }
      }

      return null;
    } catch (err) {
      error('Token extraction failed:', err);
      return null;
    }
  }

  /**
   * Calculate token expiry time
   *
   * @param {string} expiresIn - Expiry time string (e.g., '24h', '7d')
   * @returns {Date} Expiry date
   */
  calculateTokenExpiry(expiresIn = this.jwtExpiresIn) {
    try {
      const now = new Date();
      const match = expiresIn.match(/^(\d+)([smhdw])$/);

      if (!match) {
        throw new Error('Invalid expires in format');
      }

      const [, value, unit] = match;
      const num = parseInt(value);

      switch (unit) {
        case 's': return new Date(now.getTime() + num * 1000);
        case 'm': return new Date(now.getTime() + num * 60 * 1000);
        case 'h': return new Date(now.getTime() + num * 60 * 60 * 1000);
        case 'd': return new Date(now.getTime() + num * 24 * 60 * 60 * 1000);
        case 'w': return new Date(now.getTime() + num * 7 * 24 * 60 * 60 * 1000);
        default: throw new Error('Invalid time unit');
      }
    } catch (err) {
      error('Token expiry calculation failed:', err);
      // Default to 24 hours
      return new Date(Date.now() + 24 * 60 * 60 * 1000);
    }
  }
}

module.exports = new AuthService();
