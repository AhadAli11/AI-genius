// server.js — Entry point for AI-Genius backend
require("dotenv").config();

const express = require("express");
const cookieParser = require("cookie-parser");
const authRoutes = require("./src/routes/authRoutes");
const aiRoutes = require("./src/routes/aiRoutes");
const errorHandler = require("./src/middleware/errorMiddleware");

const app = express();

// ─── Global Middleware ──────────────────────────────────────────────────────
app.use(express.json());          // Parse JSON request bodies
app.use(cookieParser());          // Parse cookies (needed for refreshToken)
app.use(express.static("public")); // Serve static frontend files from 'public' folder

// ─── Routes ─────────────────────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/ai", aiRoutes);

// ─── Health Check ────────────────────────────────────────────────────────────
app.get("/api/health", (req, res) => {
  res.json({ status: "success", message: "AI-Genius API is running ✅" });
});

// ─── 404 Handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({
    status: "fail",
    message: `Route ${req.originalUrl} not found on this server.`,
  });
});

// ─── Centralised Error Handler (must be last) ────────────────────────────────
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🚀 AI-Genius server running on http://localhost:${PORT}`);
  console.log(`   Environment : ${process.env.NODE_ENV}`);
  console.log(`   Access token expires  : ${process.env.JWT_ACCESS_EXPIRES_IN}`);
  console.log(`   Refresh token expires : ${process.env.JWT_REFRESH_EXPIRES_IN}\n`);
});

module.exports = app;
