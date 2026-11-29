/**
 * Error handling middleware
 * Provides consistent error handling across all routes
 */

const { ErrorService } = require('../services/ErrorService');

/**
 * Central error handler middleware
 * Should be the last middleware in the chain
 */
function errorHandler(error, req, res, next) {
  const errorService = new ErrorService();
  return errorService.handleError(error, req, res, next);
}

/**
 * Handle 404 errors for unmatched routes
 */
function notFoundHandler(req, res) {
  const errorService = new ErrorService();
  return errorService.handleNotFound(req, res);
}

/**
 * Async error wrapper
 * Catches async errors and passes them to error handler
 */
function catchAsync(fn) {
  const errorService = new ErrorService();
  return errorService.catchAsync(fn);
}

/**
 * Validation middleware using ErrorService
 */
function validateRequest(validator) {
  return (req, res, next) => {
    try {
      validator(req.body || req.query || req.params);
      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = {
  errorHandler,
  notFoundHandler,
  catchAsync,
  validateRequest
};
