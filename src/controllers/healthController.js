import asyncHandler from "../utils/asyncHandler.js";

/**
 * @desc    Health check endpoint - confirms API is running
 * @route   GET /api/v1/health
 * @access  Public
 */
export const getHealthStatus = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    message: "ABD Live Alive API is running successfully",
    timestamp: new Date().toISOString(),
  });
});
