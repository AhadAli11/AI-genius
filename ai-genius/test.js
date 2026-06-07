// test.js — starts the server and runs all tests in one process
require("dotenv").config();

const express = require("express");
const cookieParser = require("cookie-parser");
const http = require("http");
const authRoutes = require("./src/routes/authRoutes");
const aiRoutes = require("./src/routes/aiRoutes");
const errorHandler = require("./src/middleware/errorMiddleware");

// ── boot the app ──────────────────────────────────────────────────────────
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", authRoutes);
app.use("/api/ai", aiRoutes);
app.use(errorHandler);

const server = http.createServer(app);

// ── tiny http helper ──────────────────────────────────────────────────────
function request(path, method = "GET", body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        host: "127.0.0.1",
        port: 4999,
        path,
        method,
        headers: {
          "Content-Type": "application/json",
          ...(payload ? { "Content-Length": Buffer.byteLength(payload) } : {}),
          ...headers,
        },
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () =>
          resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(data) })
        );
      }
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

// ── test runner ───────────────────────────────────────────────────────────
const results = [];
function assert(name, condition, detail = "") {
  const icon = condition ? "✅" : "❌";
  const line = `${icon}  ${name}${detail ? " — " + detail : ""}`;
  results.push({ pass: condition, line });
  console.log(line);
}

async function runTests() {
  console.log("\n══════════════════════════════════════════");
  console.log("  AI-Genius JWT + RBAC — Full Test Suite  ");
  console.log("══════════════════════════════════════════\n");

  // ── 1. Login — bad password ──────────────────────────────────────────
  let r = await request("/api/auth/login", "POST", { email: "admin@aigenius.com", password: "wrong" });
  assert("Login with wrong password → 401", r.status === 401, r.body.message);

  // ── 2. Login — Admin ────────────────────────────────────────────────
  r = await request("/api/auth/login", "POST", { email: "admin@aigenius.com", password: "AdminPass123" });
  assert("Admin login → 200", r.status === 200, `role=${r.body.user?.role}`);
  assert("Admin login returns accessToken", !!r.body.accessToken);
  assert("Admin login sets refreshToken cookie", !!r.headers["set-cookie"]?.[0]?.includes("refreshToken"));
  const adminToken = r.body.accessToken;
  const adminCookie = r.headers["set-cookie"][0].split(";")[0]; // "refreshToken=..."

  // ── 3. Login — Premium User ──────────────────────────────────────────
  r = await request("/api/auth/login", "POST", { email: "premium@aigenius.com", password: "PremiumPass123" });
  assert("Premium_User login → 200", r.status === 200, `role=${r.body.user?.role}`);
  const premiumToken = r.body.accessToken;

  // ── 4. Login — Free User ─────────────────────────────────────────────
  r = await request("/api/auth/login", "POST", { email: "free@aigenius.com", password: "FreePass123" });
  assert("Free_User login → 200", r.status === 200, `role=${r.body.user?.role}`);
  const freeToken = r.body.accessToken;

  // ── 5. Free Model — all roles ────────────────────────────────────────
  r = await request("/api/ai/free-model", "GET", null, { Authorization: `Bearer ${adminToken}` });
  assert("Admin → /free-model → 200", r.status === 200);

  r = await request("/api/ai/free-model", "GET", null, { Authorization: `Bearer ${premiumToken}` });
  assert("Premium_User → /free-model → 200", r.status === 200);

  r = await request("/api/ai/free-model", "GET", null, { Authorization: `Bearer ${freeToken}` });
  assert("Free_User → /free-model → 200", r.status === 200);

  // ── 6. Premium Model — role enforcement ──────────────────────────────
  r = await request("/api/ai/premium-model", "POST", { prompt: "Hi" }, { Authorization: `Bearer ${adminToken}` });
  assert("Admin → /premium-model → 200", r.status === 200);

  r = await request("/api/ai/premium-model", "POST", { prompt: "Hi" }, { Authorization: `Bearer ${premiumToken}` });
  assert("Premium_User → /premium-model → 200", r.status === 200);

  r = await request("/api/ai/premium-model", "POST", { prompt: "Hi" }, { Authorization: `Bearer ${freeToken}` });
  assert("Free_User → /premium-model → 403 (RBAC)", r.status === 403, r.body.message);

  // ── 7. Purge Cache — Admin only ───────────────────────────────────────
  r = await request("/api/ai/purge-cache", "DELETE", null, { Authorization: `Bearer ${adminToken}` });
  assert("Admin → /purge-cache → 200", r.status === 200);

  r = await request("/api/ai/purge-cache", "DELETE", null, { Authorization: `Bearer ${premiumToken}` });
  assert("Premium_User → /purge-cache → 403 (RBAC)", r.status === 403, r.body.message);

  r = await request("/api/ai/purge-cache", "DELETE", null, { Authorization: `Bearer ${freeToken}` });
  assert("Free_User → /purge-cache → 403 (RBAC)", r.status === 403, r.body.message);

  // ── 8. Token errors ───────────────────────────────────────────────────
  r = await request("/api/ai/free-model", "GET", null, { Authorization: "Bearer invalidtoken123" });
  assert("Malformed token → 401", r.status === 401, r.body.message);

  r = await request("/api/ai/free-model", "GET");
  assert("No token at all → 401", r.status === 401, r.body.message);

  // ── 9. Refresh Token ──────────────────────────────────────────────────
  await new Promise(r => setTimeout(r, 1100)); // wait 1s so iat differs
  r = await request("/api/auth/refresh", "POST", null, { Cookie: adminCookie });
  assert("Refresh token → 200 + new accessToken", r.status === 200 && !!r.body.accessToken, r.body.message);
  const newAdminToken = r.body.accessToken;
  assert("New access token is different from old", newAdminToken !== adminToken);

  // Verify the new token actually works
  r = await request("/api/ai/purge-cache", "DELETE", null, { Authorization: `Bearer ${newAdminToken}` });
  assert("New access token is valid (purge-cache)", r.status === 200);

  // ── 10. Refresh with no cookie ────────────────────────────────────────
  r = await request("/api/auth/refresh", "POST");
  assert("Refresh with no cookie → 401", r.status === 401, r.body.message);

  // ── Summary ───────────────────────────────────────────────────────────
  const passed = results.filter((x) => x.pass).length;
  const total = results.length;
  console.log(`\n══════════════════════════════════════════`);
  console.log(`  Results: ${passed}/${total} tests passed`);
  console.log(`══════════════════════════════════════════\n`);
  process.exit(passed === total ? 0 : 1);
}

server.listen(4999, "127.0.0.1", () => {
  runTests().then(() => server.close()).catch((err) => {
    console.error(err);
    server.close();
    process.exit(1);
  });
});
