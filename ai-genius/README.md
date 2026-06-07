# AI-Genius — JWT Auth & RBAC Fullstack Subsystem

Secure, stateless authentication, authorization, and session management system for the AI-Genius SaaS platform. Built with **Node.js / Express**, **JWT (Access + Refresh tokens)**, **bcrypt**, and **Role-Based Access Control (RBAC)**.

It now features a **premium glassmorphic frontend dashboard** served directly by the backend server to test security constraints in real-time.

---

## 🎨 Frontend Preview

![AI-Genius Dashboard Preview](./public/ai_genius_dashboard_mockup.png)

---

## Architecture

```
ai-genius/
├── server.js                    # Entry point & static serving config
├── .env.example                 # Required environment variables template
├── test.js                      # Self-contained test suite (21 tests)
├── public/                      # [NEW] Client static assets
│   ├── index.html               # Glassmorphic console dashboard
│   ├── style.css                # Dark-mode styling, animations & timers
│   ├── app.js                   # State, JWT decoding & fetch interceptors
│   └── ai_genius_dashboard_mockup.png
└── src/
    ├── config/
    │   ├── db.js                # Mock in-memory user store + refresh token whitelist
    │   └── jwt.js               # Token signing & verification helpers
    ├── controllers/
    │   ├── authController.js    # Login / Refresh / Logout handlers
    │   └── aiController.js      # Mock AI endpoint handlers
    ├── middleware/
    │   ├── authMiddleware.js    # protect (JWT check) + restrictTo (RBAC)
    │   └── errorMiddleware.js   # Centralised error handler
    └── routes/
        ├── authRoutes.js
        └── aiRoutes.js
```

---

## Features

* **Dual-Token Session Management**: 15-minute access tokens (Authorization Header) paired with 7-day refresh tokens (Secure `httpOnly; sameSite=strict` Cookies).
* **Automatic Token Rotation**: Automatically rotates refresh tokens on every refresh call to protect against session hijack attempts.
* **Revocation Whitelist**: Sessions can be instantly invalidated on logout or rotation.
* **Role-Based Access Control (RBAC)**: Custom route restriction middleware mapping permissions to roles (`Free_User`, `Premium_User`, `Admin`).
* **Visual Token Countdown & Progress Bar**: Real-time visualization of token lifetimes.
* **API Inspector**: An interactive console displaying outgoing HTTP logs and incoming JSON payloads.

---

## Setup & Running

```bash
git clone <your-repo-url>
cd ai-genius
npm install

# Copy and fill in secrets
cp .env.example .env
# Edit .env — set JWT_SECRET and JWT_REFRESH_SECRET to random strings

# Start the server
npm start
```
Once started, open your browser and navigate to:
👉 **`http://localhost:5000`**

---

## Seeded Test Users

| Role | Email | Password |
|------|-------|----------|
| **Admin** | `admin@aigenius.com` | `AdminPass123` |
| **Premium_User** | `premium@aigenius.com` | `PremiumPass123` |
| **Free_User** | `free@aigenius.com` | `FreePass123` |

---

## API Reference

### Frontend Client
* `GET /` - Serves the main glassmorphic testing dashboard.

### Auth Endpoints
* `POST /api/auth/login` - Body: `{ "email": "...", "password": "..." }` $\rightarrow$ returns `{ accessToken }` + sets `refreshToken` in `httpOnly` cookie.
* `POST /api/auth/refresh` - Verifies refresh cookie, rotates tokens $\rightarrow$ returns new `{ accessToken }` + sets new rotated cookie.
* `POST /api/auth/logout` - Clears cookie and invalidates refresh token from server-side whitelist.

### AI Endpoints (Requires `Authorization: Bearer <accessToken>`)

| Method | Path | Allowed Roles |
|--------|------|---------------|
| `GET` | `/api/ai/free-model` | Free_User, Premium_User, Admin |
| `POST` | `/api/ai/premium-model` | Premium_User, Admin |
| `DELETE` | `/api/ai/purge-cache` | Admin |

### System Check
* `GET /api/health` - Basic health check of the backend server.

---

## Running Automated Tests

To run the self-contained mock tests (21 assertions covering token security and RBAC routes):
```bash
node test.js
```

---

## Postman Collection

For API endpoint testing, a pre-configured collection is provided at the root directory:
* **File**: [AI-Genius.postman_collection.json](file:///d:/uni/6/Web%20Engineering%20and%20AI/assignment%203/ai-genius/AI-Genius.postman_collection.json)

This collection implements the entire workflow:
1. **Login as Free User**: Saves the response `accessToken` to a collection variable.
2. **Access Free Model API**: Succeeds with a status of 200.
3. **Access Premium Model API (Free User)**: Demonstrates **Access Denied** (403 Forbidden).
4. **Login as Admin**: Updates the variable with the Admin's `accessToken`.
5. **Access Premium Model API (Admin)**: Succeeds.
6. **Access with Invalid Token**: Demonstrates **Unauthorized** (401) error.
7. **Rotate Token**: Refreshes the session using HTTP cookies.
8. **Logout**: Revokes the active session.

Import this JSON file directly into Postman to run the requests sequentially!
