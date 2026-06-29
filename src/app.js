import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

import healthRoutes from "./routes/healthRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import monitoringRoutes from "./routes/monitoringRoutes.js";
import notFoundMiddleware from "./middleware/notFoundMiddleware.js";
import errorMiddleware from "./middleware/errorMiddleware.js";

const app = express();

/**
 * --------------------------------------------------------------
 * Security Middleware
 * --------------------------------------------------------------
 */
app.use(helmet());

// CORS - open for development, ready for future frontend integration
app.use(
  cors({
    origin: "*", // TODO: restrict to specific frontend origin in production
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Rate Limiting - protect API from excessive requests
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests, please try again later.",
  },
});
app.use(apiLimiter);

/**
 * --------------------------------------------------------------
 * Body Parsing Middleware
 * --------------------------------------------------------------
 */
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

/**
 * --------------------------------------------------------------
 * Logging Middleware
 * --------------------------------------------------------------
 */
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
} else {
  app.use(morgan("combined"));
}

/**
 * --------------------------------------------------------------
 * API Routes (versioned)
 * --------------------------------------------------------------
 */
const API_BASE = "/api/v1";

app.use(`${API_BASE}/health`, healthRoutes);
app.use(`${API_BASE}/auth`, authRoutes);
app.use(`${API_BASE}/admin`, adminRoutes);
app.use(`${API_BASE}/projects`, projectRoutes);
app.use(`${API_BASE}/monitoring`, monitoringRoutes);

/**
 * --------------------------------------------------------------
 * Error Handling Middleware (must be last)
 * --------------------------------------------------------------
 */
app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
