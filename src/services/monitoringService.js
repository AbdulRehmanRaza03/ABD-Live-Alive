import axios from "axios";
import MonitoringLog from "../models/MonitoringLog.js";

const REQUEST_TIMEOUT_MS = 15000; // 15 seconds

/**
 * Sends a GET request to a project's URL and measures the outcome.
 * Pure I/O function — does not touch the database or the Project document.
 * Always resolves (never throws) with a standardized result shape, whether
 * the request succeeded, returned an error status, timed out, failed DNS
 * resolution, or had its connection refused.
 *
 * Success rule: HTTP status 200–399 → success = true
 * Failure rule: HTTP status 400+, timeout, DNS failure, connection/network
 *               failure → success = false
 *
 * @param {Object} project - Mongoose Project document (needs projectUrl)
 * @returns {Promise<{success:boolean, statusCode:number|null, responseTime:number, errorMessage:string|null}>}
 */
export const checkProject = async (project) => {
  const startedAt = Date.now();

  try {
    // validateStatus always returns true so axios never throws on 4xx/5xx —
    // we classify success/failure ourselves from the status code below,
    // which keeps the try/catch focused purely on transport-level failures.
    const response = await axios.get(project.projectUrl, {
      timeout: REQUEST_TIMEOUT_MS,
      validateStatus: () => true,
    });

    const responseTime = Date.now() - startedAt;
    const statusCode = response.status;
    const success = statusCode >= 200 && statusCode < 400;

    return {
      success,
      statusCode,
      responseTime,
      errorMessage: success ? null : `Received HTTP status ${statusCode}`,
    };
  } catch (error) {
    const responseTime = Date.now() - startedAt;
    let errorMessage = "Connection failed";

    if (error.code === "ECONNABORTED" || /timeout/i.test(error.message || "")) {
      errorMessage = "Request timed out";
    } else if (error.code === "ENOTFOUND") {
      errorMessage = "DNS lookup failed";
    } else if (error.code === "ECONNREFUSED") {
      errorMessage = "Connection refused";
    } else if (error.message) {
      errorMessage = error.message;
    }

    return {
      success: false,
      statusCode: null,
      responseTime,
      errorMessage,
    };
  }
};

/**
 * Runs a health check against a project, persists a MonitoringLog entry,
 * and updates the project's rolling stats (uptime %, isOnline, last*).
 *
 * This is the single reusable entry point for triggering a check — used by
 * the manual check endpoint in Phase 5A and intended to be reused as-is by
 * the Phase 5B cron scheduler, so all stat-update logic lives here once.
 *
 * @param {Object} project - Mongoose Project document (will be mutated + saved)
 * @returns {Promise<Object>} the raw check result from checkProject()
 */
export const runProjectCheck = async (project) => {
  const result = await checkProject(project);

  await MonitoringLog.create({
    project: project._id,
    statusCode: result.statusCode,
    responseTime: result.responseTime,
    success: result.success,
    errorMessage: result.errorMessage,
  });

  project.lastChecked = new Date();
  project.lastResponseTime = result.responseTime;
  project.lastStatusCode = result.statusCode;
  project.totalChecks += 1;

  if (result.success) {
    project.successfulChecks += 1;
  } else {
    project.failedChecks += 1;
  }

  project.isOnline = result.success;
  project.uptimePercentage =
    project.totalChecks > 0
      ? Number(((project.successfulChecks / project.totalChecks) * 100).toFixed(2))
      : 100;

  await project.save();

  return result;
};
