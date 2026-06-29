/**
 * Custom error class for application-level errors.
 * Allows controllers/middleware to throw errors with a specific
 * HTTP status code that the global error handler can read.
 */
class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    Error.captureStackTrace(this, this.constructor);
  }
}

export default ApiError;
