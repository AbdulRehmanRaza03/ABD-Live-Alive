import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";
import {
  checkProjectNow,
  getProjectHealth,
  getProjectLogs,
  getAdminOverview,
  getSchedulerStatusHandler,
  triggerSchedulerRun,
  pauseSchedulerHandler,
  resumeSchedulerHandler,
} from "../controllers/monitoringController.js";

const router = express.Router();

// Every monitoring route requires a logged-in user
router.use(protect);

// Admin-only — placed first for readability; differing path shape
// ("/admin/..." vs "/project/:projectId") prevents any collision.
router.get("/admin/overview", authorize("admin"), getAdminOverview);
router.get("/admin/scheduler", authorize("admin"), getSchedulerStatusHandler);
router.post("/admin/scheduler/run", authorize("admin"), triggerSchedulerRun);
router.post("/admin/scheduler/pause", authorize("admin"), pauseSchedulerHandler);
router.post("/admin/scheduler/resume", authorize("admin"), resumeSchedulerHandler);

router.post("/check/:projectId", checkProjectNow);
router.get("/project/:projectId", getProjectHealth);
router.get("/project/:projectId/logs", getProjectLogs);

export default router;
