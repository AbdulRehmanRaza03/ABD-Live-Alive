import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";
import {
  createProject,
  getMyProjects,
  getProjectById,
  updateProject,
  deleteProject,
  getAllProjectsAdmin,
  getProjectsByPlatformAdmin,
} from "../controllers/projectController.js";

const router = express.Router();

// Every project route requires a logged-in user
router.use(protect);

router.post("/", createProject);
router.get("/my-projects", getMyProjects);

// Admin-only routes — placed before "/:id" for readability; the differing
// segment counts already prevent any routing collision with "/:id".
router.get("/admin/all", authorize("admin"), getAllProjectsAdmin);
router.get("/admin/platform/:platform", authorize("admin"), getProjectsByPlatformAdmin);

router.get("/:id", getProjectById);
router.patch("/:id", updateProject);
router.delete("/:id", deleteProject);

export default router;
