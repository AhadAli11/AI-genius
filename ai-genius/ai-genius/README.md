# AI-Genius — JWT Auth & RBAC Backend

Secure, stateless authentication and authorization subsystem for the AI-Genius SaaS platform.  
Built with **Node.js / Express**, **JWT (Access + Refresh tokens)**, **bcrypt**, and **Role-Based Access Control (RBAC)**.

---

## Architecture

```
ai-genius/
├── server.js                    # Entry point
├── .env.example                 # Required environment variables
├── test.js                      # Self-contained test suite (21 tests)
└── src/
    ├── config/
    │   ├── db.js                # Mock in-memory user store + refresh token whitelist
    │   └── jwt.js               # Token signing & verification helpers
    ├── controllers/
    │   ├── authController.js    # login / refresh / logout
    │   └── aiController.js      # Mock AI endpoint handlers
    ├── middleware/
    │   ├── authMiddleware.js    # protect (JWT check) + restrictTo (RBAC)
    │   └── errorMiddleware.js   # Centralised error handler
    └── routes/
        ├── authRoutes.js
        └── aiRoutes.js
```

---

## Setup

```bash
git clone <your-repo-url>
cd ai-genius
npm install

# Copy and fill in secrets
cp .env.example .env
# Edit .env — set JWT_SECRET and JWT_REFRESH_SECRET to long random strings

npm run dev      # development (nodemon)
npm start        # production
```

---

## Environment Variables (`.env`)

| Key | Example | Description |
|-----|---------|-------------|
| `PORT` | `5000` | HTTP port |
| `NODE_ENV` | `development` | Enables stack traces in errors |
| `JWT_SECRET` | `...random...` | Signs access tokens |
| `JWT_REFRESH_SECRET` | `...random...` | Signs refresh tokens |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Access token TTL |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Refresh token TTL |

---

## Seeded Test Users

| Email | Password | Role |
|-------|----------|------|
| admin@aigenius.com | AdminPass123 | Admin |
| premium@aigenius.com | PremiumPass123 | Premium_User |
| free@aigenius.com | FreePass123 | Free_User |

---

## API Reference

### Auth Endpoints

#### `POST /api/auth/login`
**Body:** `{ "email": "...", "password": "..." }`  
**Returns:** `{ accessToken }` in JSON body + `refreshToken` in `httpOnly` cookie.

#### `POST /api/auth/refresh`
Reads the `refreshToken` cookie, verifies it against the whitelist, and issues a new access token (with token rotation).  
**Returns:** `{ accessToken }`

#### `POST /api/auth/logout`
Revokes the refresh token from the whitelist and clears the cookie.

---

### AI Endpoints (all require `Authorization: Bearer <accessToken>`)

| Method | Path | Allowed Roles |
|--------|------|---------------|
| `GET` | `/api/ai/free-model` | Free_User, Premium_User, Admin |
| `POST` | `/api/ai/premium-model` | Premium_User, Admin |
| `DELETE` | `/api/ai/purge-cache` | Admin |

---

## Security Features

- Passwords hashed with **bcrypt** (salt rounds = 10) — never stored in plaintext
- Access tokens are **short-lived (15 min)** and sent in the Authorization header
- Refresh tokens are **long-lived (7 days)** and stored in an `httpOnly; secure; sameSite=strict` cookie (inaccessible to JavaScript)
- **Refresh token whitelist** — stolen/logged-out tokens are immediately rejected
- **Token rotation** — every refresh call issues a brand-new refresh token and invalidates the old one
- **Centralised error handling** — all errors return clean JSON with appropriate HTTP status codes (401 / 403 / 500)
- All secrets stored in `.env` via `dotenv` — never committed to source control

---

## Running Tests

```bash
node test.js
```

Runs 21 automated tests covering the entire auth + RBAC workflow with no external tools needed.
