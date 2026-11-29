/**
 * Centralized Error Handling Service
 * Provides consistent error handling across the application
 */

class AppError extends Error {
  constructor(message, statusCode = 500, code = null, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    this.timestamp = new Date().toISOString();

    Error.captureStackTrace(this, this.constructor);
  }
}

class ErrorService {
  constructor() {
    this.logger = console; // Can be replaced with proper logging service
  }

  /**
   * Create different types of errors
   */
  static createValidationError(message = 'Validation failed') {
    return new AppError(message, 400, 'VALIDATION_ERROR');
  }

  static createUnauthorizedError(message = 'Unauthorized') {
    return new AppError(message, 401, 'UNAUTHORIZED');
  }

  static createForbiddenError(message = 'Forbidden') {
    return new AppError(message, 403, 'FORBIDDEN');
  }

  static createNotFoundError(message = 'Resource not found') {
    return new AppError(message, 404, 'NOT_FOUND');
  }

  static createConflictError(message = 'Resource already exists') {
    return new AppError(message, 409, 'CONFLICT');
  }

  static createInternalError(message = 'Internal server error') {
    return new AppError(message, 500, 'INTERNAL_ERROR');
  }

  /**
   * Handle operational errors (e.g., validation, business logic)
   */
  handleOperationalError(error, req, res) {
    const { statusCode, message, code } = error;

    this.logger.error(`[${req.method}] ${req.path} - ${message}`, {
      error: error.message,
      stack: error.stack,
      userId: req.session?.user?.id,
      ip: req.ip || req.connection.remoteAddress
    });

    res.status(statusCode).json({
      success: false,
      error: {
        message,
        code,
        timestamp: new Date().toISOString()
      }
    });
  }

  /**
   * Handle programming errors (e.g., syntax errors, database connection issues)
   */
  handleProgrammingError(error, req, res) {
    this.logger.error(`[PROGRAMMING ERROR] ${req.method} ${req.path}`, {
      error: error.message,
      stack: error.stack,
      userId: req.session?.user?.id,
      ip: req.ip || req.connection.remoteAddress
    });

    // Don't leak error details to client
    res.status(500).json({
      success: false,
      error: {
        message: 'Something went wrong!',
        code: 'INTERNAL_ERROR',
        timestamp: new Date().toISOString()
      }
    });
  }

  /**
   * Central error handler - chooses appropriate error handling
   */
  handleError(error, req, res, next) {
    // If response was already sent, delegate to Express default handler
    if (res.headersSent) {
      return next(error);
    }

    // Handle AppError instances (operational errors)
    if (error instanceof AppError) {
      return this.handleOperationalError(error, req, res);
    }

    // Handle JWT errors
    if (error.name === 'JsonWebTokenError') {
      return this.handleOperationalError(this.constructor.createUnauthorizedError('Invalid token'), req, res);
    }

    if (error.name === 'TokenExpiredError') {
      return this.handleOperationalError(this.constructor.createUnauthorizedError('Token expired'), req, res);
    }

    // Handle validation errors
    if (error.name === 'ValidationError') {
      return this.handleOperationalError(this.constructor.createValidationError(error.message), req, res);
    }

    // Handle database errors
    if (error.code === 'ER_DUP_ENTRY') {
      return this.handleOperationalError(this.constructor.createConflictError('Duplicate entry'), req, res);
    }

    if (error.code === 'ER_NO_SUCH_TABLE') {
      return this.handleOperationalError(this.constructor.createInternalError('Database configuration error'), req, res);
    }

    // All other errors are programming errors
    this.handleProgrammingError(error, req, res);
  }

  /**
   * 404 handler for unmatched routes
   */
  handleNotFound(req, res) {
    res.status(404).json({
      success: false,
      error: {
        message: `Route ${req.path} not found`,
        code: 'NOT_FOUND',
        timestamp: new Date().toISOString()
      }
    });
  }

  /**
   * Async error wrapper - catches async errors and passes them to error handler
   */
  catchAsync(fn) {
    return (req, res, next) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };
  }

  /**
   * Validate required parameters and throw validation error if missing
   */
  validateRequired(params, requiredFields) {
    const missing = requiredFields.filter(field =>
      params[field] === undefined || params[field] === null || params[field] === ''
    );

    if (missing.length > 0) {
      throw this.constructor.createValidationError(
        `Missing required fields: ${missing.join(', ')}`
      );
    }
  }
}

module.exports = {
  AppError,
  ErrorService
};
