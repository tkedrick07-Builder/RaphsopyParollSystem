/**
 * Validation Middleware Test Suite
 * Tests input validation and error handling
 */

const { validate } = require('../../src/middleware/validationMiddleware');
const { validationResult } = require('express-validator');
const { ValidationError } = require('../../src/middleware/errorHandler');

// Mock express-validator
jest.mock('express-validator', () => ({
  validationResult: jest.fn()
}));

describe('ValidationMiddleware', () => {
  let mockReq, mockRes, mockNext;

  beforeEach(() => {
    mockReq = {
      body: {},
      params: {},
      query: {}
    };
    
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    
    mockNext = jest.fn();

    jest.clearAllMocks();
  });

  describe('validate middleware', () => {
    test('should call next when no validation errors', () => {
      validationResult.mockReturnValue({
        isEmpty: () => true,
        array: () => []
      });

      validate(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockNext).toHaveBeenCalledTimes(1);
    });

    test('should pass validation errors to next when errors exist', () => {
      const mockErrors = [
        {
          msg: 'Invalid email format',
          param: 'email',
          value: 'invalid-email',
          location: 'body'
        },
        {
          msg: 'Password is required',
          param: 'password',
          value: '',
          location: 'body'
        }
      ];

      validationResult.mockReturnValue({
        isEmpty: () => false,
        array: () => mockErrors
      });

      validate(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.any(ValidationError)
      );
      
      const error = mockNext.mock.calls[0][0];
      expect(error.message).toBe('Validation failed');
      expect(error.errors).toHaveLength(2);
      expect(error.errors[0].message).toBe('Invalid email format');
      expect(error.errors[0].field).toBe('email');
    });

    test('should format nested field paths correctly', () => {
      const mockErrors = [
        {
          msg: 'Invalid nested field',
          param: 'user.address.zipCode',
          value: 'invalid',
          location: 'body'
        }
      ];

      validationResult.mockReturnValue({
        isEmpty: () => false,
        array: () => mockErrors
      });

      validate(mockReq, mockRes, mockNext);

      const error = mockNext.mock.calls[0][0];
      expect(error.errors[0].field).toBe('user.address.zipCode');
    });

    test('should handle validation errors without location', () => {
      const mockErrors = [
        {
          msg: 'General validation error',
          param: 'field',
          value: 'value'
          // no location property
        }
      ];

      validationResult.mockReturnValue({
        isEmpty: () => false,
        array: () => mockErrors
      });

      validate(mockReq, mockRes, mockNext);

      const error = mockNext.mock.calls[0][0];
      expect(error.errors[0].field).toBe('field');
    });

    test('should handle validation errors with path field', () => {
      const mockErrors = [
        {
          msg: 'Invalid item in array',
          param: 'items.0.name',
          path: 'items.0.name',
          value: '',
          location: 'body'
        }
      ];

      validationResult.mockReturnValue({
        isEmpty: () => false,
        array: () => mockErrors
      });

      validate(mockReq, mockRes, mockNext);

      const error = mockNext.mock.calls[0][0];
      expect(error.errors[0].field).toBe('items.0.name');
    });

    test('should preserve original error value', () => {
      const mockErrors = [
        {
          msg: 'Invalid value',
          param: 'testField',
          value: { complex: 'object' },
          location: 'body'
        }
      ];

      validationResult.mockReturnValue({
        isEmpty: () => false,
        array: () => mockErrors
      });

      validate(mockReq, mockRes, mockNext);

      const error = mockNext.mock.calls[0][0];
      expect(error.errors[0].value).toEqual({ complex: 'object' });
    });
  });

  describe('error formatting', () => {
    test('should create proper ValidationError structure', () => {
      const mockErrors = [
        {
          msg: 'Test error message',
          param: 'testField',
          value: 'testValue',
          location: 'body'
        }
      ];

      validationResult.mockReturnValue({
        isEmpty: () => false,
        array: () => mockErrors
      });

      validate(mockReq, mockRes, mockNext);

      const error = mockNext.mock.calls[0][0];
      expect(error).toBeInstanceOf(ValidationError);
      expect(error.statusCode).toBe(400);
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.message).toBe('Validation failed');
      expect(error.errors).toBeDefined();
    });
  });
});
