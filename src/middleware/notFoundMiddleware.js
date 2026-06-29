import ApiError from "../utils/ApiError.js";

/**
 * Handles requests to undefined routes.
 * Must be registered AFTER all valid routes and BEFORE the
 * global error middleware.
 */
const notFoundMiddleware = (req, res, next) => {
  const error = new ApiError(404, "Route not found");
  next(error);
};

export default notFoundMiddleware;
