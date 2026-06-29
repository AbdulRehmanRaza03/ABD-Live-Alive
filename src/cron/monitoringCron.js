import cron from "node-cron";
import Project from "../models/Project.js";
import { runProjectCheck } from "../services/monitoringService.js";

/**
 * In-memory scheduler state. Intentionally NOT persisted to the database —
 * pause()/resume() are runtime-only, exactly as the spec asks for, and reset
 * to the .env defaults on every server restart.
 */
const state = {
  enabled: process.env.MONITORING_ENABLED !== "false", // default true unless explicitly disabled
  intervalMinutes: clampInterval(parseInt(process.env.MONITORING_INTERVAL_MINUTES, 10)),
  batchSize: Math.max(parseInt(process.env.MONITORING_BATCH_SIZE, 10) || 20, 1),
  isRunning: false, // the in-memory lock — prevents overlapping cycles
  lastRun: null,
  lastCompleted: null,
  projectsProcessed: 0,
  successfulProjects: 0,
  failedProjects: 0,
};

/**
 * node-cron's minute field only supports 0–59 (it can't natively express
 * "every 90 minutes"). Clamp to a sane range and fall back to 30 on bad input.
 */
function clampInterval(value) {
  if (Number.isInteger(value) && value >= 1 && value <= 59) {
    return value;
  }
  return 30;
}

let cronTask = null; // the active node-cron ScheduledTask, so we can stop() it on shutdown

/**
 * Runs one full monitoring cycle: fetches all `active` projects in batches
 * (never loading the whole collection into memory) and checks each project
 * sequentially within its batch via the existing runProjectCheck() service —
 * no monitoring logic is duplicated here, only orchestration.
 *
 * @param {{ force?: boolean }} options - force=true bypasses the enabled flag
 *   (used by the manual "/scheduler/run" admin endpoint).
 * @returns {Promise<{ skipped: boolean, reason?: string, processed?: number, successful?: number, failed?: number }>}
 */
export const runMonitoringCycle = async ({ force = false } = {}) => {
  if (!state.enabled && !force) {
    console.log("⏸️  Monitoring cycle skipped — scheduler is currently paused/disabled.");
    return { skipped: true, reason: "disabled" };
  }

  if (state.isRunning) {
    console.warn("⚠️  Monitoring cycle already in progress — skipping this trigger to avoid overlap.");
    return { skipped: true, reason: "already_running" };
  }

  state.isRunning = true;
  state.lastRun = new Date();

  let processed = 0;
  let successful = 0;
  let failed = 0;

  console.log("🔄 Monitoring cycle started...");

  try {
    const { batchSize } = state;
    let page = 0;

    // Paginate through active projects batch-by-batch instead of Project.find()
    // with no limit — keeps memory flat regardless of how many projects exist.
    while (true) {
      const projects = await Project.find({ status: "active" })
        .skip(page * batchSize)
        .limit(batchSize);
      // Note: intentionally NOT using .lean() here — runProjectCheck() mutates
      // and saves each document, which requires a real Mongoose document.

      if (projects.length === 0) {
        break;
      }

      // Sequential processing inside the batch (no Promise.all) so a flood of
      // slow/unresponsive projects can't spike memory or open sockets at once.
      for (const project of projects) {
        processed += 1;
        try {
          // eslint-disable-next-line no-await-in-loop
          const result = await runProjectCheck(project);
          if (result.success) {
            successful += 1;
          } else {
            failed += 1;
          }
        } catch (error) {
          failed += 1;
          console.error(`❌ Monitoring check threw for project ${project._id}:`, error.message);
        }
      }

      if (projects.length < batchSize) {
        break; // last (partial) page reached
      }
      page += 1;
    }

    state.projectsProcessed = processed;
    state.successfulProjects = successful;
    state.failedProjects = failed;
    state.lastCompleted = new Date();

    console.log(
      `✅ Monitoring cycle completed — ${processed} project(s) processed (${successful} ok, ${failed} failed).`
    );
  } catch (error) {
    console.error("❌ Monitoring cycle crashed:", error.message);
  } finally {
    state.isRunning = false;
  }

  return { skipped: false, processed, successful, failed };
};

/**
 * Initializes the cron schedule on server startup. Idempotent — calling it
 * twice is a no-op (logs a warning instead of double-scheduling).
 */
export const initScheduler = () => {
  if (cronTask) {
    console.warn("⚠️  Monitoring scheduler already initialized — skipping re-init.");
    return;
  }

  console.log("🗓️  Monitoring Scheduler");
  console.log(`   Monitoring Enabled : ${state.enabled}`);
  console.log(`   Monitoring Interval: every ${state.intervalMinutes} minute(s)`);
  console.log(`   Batch Size         : ${state.batchSize}`);

  const cronExpression = `*/${state.intervalMinutes} * * * *`;

  cronTask = cron.schedule(cronExpression, () => {
    runMonitoringCycle().catch((error) => {
      console.error("❌ Unhandled error in scheduled monitoring cycle:", error.message);
    });
  });

  console.log(`🚀 Monitoring scheduler started (cron pattern: "${cronExpression}")`);
};

/**
 * Stops the cron schedule. Called on SIGINT/SIGTERM for a clean shutdown.
 */
export const stopScheduler = () => {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
    console.log("🛑 Monitoring scheduler stopped.");
  }
};

/** Pauses automatic monitoring at runtime only (does not touch .env). */
export const pauseScheduler = () => {
  state.enabled = false;
  console.log("⏸️  Monitoring paused (runtime only — will reset to .env default on restart).");
};

/** Resumes automatic monitoring at runtime. */
export const resumeScheduler = () => {
  state.enabled = true;
  console.log("▶️  Monitoring resumed.");
};

/** Triggers an immediate monitoring cycle, bypassing the enabled/paused flag. */
export const triggerManualRun = () => runMonitoringCycle({ force: true });

/** Read-only snapshot of scheduler state, used by the admin status endpoint. */
export const getSchedulerStatus = () => ({ ...state });
