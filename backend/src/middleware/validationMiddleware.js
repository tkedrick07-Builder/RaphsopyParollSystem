/**
 * Validation Middleware for Rapsody Payroll System
 * Handles request validation using express-validator
 *
 * @author Rapsody Systems
 */

const { validationResult } = require('express-validator');
const { ValidationError } = require('./errorHandler');

/**
 * Validation middleware that processes express-validator results
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const validate = (req, res, next) => {
  try {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      // Transform express-validator errors to our format
      const validationErrors = errors.array().map((error) => ({
        field: error.path || error.param,
        message: error.msg,
        value: error.value,
        location: error.location,
      }));

      throw new ValidationError('Validation failed', validationErrors);
    }

    next();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  validate,
};
