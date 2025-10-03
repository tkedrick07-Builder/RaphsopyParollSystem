/**
 * Authentication Service Test Suite
 * Tests password hashing, JWT token operations, and 2FA functionality
 */

const authService = require('../../src/services/authService');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const { AuthenticationError, ValidationError } = require('../../src/middleware/errorHandler');

// Mock environment variables for testing
process.env.JWT_SECRET = 'test-secret-key-that-is-at-least-32-characters-long-for-security';
process.env.JWT_EXPIRES_IN = '1h';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';
process.env.BCRYPT_ROUNDS = '10'; // Use lower rounds for faster tests

describe('AuthService', () => {
  const mockUser = {
    id: 'test-user-id',
    email: 'test@example.com',
    role: 'employee'
  };

  const mockTenant = {
    id: 'test-tenant',
    name: 'Test Company'
  };

  describe('Password Operations', () => {
    describe('hashPassword', () => {
      test('should hash a valid password', async () => {
        const password = 'TestPassword123!';
        const hash = await authService.hashPassword(password);
        
        expect(hash).toBeDefined();
        expect(hash).not.toBe(password);
        expect(hash.length).toBeGreaterThan(50); // bcrypt hashes are typically 60 chars
        expect(hash.startsWith('$2')).toBe(true); // bcrypt hash format
      });

      test('should reject passwords shorter than 8 characters', async () => {
        await expect(authService.hashPassword('short')).rejects.toThrow(ValidationError);
        await expect(authService.hashPassword('short')).rejects.toThrow('Password must be at least 8 characters long');
      });

      test('should reject null or undefined passwords', async () => {
        await expect(authService.hashPassword(null)).rejects.toThrow(ValidationError);
        await expect(authService.hashPassword(undefined)).rejects.toThrow(ValidationError);
        await expect(authService.hashPassword('')).rejects.toThrow(ValidationError);
      });

      test('should reject non-string passwords', async () => {
        await expect(authService.hashPassword(123456789)).rejects.toThrow(ValidationError);
        await expect(authService.hashPassword(['password'])).rejects.toThrow(ValidationError);
        await expect(authService.hashPassword({ password: 'test' })).rejects.toThrow(ValidationError);
      });
    });

    describe('validatePassword', () => {
      test('should validate correct password', async () => {
        const password = 'TestPassword123!';
        const hash = await authService.hashPassword(password);
        
        const isValid = await authService.validatePassword(password, hash);
        expect(isValid).toBe(true);
      });

      test('should reject incorrect password', async () => {
        const password = 'TestPassword123!';
        const wrongPassword = 'WrongPassword123!';
        const hash = await authService.hashPassword(password);
        
        const isValid = await authService.validatePassword(wrongPassword, hash);
        expect(isValid).toBe(false);
      });

      test('should handle missing parameters gracefully', async () => {
        const hash = await authService.hashPassword('TestPassword123!');
        
        expect(await authService.validatePassword(null, hash)).toBe(false);
        expect(await authService.validatePassword('password', null)).toBe(false);
        expect(await authService.validatePassword(null, null)).toBe(false);
      });
    });
  });

  describe('JWT Token Operations', () => {
    describe('generateAccessToken', () => {
      test('should generate valid access token', () => {
        const token = authService.generateAccessToken(mockUser, mockTenant);
        
        expect(token).toBeDefined();
        expect(typeof token).toBe('string');
        expect(token.split('.').length).toBe(3); // JWT format: header.payload.signature
        
        // Verify token structure
        const decoded = jwt.decode(token);
        expect(decoded.userId).toBe(mockUser.id);
        expect(decoded.email).toBe(mockUser.email);
        expect(decoded.role).toBe(mockUser.role);
        expect(decoded.tenantId).toBe(mockTenant.id);
        expect(decoded.type).toBe('access');
        expect(decoded.iss).toBe('rapsody-payroll');
        expect(decoded.aud).toBe('rapsody-payroll-client');
      });

      test('should generate token without tenant', () => {
        const token = authService.generateAccessToken(mockUser);
        
        const decoded = jwt.decode(token);
        expect(decoded.tenantId).toBeNull();
      });

      test('should include issued at timestamp', () => {
        const beforeToken = Math.floor(Date.now() / 1000);
        const token = authService.generateAccessToken(mockUser, mockTenant);
        const afterToken = Math.floor(Date.now() / 1000);
        
        const decoded = jwt.decode(token);
        expect(decoded.iat).toBeGreaterThanOrEqual(beforeToken);
        expect(decoded.iat).toBeLessThanOrEqual(afterToken);
      });
    });

    describe('generateRefreshToken', () => {
      test('should generate valid refresh token', () => {
        const token = authService.generateRefreshToken(mockUser);
        
        expect(token).toBeDefined();
        expect(typeof token).toBe('string');
        
        const decoded = jwt.decode(token);
        expect(decoded.userId).toBe(mockUser.id);
        expect(decoded.email).toBe(mockUser.email);
        expect(decoded.type).toBe('refresh');
        expect(decoded.jti).toBeDefined(); // Unique token ID
      });

      test('should include unique token ID', () => {
        const token1 = authService.generateRefreshToken(mockUser);
        const token2 = authService.generateRefreshToken(mockUser);
        
        const decoded1 = jwt.decode(token1);
        const decoded2 = jwt.decode(token2);
        
        expect(decoded1.jti).not.toBe(decoded2.jti);
      });
    });

    describe('validateToken', () => {
      test('should validate valid access token', () => {
        const token = authService.generateAccessToken(mockUser, mockTenant);
        
        const decoded = authService.validateToken(token, 'access');
        expect(decoded.userId).toBe(mockUser.id);
        expect(decoded.type).toBe('access');
      });

      test('should validate valid refresh token', () => {
        const token = authService.generateRefreshToken(mockUser);
        
        const decoded = authService.validateToken(token, 'refresh');
        expect(decoded.userId).toBe(mockUser.id);
        expect(decoded.type).toBe('refresh');
      });

      test('should reject token with wrong type', () => {
        const accessToken = authService.generateAccessToken(mockUser, mockTenant);
        
        expect(() => {
          authService.validateToken(accessToken, 'refresh');
        }).toThrow(AuthenticationError);
        expect(() => {
          authService.validateToken(accessToken, 'refresh');
        }).toThrow('Invalid token type. Expected refresh');
      });

      test('should reject invalid token', () => {
        const invalidToken = 'invalid.token.here';
        
        expect(() => {
          authService.validateToken(invalidToken, 'access');
        }).toThrow(AuthenticationError);
        expect(() => {
          authService.validateToken(invalidToken, 'access');
        }).toThrow('Invalid token');
      });

      test('should reject expired token', () => {
        // Create token with immediate expiry
        const payload = {
          userId: mockUser.id,
          email: mockUser.email,
          role: mockUser.role,
          type: 'access',
          exp: Math.floor(Date.now() / 1000) - 1, // Already expired
          iat: Math.floor(Date.now() / 1000) - 3600 // Issued 1 hour ago
        };
        
        const expiredToken = jwt.sign(payload, process.env.JWT_SECRET, {
          issuer: 'rapsody-payroll',
          audience: 'rapsody-payroll-client',
          noTimestamp: true // Don't auto-add iat
        });
        
        expect(() => {
          authService.validateToken(expiredToken, 'access');
        }).toThrow(AuthenticationError);
      });
    });
  });

  describe('2FA Operations', () => {
    describe('generate2FASecret', () => {
      test('should generate valid 2FA secret', () => {
        const result = authService.generate2FASecret(mockUser.email, mockTenant.name);
        
        expect(result).toHaveProperty('secret');
        expect(result).toHaveProperty('otpauthUrl');
        expect(result.secret).toBeDefined();
        expect(decodeURIComponent(result.otpauthUrl)).toContain(`${mockTenant.name} (${mockUser.email})`);
        expect(result.secret.length).toBe(52); // Base32 encoded 32-byte secret
      });

      test('should use default tenant name if not provided', () => {
        const result = authService.generate2FASecret(mockUser.email);
        
        expect(decodeURIComponent(result.otpauthUrl)).toContain('Rapsody Payroll (');
      });
    });

    describe('validate2FAToken', () => {
      test('should validate correct 2FA token', () => {
        const secret = speakeasy.generateSecret({ length: 32 }).base32;
        const token = speakeasy.totp({
          secret: secret,
          encoding: 'base32'
        });
        
        const isValid = authService.validate2FAToken(token, secret);
        expect(isValid).toBe(true);
      });

      test('should reject incorrect 2FA token', () => {
        const secret = speakeasy.generateSecret({ length: 32 }).base32;
        const wrongToken = '123456'; // Obviously wrong token
        
        const isValid = authService.validate2FAToken(wrongToken, secret);
        expect(isValid).toBe(false);
      });

      test('should handle missing parameters', () => {
        const secret = speakeasy.generateSecret({ length: 32 }).base32;
        
        expect(authService.validate2FAToken(null, secret)).toBe(false);
        expect(authService.validate2FAToken('123456', null)).toBe(false);
        expect(authService.validate2FAToken(null, null)).toBe(false);
      });

      test('should handle invalid token format', () => {
        const secret = speakeasy.generateSecret({ length: 32 }).base32;
        
        expect(authService.validate2FAToken('12345', secret)).toBe(false); // Too short
        expect(authService.validate2FAToken('1234567', secret)).toBe(false); // Too long
        expect(authService.validate2FAToken('abcdef', secret)).toBe(false); // Not numeric
        expect(authService.validate2FAToken('12 34 56', secret)).toBe(false); // With spaces (should be cleaned)
      });

      test('should clean whitespace from token', () => {
        const secret = speakeasy.generateSecret({ length: 32 }).base32;
        const baseToken = speakeasy.totp({
          secret: secret,
          encoding: 'base32'
        });
        
        // Add spaces to token
        const tokenWithSpaces = `${baseToken.slice(0, 3)} ${baseToken.slice(3)}`;
        
        const isValid = authService.validate2FAToken(tokenWithSpaces, secret);
        expect(isValid).toBe(true);
      });
    });

    describe('generate2FAQRCode', () => {
      test('should generate QR code data URL', async () => {
        const { otpauthUrl } = authService.generate2FASecret(mockUser.email, mockTenant.name);
        
        const qrCodeDataUrl = await authService.generate2FAQRCode(otpauthUrl);
        
        expect(qrCodeDataUrl).toBeDefined();
        expect(qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
        expect(qrCodeDataUrl.length).toBeGreaterThan(100); // QR code should be substantial
      });
    });
  });

  describe('Utility Functions', () => {
    describe('generateSecurePassword', () => {
      test('should generate password with default length', () => {
        const password = authService.generateSecurePassword();
        
        expect(password).toBeDefined();
        expect(password.length).toBe(12);
        expect(/[a-z]/.test(password)).toBe(true); // Contains lowercase
        expect(/[A-Z]/.test(password)).toBe(true); // Contains uppercase
        expect(/\d/.test(password)).toBe(true); // Contains number
        expect(/[!@#$%^&*]/.test(password)).toBe(true); // Contains special char
      });

      test('should generate password with custom length', () => {
        const length = 16;
        const password = authService.generateSecurePassword(length);
        
        expect(password.length).toBe(length);
      });

      test('should generate different passwords each time', () => {
        const password1 = authService.generateSecurePassword();
        const password2 = authService.generateSecurePassword();
        
        expect(password1).not.toBe(password2);
      });
    });

    describe('calculateTokenExpiry', () => {
      test('should calculate expiry for different time units', () => {
        const now = new Date();
        
        const expiry1h = authService.calculateTokenExpiry('1h');
        const expiry2d = authService.calculateTokenExpiry('2d');
        const expiry30m = authService.calculateTokenExpiry('30m');
        
        expect(expiry1h.getTime() - now.getTime()).toBeCloseTo(60 * 60 * 1000, -3);
        expect(expiry2d.getTime() - now.getTime()).toBeCloseTo(2 * 24 * 60 * 60 * 1000, -3);
        expect(expiry30m.getTime() - now.getTime()).toBeCloseTo(30 * 60 * 1000, -3);
      });

      test('should handle invalid format gracefully', () => {
        const expiry = authService.calculateTokenExpiry('invalid');
        const now = new Date();
        
        // Should default to 24 hours
        expect(expiry.getTime() - now.getTime()).toBeCloseTo(24 * 60 * 60 * 1000, -3);
      });
    });

    describe('extractTokenFromHeader', () => {
      test('should extract token from valid Authorization header', () => {
        const token = 'test.jwt.token';
        const req = {
          headers: {
            authorization: `Bearer ${token}`
          }
        };
        
        const extractedToken = authService.extractTokenFromHeader(req);
        expect(extractedToken).toBe(token);
      });

      test('should return null for missing Authorization header', () => {
        const req = { headers: {} };
        
        const extractedToken = authService.extractTokenFromHeader(req);
        expect(extractedToken).toBeNull();
      });

      test('should return null for invalid Authorization header format', () => {
        const req = {
          headers: {
            authorization: 'Basic dGVzdDp0ZXN0'
          }
        };
        
        const extractedToken = authService.extractTokenFromHeader(req);
        expect(extractedToken).toBeNull();
      });
    });

    describe('Password Reset Tokens', () => {
      describe('createPasswordResetToken', () => {
        test('should create valid reset token', () => {
          const userId = 'test-user-id';
          const result = authService.createPasswordResetToken(userId);
          
          expect(result).toHaveProperty('resetToken');
          expect(result).toHaveProperty('resetTokenHash');
          expect(result).toHaveProperty('expiresAt');
          
          expect(result.resetToken).toBeDefined();
          expect(result.resetToken.length).toBe(64); // 32 bytes hex = 64 chars
          expect(result.resetTokenHash).toBeDefined();
          expect(result.resetTokenHash.length).toBe(64); // SHA256 hash
          expect(result.expiresAt).toBeInstanceOf(Date);
          expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
        });

        test('should generate different tokens each time', () => {
          const userId = 'test-user-id';
          const result1 = authService.createPasswordResetToken(userId);
          const result2 = authService.createPasswordResetToken(userId);
          
          expect(result1.resetToken).not.toBe(result2.resetToken);
          expect(result1.resetTokenHash).not.toBe(result2.resetTokenHash);
        });
      });

      describe('validatePasswordResetToken', () => {
        test('should validate correct reset token', () => {
          const userId = 'test-user-id';
          const { resetToken, resetTokenHash, expiresAt } = authService.createPasswordResetToken(userId);
          
          const isValid = authService.validatePasswordResetToken(resetToken, resetTokenHash, expiresAt);
          expect(isValid).toBe(true);
        });

        test('should reject incorrect reset token', () => {
          const userId = 'test-user-id';
          const { resetTokenHash, expiresAt } = authService.createPasswordResetToken(userId);
          const wrongToken = 'wrong-token';
          
          const isValid = authService.validatePasswordResetToken(wrongToken, resetTokenHash, expiresAt);
          expect(isValid).toBe(false);
        });

        test('should reject expired token', () => {
          const userId = 'test-user-id';
          const { resetToken, resetTokenHash } = authService.createPasswordResetToken(userId);
          const expiredDate = new Date(Date.now() - 60 * 60 * 1000); // 1 hour ago
          
          const isValid = authService.validatePasswordResetToken(resetToken, resetTokenHash, expiredDate);
          expect(isValid).toBe(false);
        });

        test('should handle missing parameters', () => {
          const userId = 'test-user-id';
          const { resetToken, resetTokenHash, expiresAt } = authService.createPasswordResetToken(userId);
          
          expect(authService.validatePasswordResetToken(null, resetTokenHash, expiresAt)).toBe(false);
          expect(authService.validatePasswordResetToken(resetToken, null, expiresAt)).toBe(false);
          expect(authService.validatePasswordResetToken(resetToken, resetTokenHash, null)).toBe(false);
        });
      });
    });
  });

  describe('Error Handling', () => {
    test('should handle JWT secret validation', () => {
      // Test initialization without JWT_SECRET
      const originalSecret = process.env.JWT_SECRET;
      delete process.env.JWT_SECRET;
      
      expect(() => {
        jest.isolateModules(() => {
          require('../../src/services/authService');
        });
      }).toThrow('JWT_SECRET environment variable is required');
      
      // Restore
      process.env.JWT_SECRET = originalSecret;
    });

    test('should handle short JWT secret', () => {
      const originalSecret = process.env.JWT_SECRET;
      process.env.JWT_SECRET = 'short';
      
      expect(() => {
        jest.isolateModules(() => {
          require('../../src/services/authService');
        });
      }).toThrow('JWT_SECRET must be at least 32 characters long');
      
      // Restore
      process.env.JWT_SECRET = originalSecret;
    });
  });

  describe('Logging Integration', () => {
    test('should log authentication events', () => {
      const mockReq = {
        ip: '127.0.0.1',
        get: jest.fn(() => 'test-agent')
      };
      
      // This test verifies the method exists and can be called
      // The actual logging behavior is tested in integration tests
      expect(() => {
        authService.logAuthEvent('TEST_EVENT', mockUser, { test: true }, mockReq);
      }).not.toThrow();
    });
  });
});
