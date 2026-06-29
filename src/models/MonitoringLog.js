import mongoose from "mongoose";

const monitoringLogSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: [true, "Monitoring log must belong to a project"],
    },
    statusCode: {
      type: Number,
      default: null, // null when the request never received a response (timeout/DNS/connection failure)
    },
    responseTime: {
      type: Number, // milliseconds
    },
    success: {
      type: Boolean,
      required: true,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    checkedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true, // adds createdAt, updatedAt
  }
);

// Logs are almost always queried by project (latest-first), so index both
// the foreign key and the sort field to keep that query cheap as logs grow.
monitoringLogSchema.index({ project: 1 });
monitoringLogSchema.index({ checkedAt: -1 });

const MonitoringLog = mongoose.model("MonitoringLog", monitoringLogSchema);

export default MonitoringLog;
