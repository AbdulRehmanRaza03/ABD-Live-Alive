import dotenv from "dotenv";
dotenv.config();

import app from "./app.js";
import connectDB from "./config/database.js";
import seedAdminUser from "./utils/seedAdmin.js";
import { initScheduler, stopScheduler } from "./cron/monitoringCron.js";

const PORT = process.env.PORT || 5000;

/**
 * Connect to DB first, seed the admin account, start the monitoring
 * scheduler, then start the server. Server entry point is kept separate
 * from app configuration so app.js can be reused/imported (e.g. for
 * testing) without triggering a real network listener or cron job.
 */
const startServer = async () => {
  await connectDB();
  await seedAdminUser();
  initScheduler();

  const server = app.listen(PORT, () => {
    console.log(`🚀 ABD Live Alive API running on port ${PORT} [${process.env.NODE_ENV || "development"}]`);
  });

  /**
   * Graceful shutdown: stop accepting new monitoring cron ticks first,
   * then close the HTTP server, then exit. Keeps in-flight requests and
   * any in-progress monitoring cycle from being killed mid-write.
   */
  const shutdown = (signal) => {
    console.log(`\n🛑 ${signal} received. Shutting down gracefully...`);
    stopScheduler();
    server.close(() => {
      console.log("✅ HTTP server closed.");
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
};

startServer();
