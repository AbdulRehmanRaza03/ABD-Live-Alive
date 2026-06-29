import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import generateToken from "../utils/generateToken.js";
import { validateRegisterInput, validateLoginInput } from "../validators/authValidator.js";

/**
 * @desc    Register a new user (status defaults to "pending")
 * @route   POST /api/v1/auth/register
 * @access  Public
 */
export const registerUser = asyncHandler(async (req, res) => {
  const errors = validateRegisterInput(req.body);
  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors,
    });
  }

  const { name, email, password, githubProfile } = req.body;

  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    throw new ApiError(409, "An account with this email already exists");
  }

  // Password is hashed automatically via the pre("save") hook on the model.
  // Role defaults to "user" and status defaults to "pending" per schema.
  await User.create({ name, email, password, githubProfile });

  res.status(201).json({
    success: true,
    message: "Registration successful. Your account is pending admin approval.",
  });
});

/**
 * @desc    Authenticate user and return JWT (only if approved)
 * @route   POST /api/v1/auth/login
 * @access  Public
 */
export const loginUser = asyncHandler(async (req, res) => {
  const errors = validateLoginInput(req.body);
  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors,
    });
  }

  const { email, password } = req.body;

  // password field has select:false on the schema, request it explicitly
  const user = await User.findOne({ email: email.toLowerCase() }).select("+password");

  if (!user) {
    throw new ApiError(401, "Invalid email or password");
  }

  const isPasswordCorrect = await user.comparePassword(password);
  if (!isPasswordCorrect) {
    throw new ApiError(401, "Invalid email or password");
  }

  if (user.status === "pending") {
    return res.status(403).json({
      success: false,
      message: "Your account is waiting for admin approval.",
    });
  }

  if (user.status === "rejected") {
    return res.status(403).json({
      success: false,
      message: "Your account has been rejected by the administrator.",
    });
  }

  if (user.status === "disabled") {
    return res.status(403).json({
      success: false,
      message: "Your account has been disabled. Please contact the administrator.",
    });
  }

  // status === "approved" from here on
  const token = generateToken(user);

  res.status(200).json({
    success: true,
    message: "Login successful",
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});

/**
 * @desc    Get currently authenticated user's profile
 * @route   GET /api/v1/auth/me
 * @access  Private (requires valid JWT)
 */
export const getMe = asyncHandler(async (req, res) => {
  // req.user is attached by the protect() middleware
  const user = req.user;

  res.status(200).json({
    success: true,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
    },
  });
});
