import dns from "dns";
dns.setServers(["1.1.1.1", "8.8.8.8"]);

import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import {rateLimit} from "express-rate-limit";
import "dotenv/config";

import passport from "./config/passport.js";
import authRoute from "./routes/auth.js";
import chatRoute from "./routes/chat.js";
import csrfClientIdentifier from "./middleware/csrfClientIdentifier.js";
import validateEnvironment from "./config/env.js";

validateEnvironment();
const app = express();
const PORT = process.env.PORT || 8080;

// ===============================
// SECURITY MIDDLEWARE
// ===============================

app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token"],
  }),
);

// ===============================
// GENERAL MIDDLEWARE
// ===============================

app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());
app.use(csrfClientIdentifier);

// Initialize Passport
app.use(passport.initialize());

// ===============================
// AUTH RATE LIMITERS
// ===============================

const isProduction = process.env.NODE_ENV === "production";

// General authentication limiter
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
  res.json({
    success: true,
    message: "SigmaGPT Backend is running",
  });
});

// ===============================
// ERROR HANDLER
// ===============================

app.use((err, req, res, next) => {
  console.error("Server error:", err);

  // CSRF validation error
  if (err.code === "EBADCSRFTOKEN") {
    return res.status(403).json({
      success: false,
      message: "Invalid or missing CSRF token",
    });
  }

  // Invalid JSON request
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body",
    });
  }

  // Payload too large
  if (err.status === 413) {
    return res.status(413).json({
      success: false,
      message: "Request payload is too large",
    });
  }

  // Default server error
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
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
};

connectDB();

// Clean Database Shutdown

const shutdown = async (signal) => {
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
