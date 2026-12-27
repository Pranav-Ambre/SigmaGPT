import dns from "dns";
dns.setServers(["1.1.1.1", "8.8.8.8"]);

import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { rateLimit } from "express-rate-limit";
import "dotenv/config";

import passport from "./config/passport.js";
import authRoute from "./routes/auth.js";
import chatRoute from "./routes/chat.js";
import csrfClientIdentifier from "./middleware/csrfClientIdentifier.js";
import validateEnvironment from "./config/env.js";

// Validate required environment variables
validateEnvironment();

const app = express();
const PORT = process.env.PORT || 8080;
const isProduction = process.env.NODE_ENV === "production";

// ===============================
// CORS CONFIGURATION
// ===============================

const configuredOrigins = (
  process.env.CLIENT_URLS ||
  process.env.CLIENT_URL ||
  ""
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// Allow localhost during development
const allowedOrigins = [
  ...configuredOrigins,
  ...(!isProduction ? ["http://localhost:5173"] : []),
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server requests and health checks
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.warn(`Blocked CORS origin: ${origin}`);
      return callback(null, false);
    },

    credentials: true,

    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],

    allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token"],
  }),
);

// ===============================
// SECURITY MIDDLEWARE
// ===============================

app.use(helmet());

// ===============================
// GENERAL MIDDLEWARE
// ===============================

app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());
app.use(csrfClientIdentifier);

// Initialize Passport
app.use(passport.initialize());

// ===============================
// AUTH RATE LIMITER
// ===============================

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isProduction ? 30 : 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many authentication requests. Please try again later.",
  },
});

// ===============================
// API ROUTES
// ===============================

app.use("/api/auth", authLimiter, authRoute);

app.use("/api", chatRoute);

// ===============================
// HEALTH CHECK
// ===============================

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "SigmaGPT Backend is running",
  });
});

// ===============================
// ERROR HANDLER
// ===============================

app.use((err, req, res, next) => {
  console.error("Server error:", err);

  if (err.code === "EBADCSRFTOKEN") {
    return res.status(403).json({
      success: false,
      message: "Invalid or missing CSRF token",
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body",
    });
  }

  if (err.status === 413) {
    return res.status(413).json({
      success: false,
      message: "Request payload is too large",
    });
  }

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

// ===============================
// DATABASE CONNECTION
// ===============================

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log("Connected with Database!!");

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
};

connectDB();

// ===============================
// GRACEFUL SHUTDOWN
// ===============================

let isShuttingDown = false;

const shutdown = async (signal) => {
  if (isShuttingDown) return;

  isShuttingDown = true;
  console.log(`${signal} received. Closing server...`);

  try {
    await mongoose.connection.close();
    console.log("MongoDB connection closed.");
    process.exit(0);
  } catch (error) {
    console.error("Error during shutdown:", error);
    process.exit(1);
  }
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
