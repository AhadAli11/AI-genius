// src/middleware/authMiddleware.js
// Two middleware functions:
//   1. protect      — verifies the Bearer access token and attaches req.user
//   2. restrictTo   — factory that checks req.user.role against allowed roles

const { verifyAccessToken } = require("../config/jwt");

// ─── 1. protect ────────────────────────────────────────────────────────────
// Reads the Authorization header, verifies the JWT, attaches decoded payload
// to req.user, then calls next(). Rejects with 401 if anything is wrong.
const protect = (req, res, next) => {
  // 1a. Extract the header
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      status: "fail",
      message: "No access token provided. Please log in.",
    });
  }

  // 1b. Isolate the raw token string
  const token = authHeader.split(" ")[1];

  try {
    // 1c. Verify signature + expiry in one step
    const decoded = verifyAccessToken(token);

    // 1d. Attach the decoded payload so downstream handlers can use it
    req.user = decoded; // { id, email, role, iat, exp }
    next();
  } catch (err) {
    // Distinguish between an expired token and a malformed one
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        status: "fail",
        message: "Access token has expired. Please refresh your token.",
      });
    }
    return res.status(401).json({
      status: "fail",
      message: "Invalid access token. Please log in again.",
    });
  }
};

// ─── 2. restrictTo ─────────────────────────────────────────────────────────
// Middleware factory — call it with the roles you want to allow, e.g.:
//   restrictTo("Admin", "Premium_User")
// Returns an Express middleware that checks req.user.role.
const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        status: "fail",
        message: `Access denied. This resource requires one of these roles: ${roles.join(", ")}.`,
      });
    }
    next();
  };
};

module.exports = { protect, restrictTo };
