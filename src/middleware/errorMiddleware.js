/**
 * Global error handling middleware.
 * Catches all errors forwarded via next(error) and returns a
 * consistent JSON error response. Must be registered LAST
 * in the middleware chain (after all routes + notFoundMiddleware).
 */
// eslint-disable-next-line no-unused-vars
const errorMiddleware = (err, req, res, next) => {
  const statusCode = err.statusCode && err.statusCode >= 100 ? err.statusCode : 500;
  const message = err.message || "Internal Server Error";

  if (process.env.NODE_ENV === "development") {
    console.error(err.stack);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};

export default errorMiddleware;
