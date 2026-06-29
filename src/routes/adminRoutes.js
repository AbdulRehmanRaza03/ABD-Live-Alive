import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";
import {
  getAllUsers,
  getPendingUsers,
  getApprovedUsers,
  getRejectedUsers,
  approveUser,
  rejectUser,
  disableUser,
  enableUser,
  getAnalytics,
} from "../controllers/adminController.js";

const router = express.Router();

// Every route below requires a valid JWT AND the "admin" role
router.use(protect, authorize("admin"));

// User listing
router.get("/users", getAllUsers);
router.get("/users/pending", getPendingUsers);
router.get("/users/approved", getApprovedUsers);
router.get("/users/rejected", getRejectedUsers);

// User approval workflow
router.patch("/users/:id/approve", approveUser);
router.patch("/users/:id/reject", rejectUser);
router.patch("/users/:id/disable", disableUser);
router.patch("/users/:id/enable", enableUser);

// Analytics
router.get("/analytics", getAnalytics);

export default router;
