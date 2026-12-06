import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import path from "path";
import articlesRouter from "./routes/article";
import authRouter from "./routes/auth";
import staffRouter from "./routes/staff";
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

dotenv.config();

const app = express();

const PORT = Number(process.env.PORT || 4000);
const isProd = process.env.NODE_ENV === "production";

/* ──────────────────────────────────────────────────────────────
   CORS — whitelist only
   ────────────────────────────────────────────────────────────── */
const allowedOrigins = [
  process.env.FRONTEND_URL,
  process.env.DASHBOARD_URL,
  process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL.replace("https://", "https://www.")
    : undefined,
  ...(isProd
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
      if (!isProd) return callback(null, true);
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

if (isProd) {
  app.set("trust proxy", 1);
}

/* ──────────────────────────────────────────────────────────────
   MongoDB
   ────────────────────────────────────────────────────────────── */
const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/agence-amour";

mongoose.set("strictQuery", true);
mongoose.connection.on("connected", () => {
  console.log("🟢 Mongoose event: connected");
});
mongoose.connection.on("error", (err) => {
  console.error("🔴 Mongoose event: error", err);
});
mongoose.connection.on("disconnected", () => {
  console.warn("🟡 Mongoose event: disconnected");
});

mongoose
  .connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    connectTimeoutMS: 10000,
  })
  .then(() => console.log("✅ Connected to MongoDB on VPS"))
  .catch((err) => {
    console.error("❌ MongoDB connection error:");
    console.error("Name:", err.name);
    console.error("Message:", err.message);
    if (isProd) process.exit(1);
  });

/* ──────────────────────────────────────────────────────────────
   Health check
   ────────────────────────────────────────────────────────────── */
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    env: process.env.NODE_ENV || "development",
    uptime: process.uptime(),
    dbState: mongoose.connection.readyState,
  });
});

/* ──────────────────────────────────────────────────────────────
   Routes
   ────────────────────────────────────────────────────────────── */
app.use("/api/auth", authRouter);

app.use(
  "/api/articles",
  authenticateJWT,
  requirePermission("articles"),
  articlesRouter,
);

app.use("/api/staff", authenticateJWT, requireClearance(1), staffRouter);

app.use(
  "/api/backup",
  authenticateJWT,
  requirePermission("backups"),
  backupRouter,
);

app.use("/api/public", publicRouter);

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

/* ──────────────────────────────────────────────────────────────
   Static uploads
   ────────────────────────────────────────────────────────────── */
app.use(
  "/uploads",
  express.static(path.join(process.cwd(), "uploads"), {
    maxAge: "7d",
    fallthrough: true,
  }),
);

/* ──────────────────────────────────────────────────────────────
   404 for unknown API routes
   ────────────────────────────────────────────────────────────── */
app.use((req, res) => {
  res.status(404).json({ error: "Not found", path: req.originalUrl });
});

/* ──────────────────────────────────────────────────────────────
   Global Error Handler
   ────────────────────────────────────────────────────────────── */
app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error("🔴 EXPRESS ERROR HANDLER:");
    console.error(err);
    const status = err.status || err.statusCode || 500;
    res.status(status).json({
      error: err.message || "Internal server error",
      name: err.name,
      stack: isProd ? undefined : err.stack,
    });
  },
);

/* ──────────────────────────────────────────────────────────────
   Listen
   ────────────────────────────────────────────────────────────── */
const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `🚀 Server running on http://0.0.0.0:${PORT} (${isProd ? "production" : "development"})`,
  );
});

/* ──────────────────────────────────────────────────────────────
   Graceful shutdown
   ────────────────────────────────────────────────────────────── */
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
