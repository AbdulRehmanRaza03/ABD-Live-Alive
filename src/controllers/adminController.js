import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

const PUBLIC_USER_FIELDS = "name email role status createdAt";

/**
 * @desc    Get all users (paginated, newest first)
 * @route   GET /api/v1/admin/users
 * @access  Private/Admin
 * Query:   ?page=1&limit=10
 */
export const getAllUsers = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find().select(PUBLIC_USER_FIELDS).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(),
  ]);

  res.status(200).json({
    success: true,
    message: "Users fetched successfully",
    data: {
      users,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    },
  });
});

/**
 * Factory for status-filtered user list endpoints (pending/approved/rejected).
 * Keeps controllers thin and avoids duplicating the same query logic three times.
 */
const getUsersByStatus = (status) =>
  asyncHandler(async (req, res) => {
    const users = await User.find({ status }).select(PUBLIC_USER_FIELDS).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      message: `${status.charAt(0).toUpperCase() + status.slice(1)} users fetched successfully`,
      data: { users },
    });
  });

/** @route GET /api/v1/admin/users/pending  @access Private/Admin */
export const getPendingUsers = getUsersByStatus("pending");

/** @route GET /api/v1/admin/users/approved @access Private/Admin */
export const getApprovedUsers = getUsersByStatus("approved");

/** @route GET /api/v1/admin/users/rejected @access Private/Admin */
export const getRejectedUsers = getUsersByStatus("rejected");

/**
 * Factory for status-transition endpoints (approve/reject/disable/enable).
 * Loads the target user once, applies a guard against self-disable, then
 * updates status and saves — shared by all four PATCH routes below.
 */
const updateUserStatus = (newStatus, successMessage) =>
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const user = await User.findById(id);
    if (!user) {
      throw new ApiError(404, "User not found");
    }

    // Safety guard: an admin should never be able to lock themselves out
    if (newStatus === "disabled" && user._id.equals(req.user._id)) {
      throw new ApiError(400, "You cannot disable your own account");
    }

    user.status = newStatus;
    await user.save();

    res.status(200).json({
      success: true,
      message: successMessage,
    });
  });

/** @route PATCH /api/v1/admin/users/:id/approve @access Private/Admin */
export const approveUser = updateUserStatus("approved", "User approved successfully");

/** @route PATCH /api/v1/admin/users/:id/reject  @access Private/Admin */
export const rejectUser = updateUserStatus("rejected", "User rejected successfully");

/** @route PATCH /api/v1/admin/users/:id/disable @access Private/Admin */
export const disableUser = updateUserStatus("disabled", "User disabled successfully");

/** @route PATCH /api/v1/admin/users/:id/enable  @access Private/Admin */
export const enableUser = updateUserStatus("approved", "User enabled successfully");

/**
 * @desc    Aggregate user counts by status/role
 * @route   GET /api/v1/admin/analytics
 * @access  Private/Admin
 */
export const getAnalytics = asyncHandler(async (req, res) => {
  const [totalUsers, pendingUsers, approvedUsers, rejectedUsers, disabledUsers, adminUsers] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ status: "pending" }),
    User.countDocuments({ status: "approved" }),
    User.countDocuments({ status: "rejected" }),
    User.countDocuments({ status: "disabled" }),
    User.countDocuments({ role: "admin" }),
  ]);

  res.status(200).json({
    success: true,
    message: "Analytics fetched successfully",
    data: {
      totalUsers,
      pendingUsers,
      approvedUsers,
      rejectedUsers,
      disabledUsers,
      adminUsers,
    },
  });
});
