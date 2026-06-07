// src/routes/authRoutes.js
const express = require("express");
const { login, refresh, logout } = require("../controllers/authController");

const router = express.Router();

// POST /api/auth/login   — credentials → tokens
router.post("/login", login);

// POST /api/auth/refresh — refresh cookie → new access token
router.post("/refresh", refresh);

// POST /api/auth/logout  — revoke refresh token + clear cookie
router.post("/logout", logout);

module.exports = router;
