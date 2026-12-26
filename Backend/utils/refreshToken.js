import crypto from "crypto";
import jwt from "jsonwebtoken";

const REFRESH_TOKEN_EXPIRY = "7d";
const REFRESH_TOKEN_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000;

export const generateRefreshToken = (userId, familyId) => {
  return jwt.sign(
    {
      familyId,
      type: "refresh",
    },
    process.env.JWT_REFRESH_SECRET,
    {
      subject: userId.toString(),
      expiresIn: REFRESH_TOKEN_EXPIRY,
      issuer: "sigmagpt",
      audience: "sigmagpt-client",
    },
  );
};

export const hashRefreshToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

export const getRefreshTokenExpiry = () => {
  return new Date(Date.now() + REFRESH_TOKEN_EXPIRY_MS);
};

export const verifyRefreshToken = (token) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET, {
    issuer: "sigmagpt",
    audience: "sigmagpt-client",
  });
};
