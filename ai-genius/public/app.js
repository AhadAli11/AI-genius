// State variables
let accessToken = null;
let user = null;
let tokenTimerInterval = null;
let tokenIat = 0;
let tokenExp = 0;

// DOM Elements
const loginSection = document.getElementById("login-section");
const consoleSection = document.getElementById("console-section");
const loginForm = document.getElementById("login-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginSubmitBtn = document.getElementById("login-submit-btn");
const loginSpinner = document.getElementById("login-spinner");

const statusEmail = document.getElementById("status-email");
const statusRole = document.getElementById("status-role");
const tokenTimer = document.getElementById("token-timer");
const tokenProgress = document.getElementById("token-progress");
const accessTokenPreview = document.getElementById("access-token-preview");
const autoRefreshToggle = document.getElementById("auto-refresh-toggle");

const premiumPromptInput = document.getElementById("premium-prompt");
const terminalBody = document.getElementById("terminal-body");

// Event Listeners
loginForm.addEventListener("submit", handleLogin);
document.getElementById("logout-btn").addEventListener("click", handleLogout);
document.getElementById("refresh-token-btn").addEventListener("click", () => handleRefresh(true));
document.getElementById("clear-terminal-btn").addEventListener("click", clearTerminal);
document.getElementById("btn-copy-token").addEventListener("click", copyTokenToClipboard);

document.getElementById("test-free-btn").addEventListener("click", () => invokeProtectedApi("GET", "/api/ai/free-model"));
document.getElementById("test-premium-btn").addEventListener("click", () => {
  const prompt = premiumPromptInput.value;
  invokeProtectedApi("POST", "/api/ai/premium-model", { prompt });
});
document.getElementById("test-purge-btn").addEventListener("click", () => invokeProtectedApi("DELETE", "/api/ai/purge-cache"));

// ─── Quick Fill seeded accounts ─────────────────────────────────────────────
window.quickFill = function(email, password) {
  emailInput.value = email;
  passwordInput.value = password;
  showToast(`Filled credentials for ${email.split('@')[0]}`, "success");
};

// ─── Auth Logic ─────────────────────────────────────────────────────────────

async function handleLogin(e) {
  e.preventDefault();
  
  const email = emailInput.value;
  const password = passwordInput.value;

  setLoginLoading(true);

  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();
    addTerminalLog("POST", "/api/auth/login", response.status, data);

    if (response.ok) {
      accessToken = data.accessToken;
      user = data.user;
      
      showToast("Logged in successfully!", "success");
      setupDashboard();
    } else {
      showToast(data.message || "Login failed", "danger");
    }
  } catch (err) {
    console.error(err);
    showToast("Server connection error", "danger");
    addTerminalLog("POST", "/api/auth/login", 500, { error: err.message });
  } finally {
    setLoginLoading(false);
  }
}

async function handleRefresh(manual = false) {
  try {
    const response = await fetch("/api/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" }
    });

    const data = await response.json();
    addTerminalLog("POST", "/api/auth/refresh", response.status, data);

    if (response.ok) {
      accessToken = data.accessToken;
      
      // Parse token to update timer
      parseAccessToken(accessToken);
      updateTokenDisplay();
      
      showToast(manual ? "Access token rotated manually!" : "Access token rotated automatically!", "success");
    } else {
      showToast("Session expired. Please log in again.", "warning");
      logoutClientState();
    }
  } catch (err) {
    console.error(err);
    showToast("Failed to refresh token", "danger");
    addTerminalLog("POST", "/api/auth/refresh", 500, { error: err.message });
  }
}

async function handleLogout() {
  try {
    const response = await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" }
    });

    const data = await response.json();
    addTerminalLog("POST", "/api/auth/logout", response.status, data);

    showToast("Logged out successfully.", "success");
  } catch (err) {
    console.error(err);
    showToast("Logged out from UI (network error).", "warning");
  } finally {
    logoutClientState();
  }
}

// ─── State Helpers ──────────────────────────────────────────────────────────

function setupDashboard() {
  loginSection.classList.add("hidden");
  consoleSection.classList.remove("hidden");

  // Populate user status
  statusEmail.innerText = user.email;
  statusRole.innerText = user.role;
  
  // Set role-specific badges
  statusRole.className = "role-badge"; // reset
  if (user.role === "Admin") statusRole.classList.add("role-admin");
  else if (user.role === "Premium_User") statusRole.classList.add("role-premium");
  else statusRole.classList.add("role-free");

  // Decode JWT and start timer
  parseAccessToken(accessToken);
  updateTokenDisplay();
  startTokenTimer();
}

function logoutClientState() {
  accessToken = null;
  user = null;
  clearInterval(tokenTimerInterval);
  
  loginSection.classList.remove("hidden");
  consoleSection.classList.add("hidden");
  passwordInput.value = ""; // clear password
  
  statusEmail.innerText = "-";
  statusRole.innerText = "-";
  statusRole.className = "role-badge";
  tokenTimer.innerText = "00:00";
  tokenProgress.style.width = "0%";
}

function parseAccessToken(token) {
  try {
    const payloadBase64 = token.split(".")[1];
    const decodedPayload = JSON.parse(atob(payloadBase64));
    tokenIat = decodedPayload.iat; // issued at (secs)
    tokenExp = decodedPayload.exp; // expires at (secs)
  } catch (e) {
    console.error("Error decoding token", e);
    tokenIat = Date.now() / 1000;
    tokenExp = tokenIat + 15 * 60; // fallback to 15m
  }
}

function updateTokenDisplay() {
  accessTokenPreview.innerText = accessToken;
}

function startTokenTimer() {
  clearInterval(tokenTimerInterval);

  tokenTimerInterval = setInterval(() => {
    const now = Math.floor(Date.now() / 1000);
    const totalLifetime = tokenExp - tokenIat;
    const remaining = tokenExp - now;

    if (remaining <= 0) {
      clearInterval(tokenTimerInterval);
      tokenTimer.innerText = "00:00";
      tokenProgress.style.width = "0%";
      showToast("Access token expired!", "warning");
      
      if (autoRefreshToggle.checked) {
        handleRefresh();
      } else {
        logoutClientState();
      }
      return;
    }

    // Update countdown text
    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;
    tokenTimer.innerText = `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;

    // Update progress bar percentage
    const percentRemaining = (remaining / totalLifetime) * 100;
    tokenProgress.style.width = `${percentRemaining}%`;

    // Dynamic color updates
    tokenProgress.className = "progress-bar-fill"; // reset
    if (remaining < 30) {
      tokenProgress.classList.add("danger");
    } else if (remaining < 90) {
      tokenProgress.classList.add("warning");
    }

    // Auto rotate token 15 seconds before expiry if toggled
    if (autoRefreshToggle.checked && remaining === 15) {
      addTerminalLog("INFO", "Auto-rotation triggered (15s remaining)", null, null);
      handleRefresh();
    }
  }, 1000);
}

function copyTokenToClipboard() {
  if (!accessToken) return;
  navigator.clipboard.writeText(accessToken).then(() => {
    showToast("Access token copied to clipboard!", "success");
  }).catch(err => {
    showToast("Failed to copy token", "danger");
  });
}

function setLoginLoading(isLoading) {
  if (isLoading) {
    loginSubmitBtn.disabled = true;
    loginSpinner.classList.remove("hidden");
  } else {
    loginSubmitBtn.disabled = false;
    loginSpinner.classList.add("hidden");
  }
}

// ─── API Invoker ────────────────────────────────────────────────────────────

async function invokeProtectedApi(method, path, body = null) {
  if (!accessToken) {
    showToast("No active session token", "danger");
    return;
  }

  const options = {
    method: method,
    headers: {
      "Authorization": `Bearer ${accessToken}`
    }
  };

  if (body) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(path, options);
    
    // Check if access token expired and returned 401
    const data = await response.json();
    addTerminalLog(method, path, response.status, data);

    if (response.status === 200) {
      showToast("API Invoked Successfully!", "success");
    } else if (response.status === 401) {
      showToast(data.message || "Unauthorized", "danger");
      
      // Auto-refresh fallback on 401 if auto-refresh is toggled
      if (autoRefreshToggle.checked && data.message.includes("expired")) {
        showToast("Attempting background recovery...", "warning");
        await handleRefresh();
      }
    } else if (response.status === 403) {
      showToast("Access Denied (RBAC Blocked)", "danger");
    } else {
      showToast(data.message || "API request failed", "warning");
    }
  } catch (err) {
    console.error(err);
    showToast("Failed to query endpoint", "danger");
    addTerminalLog(method, path, 500, { error: err.message });
  }
}

// ─── Terminal Logs Panel ───────────────────────────────────────────────────

function addTerminalLog(method, path, status, responseData) {
  const logItem = document.createElement("div");
  logItem.className = "log-item";

  const timeString = new Date().toLocaleTimeString();

  // Status badge styling
  let statusClass = "status-2xx";
  if (status >= 400) statusClass = "status-4xx";
  if (status >= 500) statusClass = "status-5xx";

  const methodSpanClass = `method-${method.toLowerCase()}`;

  let requestText = `<span>${method}</span> ${path}`;
  if (method === "INFO") {
    requestText = `<span style="color: #6366F1">SYSTEM</span> ${path}`;
  }

  logItem.innerHTML = `
    <div class="log-header">
      <div class="log-request ${methodSpanClass}">
        ${requestText}
      </div>
      <div class="log-meta">
        ${status ? `<span class="log-status ${statusClass}">${status}</span>` : ""}
        <span class="log-time">${timeString}</span>
      </div>
    </div>
    ${responseData ? `
      <div class="log-body">
        <pre><code>${JSON.stringify(responseData, null, 2)}</code></pre>
      </div>
    ` : ""}
  `;

  // Remove welcome messages if they exist
  const welcomeText = terminalBody.querySelector(".terminal-welcome");
  if (welcomeText) {
    welcomeText.remove();
  }

  terminalBody.appendChild(logItem);
  terminalBody.scrollTop = terminalBody.scrollHeight;
}

function clearTerminal() {
  terminalBody.innerHTML = `
    <div class="terminal-welcome">
      <p class="term-dim">// Console logs cleared.</p>
    </div>
  `;
  showToast("Logs cleared", "success");
}

// ─── Toast Alerts ──────────────────────────────────────────────────────────

function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  
  toast.innerHTML = `
    <span class="toast-content">${message}</span>
    <button class="btn-toast-close">
      <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
    </button>
  `;
  
  container.appendChild(toast);
  
  // Close button click listener
  toast.querySelector(".btn-toast-close").addEventListener("click", () => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(-10px) scale(0.9)";
    setTimeout(() => toast.remove(), 300);
  });
  
  // Auto remove toast after 4s
  setTimeout(() => {
    if (toast.parentNode) {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(-10px) scale(0.9)";
      setTimeout(() => toast.remove(), 300);
    }
  }, 4000);
}
