// src/controllers/authController.js
// Handles: POST /api/auth/login
//          POST /api/auth/refresh
//          POST /api/auth/logout

const bcrypt = require("bcryptjs");
const { users, refreshTokenWhitelist } = require("../config/db");
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} = require("../config/jwt");

// ─── Helper: cookie options ─────────────────────────────────────────────────
// The refresh token lives in a hardened httpOnly cookie so JavaScript
// running in the browser cannot read or steal it.
const COOKIE_OPTIONS = {
  httpOnly: true,                                   // JS cannot access it
  secure: process.env.NODE_ENV === "production",    // HTTPS only in prod
  sameSite: "strict",                               // No cross-site sending
  maxAge: 7 * 24 * 60 * 60 * 1000,                 // 7 days in ms
};

// ─── POST /api/auth/login ───────────────────────────────────────────────────
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // 1. Basic input validation
    if (!email || !password) {
      return res.status(400).json({
        status: "fail",
        message: "Please provide both email and password.",
      });
    }

    // 2. Look up the user in our mock DB
    const user = users.find((u) => u.email === email);
    if (!user) {
      // Generic message — don't reveal whether the email exists
      return res.status(401).json({
        status: "fail",
        message: "Invalid email or password.",
      });
    }

    // 3. Compare the submitted password against the bcrypt hash
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        status: "fail",
        message: "Invalid email or password.",
      });
    }

    // 4. Generate both tokens
    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    // 5. Whitelist the refresh token (so we can invalidate it on logout)
    refreshTokenWhitelist.add(refreshToken);

    // 6. Send the refresh token as a secure httpOnly cookie
    res.cookie("refreshToken", refreshToken, COOKIE_OPTIONS);

    // 7. Return the access token in the JSON body
    res.status(200).json({
      status: "success",
      message: "Logged in successfully.",
      accessToken,
      user: { id: user.id, email: user.email, role: user.role },
    });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/auth/refresh ─────────────────────────────────────────────────
const refresh = async (req, res, next) => {
  try {
    // 1. Read the refresh token from the httpOnly cookie
    const { refreshToken } = req.cookies;
    if (!refreshToken) {
      return res.status(401).json({
        status: "fail",
        message: "No refresh token found. Please log in.",
      });
    }

    // 2. Check the whitelist — rejects stolen/logged-out tokens
    if (!refreshTokenWhitelist.has(refreshToken)) {
      return res.status(403).json({
        status: "fail",
        message: "Refresh token is invalid or has been revoked. Please log in again.",
      });
    }

    // 3. Verify the token signature and expiry
    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch (err) {
      // Remove from whitelist if it has expired
      refreshTokenWhitelist.delete(refreshToken);
      return res.status(401).json({
        status: "fail",
        message: "Refresh token has expired. Please log in again.",
      });
    }

    // 4. Fetch the full user from the mock DB
    const user = users.find((u) => u.id === decoded.id);
    if (!user) {
      return res.status(401).json({
        status: "fail",
        message: "User belonging to this token no longer exists.",
      });
    }

    // 5. Rotate: remove the old refresh token, issue a new one
    //    (Token Rotation prevents refresh token reuse attacks)
    refreshTokenWhitelist.delete(refreshToken);
    const newRefreshToken = signRefreshToken(user);
    refreshTokenWhitelist.add(newRefreshToken);

    // 6. Issue a new access token
    const newAccessToken = signAccessToken(user);

    // 7. Set the rotated refresh token in the cookie
    res.cookie("refreshToken", newRefreshToken, COOKIE_OPTIONS);

    res.status(200).json({
      status: "success",
      message: "Access token refreshed successfully.",
      accessToken: newAccessToken,
    });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/auth/logout ──────────────────────────────────────────────────
const logout = (req, res, next) => {
  try {
    const { refreshToken } = req.cookies;

    // Remove from whitelist so the token can never be used again
    if (refreshToken) {
      refreshTokenWhitelist.delete(refreshToken);
    }

    // Clear the cookie on the client side
    res.clearCookie("refreshToken", COOKIE_OPTIONS);

    res.status(200).json({
      status: "success",
      message: "Logged out successfully.",
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { login, refresh, logout };
