/**
 * Error handling middleware for Rapsody Payroll System
 * Provides centralized error handling with proper logging
 * 
 * @author Rapsody Systems
 */

const { errorLog } = require('../utils/logger');

/**
 * Custom Application Error class
 */
class AppError extends Error {
  constructor(message, statusCode, code = null) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.code = code;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Validation Error class for input validation
 */
class ValidationError extends AppError {
  constructor(message, errors = []) {
    super(message, 400, 'VALIDATION_ERROR');
    this.errors = errors;
  }
}

/**
 * Database Error class
 */
class DatabaseError extends AppError {
  constructor(message, originalError = null) {
    super(message, 500, 'DATABASE_ERROR');
    this.originalError = originalError;
  }
}

/**
 * Authorization Error class
 */
class AuthorizationError extends AppError {
  constructor(message = 'Access denied') {
    super(message, 403, 'AUTHORIZATION_ERROR');
  }
}

/**
 * Authentication Error class
 */
class AuthenticationError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 401, 'AUTHENTICATION_ERROR');
  }
}

/**
 * License Limit Error class
 */
class LicenseLimitError extends AppError {
  constructor(message = 'License limit exceeded') {
    super(message, 403, 'LICENSE_LIMIT_ERROR');
  }
}

/**
 * Handle database constraint errors
 */
const handleDatabaseError = (error) => {
  // PostgreSQL unique constraint violation
  if (error.code === '23505') {
    const field = error.detail?.match(/Key \(([^)]+)\)/)?.[1] || 'field';
    return new ValidationError(`Duplicate value for ${field}`, [
      { field, message: `${field} already exists` }
    ]);
  }

  // PostgreSQL foreign key constraint violation
  if (error.code === '23503') {
    return new ValidationError('Referenced record does not exist');
  }

  // PostgreSQL check constraint violation
  if (error.code === '23514') {
    return new ValidationError('Data validation failed');
  }

  // PostgreSQL not null constraint violation
  if (error.code === '23502') {
    const column = error.column || 'required field';
    return new ValidationError(`Missing required field: ${column}`);
  }

  return new DatabaseError('Database operation failed', error);
};

/**
 * Handle JWT errors
 */
const handleJWTError = (error) => {
  if (error.name === 'JsonWebTokenError') {
    return new AuthenticationError('Invalid token');
  }
  if (error.name === 'TokenExpiredError') {
    return new AuthenticationError('Token expired');
  }
  return new AuthenticationError('Authentication failed');
};

/**
 * Handle validation errors from Joi
 */
const handleValidationError = (error) => {
  const errors = error.details.map(detail => ({
    field: detail.path.join('.'),
    message: detail.message,
    value: detail.context?.value,
  }));

  return new ValidationError('Validation failed', errors);
};

/**
 * Send error response in development
 */
const sendErrorDev = (err, res) => {
  res.status(err.statusCode).json({
    status: err.status,
    code: err.code,
    message: err.message,
    stack: err.stack,
    error: err,
  });
};

/**
 * Send error response in production
 */
const sendErrorProd = (err, res) => {
  // Operational, trusted error: send message to client
  if (err.isOperational) {
    const response = {
      status: err.status,
      code: err.code,
      message: err.message,
    };

    // Include validation errors if present
    if (err.errors) {
      response.errors = err.errors;
    }

    res.status(err.statusCode).json(response);
  } else {
    // Programming or other unknown error: don't leak error details
    errorLog(err, { type: 'UNKNOWN_ERROR' });
    
    res.status(500).json({
      status: 'error',
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Something went wrong',
    });
  }
};

/**
 * Global error handling middleware
 */
const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;
  error.statusCode = err.statusCode || 500;

  // Log error with context
  errorLog(err, {
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    user: req.user?.id,
    tenant: req.tenant?.id,
    body: req.body,
    query: req.query,
    params: req.params,
  });

  // Handle specific error types
  if (err.name === 'ValidationError' && err.isJoi) {
    error = handleValidationError(err);
  } else if (err.code && err.code.startsWith('23')) {
    error = handleDatabaseError(err);
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    error = handleJWTError(err);
  } else if (err.name === 'MulterError') {
    error = new ValidationError(`File upload error: ${err.message}`);
  }

  // Send error response
  if (process.env.NODE_ENV === 'development') {
    sendErrorDev(error, res);
  } else {
    sendErrorProd(error, res);
  }
};

/**
 * Handle 404 errors for undefined routes
 */
const notFoundHandler = (req, res, next) => {
  const err = new AppError(`Route ${req.originalUrl} not found`, 404, 'ROUTE_NOT_FOUND');
  next(err);
};

/**
 * Async error wrapper
 * Catches async errors and passes them to error handler
 */
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

module.exports = {
  AppError,
  ValidationError,
  DatabaseError,
  AuthorizationError,
  AuthenticationError,
  LicenseLimitError,
  errorHandler,
  notFoundHandler,
  asyncHandler,
};
