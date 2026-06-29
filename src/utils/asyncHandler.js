/**
 * Wraps async controller functions to automatically catch errors
 * and forward them to the global error middleware via next().
 * Avoids repetitive try/catch blocks in every controller.
 *
 * @param {Function} fn - Async controller function (req, res, next)
 * @returns {Function} Wrapped controller function
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export default asyncHandler;
