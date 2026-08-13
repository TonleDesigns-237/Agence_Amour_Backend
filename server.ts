import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import articlesRouter from "./routes/article";
import authRouter from "./routes/auth";
import staffRouter from "./routes/staff";
import path from "path";
import backupRouter from "./routes/backup";
import publicRouter from "./routes/public";
import contactsRouter from "./routes/contacts";
import registrationsRouter from "./routes/registrations";
import appointmentsRouter from "./routes/appointments";
import { authenticateJWT, requireClearance } from "./middleware/auth";
import statsRouter from "./routes/stats";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// 1. Read allowed origins dynamically from environment variables
const allowedOrigins = [
  process.env.FRONTEND_URL || "http://localhost:3000",
  process.env.DASHBOARD_URL || "http://localhost:3001",
];

// 2. CORS configuration dynamically matching your frontend applications
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps or curl)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      } else {
        return callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(express.json());
app.use(cookieParser());

mongoose
  .connect(
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/agence-amour",
    {
      serverSelectionTimeoutMS: 30000, // Wait 30 seconds for the first connection to establish
    },
  )
  .then(() => console.log("Connected to MongoDB"))
  .catch((err) => console.error("MongoDB connection error:", err));

// Mount routes
app.use("/api/auth", authRouter);
app.use("/api/articles", articlesRouter);
app.use("/api/staff", staffRouter);
app.use("/api/backup", backupRouter);
app.use("/api/public", publicRouter);
app.use("/api/contacts", contactsRouter);
app.use("/api/registrations", registrationsRouter);

// Protect appointments with your official authenticateJWT middleware
app.use(
  "/api/appointments",
  authenticateJWT,
  requireClearance(2),
  appointmentsRouter,
);

// Mount your stats analytics route with level 2 clearance protection
app.use("/api/stats", authenticateJWT, requireClearance(2), statsRouter);

app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
