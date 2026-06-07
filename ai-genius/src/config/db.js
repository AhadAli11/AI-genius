// src/config/db.js
// Mock in-memory database — simulates a real DB like MongoDB/PostgreSQL.
// Passwords are pre-hashed with bcrypt (salt rounds = 10).
// Plain-text equivalents (for testing):
//   admin@aigenius.com     → AdminPass123
//   premium@aigenius.com   → PremiumPass123
//   free@aigenius.com      → FreePass123

const users = [
  {
    id: "1",
    email: "admin@aigenius.com",
    // bcrypt hash of "AdminPass123"
    password: "$2b$10$kJv031sBeLCW09ZZEjXjreHQeInmH2sqxd.UfPA8OEw4d1X.ctEHW",
    role: "Admin",
  },
  {
    id: "2",
    email: "premium@aigenius.com",
    // bcrypt hash of "PremiumPass123"
    password: "$2b$10$dQjw3CimqDV5ElQ3KqTjvefwVBG213zWtj425mVLGIvPGcxZqJpO.",
    role: "Premium_User",
  },
  {
    id: "3",
    email: "free@aigenius.com",
    // bcrypt hash of "FreePass123"
    password: "$2b$10$VOa2nYbPHV4.0OoyNR61wee9De4C4cvJmzWsgIj6kBZIhGiZwIXla",
    role: "Free_User",
  },
];

// Whitelist of valid refresh tokens (mimics a DB table / Redis store).
// Tokens are added on login and removed on logout or rotation.
const refreshTokenWhitelist = new Set();

module.exports = { users, refreshTokenWhitelist };
