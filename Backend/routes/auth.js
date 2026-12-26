import express from "express";
import passport from "../config/passport.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";
import crypto from "crypto";
import {
  generateCsrfToken,
  doubleCsrfProtection,
} from "../middleware/csrfMiddleware.js";
import RefreshToken from "../models/RefreshToken.js";

import {
  generateRefreshToken,
  hashRefreshToken,
  getRefreshTokenExpiry,
  verifyRefreshToken,
} from "../utils/refreshToken.js";
import loginLimiter from "../middleware/loginLimiter.js";

const router = express.Router();

// Cookie configuration
const isProduction = process.env.NODE_ENV === "production";

// Access token cookie
const accessCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  maxAge: 15 * 60 * 1000,
  path: "/",
};

// Refresh token cookie
const refreshCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/api/auth",
};

// Generate access token
const generateAccessToken = (userId) => {
  return jwt.sign({}, process.env.JWT_ACCESS_SECRET, {
    subject: userId.toString(),
    expiresIn: "15m",
    issuer: "sigmagpt",
    audience: "sigmagpt-client",
  });
};

// ===============================
// GET CSRF TOKEN
// ===============================

router.get("/csrf-token", (req, res) => {
  try {
    const csrfToken = generateCsrfToken(req, res);

    return res.status(200).json({
      success: true,
      csrfToken,
    });
  } catch (error) {
    console.error("CSRF token generation error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate CSRF token",
    });
  }
});
// ===============================
// REGISTER USER
// ===============================

router.post("/register", doubleCsrfProtection, async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Validate field types
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password must be valid strings",
      });
    }

    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    // Validate name
    if (normalizedName.length < 2 || normalizedName.length > 50) {
      return res.status(400).json({
        success: false,
        message: "Name must contain between 2 and 50 characters",
      });
    }

    // Validate email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (normalizedEmail.length > 254 || !emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address",
      });
    }

    // Validate password
    const passwordBytes = Buffer.byteLength(password, "utf8");

    if (passwordBytes < 8 || passwordBytes > 72) {
      return res.status(400).json({
        success: false,
        message: "Password must contain between 8 and 72 bytes",
      });
    }

    // Check existing user
    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user
    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password: hashedPassword,
    });

    return res.status(201).json({
      success: true,
      message: "Registration successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    console.error("Registration error:", error);

    return res.status(500).json({
      success: false,
      message: "Registration failed",
    });
  }
});

// ===============================
// LOGIN USER
// ===============================

router.post("/login", doubleCsrfProtection, loginLimiter, (req, res, next) => {
  const { email, password } = req.body;

  // Validate input types
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({
      success: false,
      message: "Email and password are required",
    });
  }

  const normalizedEmail = email.trim().toLowerCase();

  // Validate email and password
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (
    normalizedEmail.length > 254 ||
    !emailRegex.test(normalizedEmail) ||
    Buffer.byteLength(password, "utf8") === 0 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid email or password format",
    });
  }

  // Use normalized email for Passport authentication
  req.body.email = normalizedEmail;

  passport.authenticate(
    "local",
    { session: false },
    async (error, user, info) => {
      if (error) return next(error);

      if (!user) {
        return res.status(401).json({
          success: false,
          message: info?.message || "Invalid credentials",
        });
      }

      try {
        const accessToken = generateAccessToken(user._id);

        // Create a unique token family for this login session.
        const familyId = crypto.randomUUID();

        // Generate refresh token.
        const refreshToken = generateRefreshToken(user._id, familyId);

        // Store only the hash in MongoDB.
        const tokenHash = hashRefreshToken(refreshToken);

        await RefreshToken.create({
          user: user._id,
          tokenHash,
          familyId,
          expiresAt: getRefreshTokenExpiry(),
        });

        // Set authentication cookies.
        res.cookie("accessToken", accessToken, accessCookieOptions);
        res.cookie("refreshToken", refreshToken, refreshCookieOptions);

        return res.status(200).json({
          success: true,
          message: "Login successful",
          user: {
            id: user._id,
            name: user.name,
            email: user.email,
          },
        });
      } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
          success: false,
          message: "Login failed",
        });
      }
    },
  )(req, res, next);
});

router.post("/refresh", doubleCsrfProtection, async (req, res) => {
  const token = req.cookies?.refreshToken;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Refresh token not found. Please login again.",
    });
  }

  let decoded;

  try {
    decoded = verifyRefreshToken(token);
  } catch (error) {
    res.clearCookie("accessToken", accessCookieOptions);
    res.clearCookie("refreshToken", refreshCookieOptions);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired refresh token.",
    });
  }

  if (decoded.type !== "refresh" || !decoded.sub || !decoded.familyId) {
    return res.status(401).json({
      success: false,
      message: "Invalid refresh token.",
    });
  }

  const oldTokenHash = hashRefreshToken(token);
  const newRefreshToken = generateRefreshToken(decoded.sub, decoded.familyId);
  const newTokenHash = hashRefreshToken(newRefreshToken);
  const newAccessToken = generateAccessToken(decoded.sub);

  const session = await RefreshToken.startSession();

  let rotationResult;

  try {
    await session.withTransaction(async () => {
      const existingToken = await RefreshToken.findOne({
        tokenHash: oldTokenHash,
        user: decoded.sub,
        familyId: decoded.familyId,
      }).session(session);

      if (!existingToken) {
        rotationResult = { status: "invalid" };
        return;
      }

      if (existingToken.revokedAt) {
        // Reuse detected: revoke the entire token family.
        await RefreshToken.updateMany(
          {
            familyId: existingToken.familyId,
            revokedAt: null,
          },
          {
            $set: { revokedAt: new Date() },
          },
          { session },
        );

        rotationResult = { status: "reuse" };
        return;
      }

      if (existingToken.expiresAt <= new Date()) {
        rotationResult = { status: "expired" };
        return;
      }

      // Atomically claim the existing token.
      const claimedToken = await RefreshToken.findOneAndUpdate(
        {
          _id: existingToken._id,
          revokedAt: null,
          expiresAt: { $gt: new Date() },
        },
        {
          $set: {
            revokedAt: new Date(),
            replacedByTokenHash: newTokenHash,
          },
        },
        {
          returnDocument: "after",
          session,
        },
      );

      if (!claimedToken) {
        // Another request may have already used this refresh token.
        // Revoke every active token in this session family.
        await RefreshToken.updateMany(
          {
            user: decoded.sub,
            familyId: decoded.familyId,
            revokedAt: null,
          },
          {
            $set: {
              revokedAt: new Date(),
            },
          },
          { session },
        );

        rotationResult = { status: "conflict" };
        return;
      }
      await RefreshToken.create(
        [
          {
            user: decoded.sub,
            tokenHash: newTokenHash,
            familyId: decoded.familyId,
            expiresAt: getRefreshTokenExpiry(),
          },
        ],
        { session },
      );

      rotationResult = { status: "success" };
    });

    if (rotationResult?.status === "success") {
      res.cookie("accessToken", newAccessToken, accessCookieOptions);
      res.cookie("refreshToken", newRefreshToken, refreshCookieOptions);

      return res.status(200).json({
        success: true,
        message: "Tokens refreshed successfully.",
      });
    }

    if (
      rotationResult?.status === "reuse" ||
      rotationResult?.status === "conflict"
    ) {
      res.clearCookie("accessToken", accessCookieOptions);
      res.clearCookie("refreshToken", refreshCookieOptions);

      return res.status(401).json({
        success: false,
        message: "Refresh token reuse detected. Please login again.",
      });
    }

    res.clearCookie("accessToken", accessCookieOptions);
    res.clearCookie("refreshToken", refreshCookieOptions);

    return res.status(401).json({
      success: false,
      message:
        rotationResult?.status === "expired"
          ? "Refresh token expired. Please login again."
          : "Refresh token is not recognized.",
    });
  } catch (error) {
    console.error("Refresh transaction error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to refresh authentication.",
    });
  } finally {
    await session.endSession();
  }
});

// ===============================
// GET CURRENT USER
// ===============================

router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select(
      "name email createdAt",
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found",
      });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve user information",
    });
  }
});

// ===============================
// LOGOUT USER
// ===============================

router.post("/logout", doubleCsrfProtection, async (req, res) => {
  try {
    const refreshToken = req.cookies?.refreshToken;

    if (refreshToken) {
      // Find the stored refresh-token record using its hash.
      const tokenHash = hashRefreshToken(refreshToken);

      const storedToken = await RefreshToken.findOne({
        tokenHash,
      }).select("user familyId");

      if (storedToken) {
        // Revoke all active refresh tokens belonging to this login session.
        await RefreshToken.updateMany(
          {
            user: storedToken.user,
            familyId: storedToken.familyId,
            revokedAt: null,
          },
          {
            $set: {
              revokedAt: new Date(),
            },
          },
        );
      }
    }

    // Clear authentication cookies.
    res.clearCookie("accessToken", accessCookieOptions);
    res.clearCookie("refreshToken", refreshCookieOptions);

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    console.error("Logout error:", error);

    // Clear cookies even if database revocation fails.
    res.clearCookie("accessToken", accessCookieOptions);
    res.clearCookie("refreshToken", refreshCookieOptions);

    return res.status(500).json({
      success: false,
      message: "Logout failed. Please try again.",
    });
  }
});

export default router;
