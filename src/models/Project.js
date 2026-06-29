import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Project must belong to a user"],
    },
    projectName: {
      type: String,
      required: [true, "Project name is required"],
      trim: true,
    },
    projectUrl: {
      type: String,
      required: [true, "Project URL is required"],
      unique: true,
      trim: true,
    },
    platform: {
      type: String,
      enum: ["streamlit", "render", "railway"],
      required: [true, "Platform is required"],
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
    // --- Monitoring stats (Phase 5A) ---
    isOnline: {
      type: Boolean,
      default: true,
    },
    successfulChecks: {
      type: Number,
      default: 0,
    },
    failedChecks: {
      type: Number,
      default: 0,
    },
    uptimePercentage: {
      type: Number,
      default: 100,
    },
    lastStatusCode: {
      type: Number,
      default: null,
    },
    // Updated by the monitoring engine (src/services/monitoringService.js)
    // on every manual check (Phase 5A) and future scheduled check (Phase 5B).
    lastChecked: {
      type: Date,
      default: null,
    },
    lastResponseTime: {
      type: Number,
      default: null,
    },
    totalChecks: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true, // adds createdAt, updatedAt
  }
);

// projectUrl already gets a unique index from `unique: true` above.
// user + platform are indexed explicitly to keep ownership lookups and
// future monitoring-engine queries (e.g. "all active streamlit projects") fast.
projectSchema.index({ user: 1 });
projectSchema.index({ platform: 1 });

const Project = mongoose.model("Project", projectSchema);

export default Project;
