// src/config/jwt.js
// Centralises all JWT signing and verification logic.

const jwt = require("jsonwebtoken");

/**
 * Sign a short-lived ACCESS token.
 * Payload contains only non-sensitive user fields.
 */
const signAccessToken = (user) => {
  const payload = { id: user.id, email: user.email, role: user.role };
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRES_IN, // e.g. "15m"
  });
};

/**
 * Sign a long-lived REFRESH token.
 * Minimal payload — only the user id is needed to look up the user.
 */
const signRefreshToken = (user) => {
  return jwt.sign({ id: user.id }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN, // e.g. "7d"
  });
};

/**
 * Verify an access token.
 * Throws JsonWebTokenError / TokenExpiredError on failure.
 */
const verifyAccessToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};

/**
 * Verify a refresh token.
 */
const verifyRefreshToken = (token) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
};

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
};
