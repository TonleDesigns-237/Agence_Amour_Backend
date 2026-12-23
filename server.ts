import express from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./config/env";
import {
  apiLimiter,
  authLimiter,
  publicSubmissionLimiter,
} from "./security/rate-limits";
import articlesRouter from "./routes/article";
import authRouter from "./routes/auth";
import staffRouter from "./routes/staff";
import salespersonCodesRouter from "./routes/salesperson-codes";
import adminResetRouter from "./routes/admin-reset";
import backupRouter from "./routes/backup";
import publicRouter from "./routes/public";
import contactsRouter from "./routes/contacts";
import registrationsRouter from "./routes/registrations";
import appointmentsRouter from "./routes/appointments";
import {
  authenticateJWT,
  requireClearance,
  requirePermission,
} from "./middleware/auth";
import statsRouter from "./routes/stats";

const app = express();

// Trust only the deployment's first reverse proxy before reading client IPs.
if (env.isProduction) {
  app.set("trust proxy", 1);
}

// Harden API responses without applying a browser page policy to JSON routes.
app.use(
  helmet({
    contentSecurityPolicy: false,
    strictTransportSecurity: env.isProduction,
  }),
);

// Reject excessive API traffic before parsing request bodies.
app.use("/api", apiLimiter);

const allowedOrigins = [
  env.frontendUrl,
  env.dashboardUrl,
  env.frontendUrl?.replace("https://", "https://www."),
  ...(env.isProduction
    ? []
    : [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
      ]),
].filter(Boolean) as string[];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      if (!env.isProduction) return callback(null, true);
      return callback(new Error(`CORS blocked: ${origin}`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
  }),
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));
app.use(cookieParser());

mongoose.set("strictQuery", true);
mongoose.connection.on("connected", () => {
  console.log("Mongoose event: connected");
});
mongoose.connection.on("error", (err) => {
  console.error("Mongoose event: error", err);
});
mongoose.connection.on("disconnected", () => {
  console.warn("Mongoose event: disconnected");
});

mongoose
  .connect(env.mongoUri, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    connectTimeoutMS: 10000,
  })
  .then(() => console.log("Connected to MongoDB"))
  .catch((err) => {
    console.error("MongoDB connection error:");
    console.error("Name:", err.name);
    console.error("Message:", err.message);
    if (env.isProduction) process.exit(1);
  });

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    env: env.nodeEnv,
    uptime: process.uptime(),
    dbState: mongoose.connection.readyState,
  });
});

app.use("/api/auth", authLimiter, authRouter);

app.use(
  "/api/articles",
  authenticateJWT,
  requirePermission("articles"),
  articlesRouter,
);

app.use("/api/staff", authenticateJWT, requireClearance(1), staffRouter);
app.use(
  "/api/salesperson-codes",
  authenticateJWT,
  requireClearance(1),
  salespersonCodesRouter,
);

app.use("/api/admin", authenticateJWT, requireClearance(1), adminResetRouter);

app.use(
  "/api/backup",
  authenticateJWT,
  requirePermission("backups"),
  backupRouter,
);

app.use("/api/public", publicSubmissionLimiter, publicRouter);

app.use(
  "/api/contacts",
  authenticateJWT,
  requirePermission("inbox"),
  contactsRouter,
);

app.use(
  "/api/registrations",
  authenticateJWT,
  requirePermission("registrations"),
  registrationsRouter,
);

app.use(
  "/api/appointments",
  authenticateJWT,
  requirePermission("appointments"),
  appointmentsRouter,
);

app.use("/api/stats", authenticateJWT, requirePermission("home"), statsRouter);

app.use((req, res) => {
  res.status(404).json({ error: "Not found", path: req.originalUrl });
});

app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error("Express error:", err);
    const status = err.status || err.statusCode || 500;
    res.status(status).json({
      error: err.message || "Internal server error",
      name: err.name,
      stack: env.isProduction ? undefined : err.stack,
    });
  },
);

const server = app.listen(env.port, "0.0.0.0", () => {
  console.log(
    `Server running on http://0.0.0.0:${env.port} (${env.nodeEnv})`,
  );
});

const shutdown = (signal: string) => {
  console.log(`${signal} received, shutting down gracefully...`);
  server.close(() => {
    mongoose.connection.close(false).then(() => {
      console.log("MongoDB connection closed.");
      process.exit(0);
    });
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));