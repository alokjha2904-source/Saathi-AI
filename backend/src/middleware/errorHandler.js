const multer = require('multer');

/**
 * Custom operational error with HTTP status code.
 */
class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Catch unmatched routes and forward 404 to errorHandler.
 */
function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Global Express error handler middleware.
 * Logs error and returns { success: false, error: message, ...(dev ? { stack } : {}) }.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Internal Server Error';

  if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'File too large. Maximum allowed size is 10MB.';
    } else {
      message = `Upload error: ${err.message}`;
    }
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token.';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired.';
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    message = 'Malformed JSON in request body.';
  } else if (err.code === '23505') {
    statusCode = 409;
    message = 'A record with this unique value already exists.';
  } else if (err.code === '22P02') {
    statusCode = 400;
    message = 'Invalid input or identifier format.';
  } else if (err.code === '23503') {
    statusCode = 400;
    message = 'Referenced resource does not exist.';
  } else if (err.code === '23514') {
    statusCode = 400;
    message = 'Input violates database validation constraint.';
  }

  console.error(`[Error] ${req.method} ${req.originalUrl} (${statusCode}):`, err);

  const isDev = process.env.NODE_ENV !== 'production';
  const response = {
    success: false,
    error: isDev || statusCode < 500 ? message : 'An unexpected server error occurred.',
    ...(isDev && err.stack ? { stack: err.stack } : {}),
  };

  res.status(statusCode).json(response);
}

module.exports = {
  AppError,
  notFoundHandler,
  errorHandler,
};
