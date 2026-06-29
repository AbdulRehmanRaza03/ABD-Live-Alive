import Project from "../models/Project.js";
import MonitoringLog from "../models/MonitoringLog.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { assertProjectAccess } from "./projectController.js";
import { runProjectCheck } from "../services/monitoringService.js";
import {
  getSchedulerStatus,
  triggerManualRun,
  pauseScheduler,
  resumeScheduler,
} from "../cron/monitoringCron.js";

/**
 * @desc    Run a health check against a project immediately
 * @route   POST /api/v1/monitoring/check/:projectId
 * @access  Private (project owner or admin)
 */
export const checkProjectNow = asyncHandler(async (req, res) => {
  // Needs to be a full (non-lean) document — runProjectCheck mutates + saves it.
  const project = await Project.findById(req.params.projectId);
  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  assertProjectAccess(project, req.user);

  const result = await runProjectCheck(project);

  res.status(200).json({
    success: true,
    message: "Project checked successfully",
    data: {
      isOnline: project.isOnline,
      statusCode: result.statusCode,
      responseTime: result.responseTime,
      uptimePercentage: project.uptimePercentage,
      errorMessage: result.errorMessage,
    },
  });
});

/**
 * @desc    Get a project's current health/uptime stats
 * @route   GET /api/v1/monitoring/project/:projectId
 * @access  Private (project owner or admin)
 */
export const getProjectHealth = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.projectId).lean();
  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  assertProjectAccess(project, req.user);

  res.status(200).json({
    success: true,
    message: "Project health fetched successfully",
    data: {
      projectName: project.projectName,
      platform: project.platform,
      isOnline: project.isOnline,
      uptimePercentage: project.uptimePercentage,
      lastStatusCode: project.lastStatusCode,
      lastResponseTime: project.lastResponseTime,
      successfulChecks: project.successfulChecks,
      failedChecks: project.failedChecks,
      totalChecks: project.totalChecks,
    },
  });
});

/**
 * @desc    Get a project's monitoring log history (paginated, newest first)
 * @route   GET /api/v1/monitoring/project/:projectId/logs
 * @access  Private (project owner or admin)
 * Query:   ?page=1&limit=10
 */
export const getProjectLogs = asyncHandler(async (req, res) => {
  // Only the fields assertProjectAccess needs — avoids pulling the whole document.
  const project = await Project.findById(req.params.projectId).select("user").lean();
  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  assertProjectAccess(project, req.user);

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  const skip = (page - 1) * limit;

  const [logs, total] = await Promise.all([
    MonitoringLog.find({ project: project._id })
      .sort({ checkedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    MonitoringLog.countDocuments({ project: project._id }),
  ]);

  res.status(200).json({
    success: true,
    message: "Monitoring logs fetched successfully",
    data: {
      logs,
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
 * @desc    Aggregate monitoring stats across all projects
 * @route   GET /api/v1/monitoring/admin/overview
 * @access  Private/Admin
 */
export const getAdminOverview = asyncHandler(async (req, res) => {
  const [totalProjects, onlineProjects, offlineProjects, aggregatedStats] = await Promise.all([
    Project.countDocuments(),
    Project.countDocuments({ isOnline: true }),
    Project.countDocuments({ isOnline: false }),
    Project.aggregate([
      {
        $group: {
          _id: null,
          totalChecks: { $sum: "$totalChecks" },
          successfulChecks: { $sum: "$successfulChecks" },
          failedChecks: { $sum: "$failedChecks" },
        },
      },
    ]),
  ]);

  const { totalChecks = 0, successfulChecks = 0, failedChecks = 0 } = aggregatedStats[0] || {};

  res.status(200).json({
    success: true,
    message: "Monitoring overview fetched successfully",
    data: {
      totalProjects,
      onlineProjects,
      offlineProjects,
      totalChecks,
      successfulChecks,
      failedChecks,
    },
  });
});

/**
 * @desc    Get current scheduler state (enabled, interval, batch size, stats)
 * @route   GET /api/v1/monitoring/admin/scheduler
 * @access  Private/Admin
 */
export const getSchedulerStatusHandler = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    message: "Scheduler status fetched successfully",
    data: getSchedulerStatus(),
  });
});

/**
 * @desc    Trigger a full monitoring cycle immediately (reuses scheduler logic)
 * @route   POST /api/v1/monitoring/admin/scheduler/run
 * @access  Private/Admin
 */
export const triggerSchedulerRun = asyncHandler(async (req, res) => {
  const result = await triggerManualRun();

  if (result.skipped) {
    throw new ApiError(409, "A monitoring cycle is already running. Please wait for it to complete.");
  }

  res.status(200).json({
    success: true,
    message: "Monitoring cycle triggered successfully",
    data: result,
  });
});

/**
 * @desc    Pause automatic monitoring (runtime only)
 * @route   POST /api/v1/monitoring/admin/scheduler/pause
 * @access  Private/Admin
 */
export const pauseSchedulerHandler = asyncHandler(async (req, res) => {
  pauseScheduler();

  res.status(200).json({
    success: true,
    message: "Monitoring paused",
    data: getSchedulerStatus(),
  });
});

/**
 * @desc    Resume automatic monitoring
 * @route   POST /api/v1/monitoring/admin/scheduler/resume
 * @access  Private/Admin
 */
export const resumeSchedulerHandler = asyncHandler(async (req, res) => {
  resumeScheduler();

  res.status(200).json({
    success: true,
    message: "Monitoring resumed",
    data: getSchedulerStatus(),
  });
});
