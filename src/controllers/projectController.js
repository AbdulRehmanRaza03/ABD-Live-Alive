import Project from "../models/Project.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { validateProjectInput, validateProjectUpdateInput } from "../validators/projectValidator.js";

const ALLOWED_PLATFORMS = ["streamlit", "render", "railway"];

/**
 * Throws 403 unless the requesting user owns the project or is an admin.
 * Centralizes the ownership rule so it can't drift between controllers.
 * Exported so other modules (e.g. monitoringController) can reuse this
 * exact check instead of duplicating access-control logic.
 */
export const assertProjectAccess = (project, user) => {
  const isOwner = project.user.equals(user._id);
  const isAdmin = user.role === "admin";

  if (!isOwner && !isAdmin) {
    throw new ApiError(403, "You are not authorized to access this project");
  }
};

/**
 * @desc    Create a new project (auto-detects platform from URL)
 * @route   POST /api/v1/projects
 * @access  Private (approved users only)
 */
export const createProject = asyncHandler(async (req, res) => {
  if (req.user.status !== "approved") {
    throw new ApiError(403, "Only approved users can create projects");
  }

  const { errors, platform } = validateProjectInput(req.body);
  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors,
    });
  }

  const { projectName, projectUrl } = req.body;

  const existingProject = await Project.findOne({ projectUrl });
  if (existingProject) {
    throw new ApiError(409, "This project URL has already been registered");
  }

  await Project.create({
    user: req.user._id,
    projectName: projectName.trim(),
    projectUrl: projectUrl.trim(),
    platform,
  });

  res.status(201).json({
    success: true,
    message: "Project added successfully",
  });
});

/**
 * @desc    Get all projects belonging to the logged-in user
 * @route   GET /api/v1/projects/my-projects
 * @access  Private
 */
export const getMyProjects = asyncHandler(async (req, res) => {
  const projects = await Project.find({ user: req.user._id }).sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    message: "Projects fetched successfully",
    data: { projects },
  });
});

/**
 * @desc    Get a single project's details (owner or admin only)
 * @route   GET /api/v1/projects/:id
 * @access  Private
 */
export const getProjectById = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  assertProjectAccess(project, req.user);

  res.status(200).json({
    success: true,
    message: "Project fetched successfully",
    data: { project },
  });
});

/**
 * @desc    Update a project's name and/or URL (owner or admin only)
 *          Re-validates the URL and re-detects the platform if URL changes.
 * @route   PATCH /api/v1/projects/:id
 * @access  Private
 */
export const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  assertProjectAccess(project, req.user);

  const { errors, updates } = validateProjectUpdateInput(req.body);
  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors,
    });
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, "Provide at least one field to update (projectName or projectUrl)");
  }

  if (updates.projectUrl && updates.projectUrl !== project.projectUrl) {
    const duplicate = await Project.findOne({ projectUrl: updates.projectUrl });
    if (duplicate) {
      throw new ApiError(409, "This project URL has already been registered");
    }
  }

  Object.assign(project, updates);
  await project.save();

  res.status(200).json({
    success: true,
    message: "Project updated successfully",
    data: { project },
  });
});

/**
 * @desc    Delete a project (owner or admin only)
 * @route   DELETE /api/v1/projects/:id
 * @access  Private
 */
export const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  assertProjectAccess(project, req.user);

  await project.deleteOne();

  res.status(200).json({
    success: true,
    message: "Project deleted successfully",
  });
});

/**
 * @desc    Get all projects across all users (paginated, newest first)
 * @route   GET /api/v1/projects/admin/all
 * @access  Private/Admin
 * Query:   ?page=1&limit=10
 */
export const getAllProjectsAdmin = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  const skip = (page - 1) * limit;

  const [projects, total] = await Promise.all([
    Project.find()
      .populate("user", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Project.countDocuments(),
  ]);

  res.status(200).json({
    success: true,
    message: "Projects fetched successfully",
    data: {
      projects,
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
 * @desc    Get all projects for a given platform
 * @route   GET /api/v1/projects/admin/platform/:platform
 * @access  Private/Admin
 */
export const getProjectsByPlatformAdmin = asyncHandler(async (req, res) => {
  const { platform } = req.params;

  if (!ALLOWED_PLATFORMS.includes(platform)) {
    throw new ApiError(400, `Invalid platform. Allowed values: ${ALLOWED_PLATFORMS.join(", ")}`);
  }

  const projects = await Project.find({ platform })
    .populate("user", "name email")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    message: `${platform} projects fetched successfully`,
    data: { projects },
  });
});
