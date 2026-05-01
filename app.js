/* ============================================
   TASKFLOW — JavaScript
   Connects to PHP backend (auth, tasks)
   ============================================ */

const API = {
  login:    "API/login.php",
  register: "API/register.php",
  logout:   "API/logout.php",
  addTask:  "API/add_task.php",
  getTasks: "API/get_task.php",
};

/* ---- State ---- */
let authToken = localStorage.getItem("token") || null;
let username  = localStorage.getItem("username") || null;

/* ============================================================
   INIT
   ============================================================ */
document.addEventListener("DOMContentLoaded", () => {
  if (authToken) {
    showDashboard();
    loadTasks();
  } else {
    showAuth();
  }
});

/* ============================================================
   PAGE SWITCHING
   ============================================================ */
function showAuth() {
  document.getElementById("auth-section").classList.add("active");
  document.getElementById("dashboard-section").classList.remove("active");
}

function showDashboard() {
  document.getElementById("auth-section").classList.remove("active");
  document.getElementById("dashboard-section").classList.add("active");

  // Show username
  const name = username || "User";
  document.getElementById("user-label").textContent = name;
  document.getElementById("user-avatar").textContent = name.charAt(0).toUpperCase();
}

/* ============================================================
   TAB SWITCHER (Login / Register)
   ============================================================ */
function switchTab(tab) {
  const loginForm    = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const tabLogin     = document.getElementById("tab-login");
  const tabRegister  = document.getElementById("tab-register");
  const indicator    = document.getElementById("tab-indicator");

  if (tab === "login") {
    loginForm.classList.add("active");
    registerForm.classList.remove("active");
    tabLogin.classList.add("active");
    tabRegister.classList.remove("active");
    indicator.classList.remove("right");
  } else {
    registerForm.classList.add("active");
    loginForm.classList.remove("active");
    tabRegister.classList.add("active");
    tabLogin.classList.remove("active");
    indicator.classList.add("right");
  }

  // Clear messages when switching
  hideMessage("login-error");
  hideMessage("register-error");
  hideMessage("register-success");
}

/* ============================================================
   AUTH — LOGIN
   ============================================================ */
async function handleLogin(e) {
  e.preventDefault();
  const btn      = document.getElementById("login-btn");
  const uname    = document.getElementById("login-username").value.trim();
  const password = document.getElementById("login-password").value;

  hideMessage("login-error");
  setLoading(btn, true);

  try {
    const res  = await fetch(API.login, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: uname, password }),
    });
    const data = await res.json();

    if (data.status === "success" && data.token) {
      authToken = data.token;
      username  = uname;
      localStorage.setItem("token",    authToken);
      localStorage.setItem("username", username);
      showDashboard();
      loadTasks();
    } else {
      showMessage("login-error", "Invalid username or password.");
    }
  } catch (err) {
    showMessage("login-error", "Could not connect to server. Check your setup.");
  } finally {
    setLoading(btn, false);
  }
}

/* ============================================================
   AUTH — REGISTER
   ============================================================ */
async function handleRegister(e) {
  e.preventDefault();
  const btn      = document.getElementById("register-btn");
  const uname    = document.getElementById("reg-username").value.trim();
  const password = document.getElementById("reg-password").value;

  hideMessage("register-error");
  hideMessage("register-success");
  setLoading(btn, true);

  try {
    const res  = await fetch(API.register, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: uname, password }),
    });
    const data = await res.json();

    if (data.status === "success") {
      showMessage("register-success", "Account created! You can now log in.");
      document.getElementById("reg-username").value = "";
      document.getElementById("reg-password").value = "";
      setTimeout(() => switchTab("login"), 1500);
    } else {
      showMessage("register-error", "Registration failed. Username may already exist.");
    }
  } catch (err) {
    showMessage("register-error", "Could not connect to server.");
  } finally {
    setLoading(btn, false);
  }
}

/* ============================================================
   AUTH — LOGOUT
   ============================================================ */
async function handleLogout() {
  try {
    await fetch(API.logout, {
      method: "POST",
      headers: { "Authorization": authToken },
    });
  } catch (_) {
    // Ignore network errors on logout
  }

  authToken = null;
  username  = null;
  localStorage.removeItem("token");
  localStorage.removeItem("username");
  showAuth();
}

/* ============================================================
   TASKS — LOAD
   ============================================================ */
async function loadTasks() {
  const list = document.getElementById("task-list");
  list.innerHTML = `<div class="loading-tasks"><span class="spinner"></span> Loading tasks...</div>`;

  try {
    const res   = await fetch(API.getTasks, {
      headers: { "Authorization": authToken },
    });
    const tasks = await res.json();

    if (!Array.isArray(tasks)) {
      // Possibly auth error
      handleLogout();
      return;
    }

    renderTasks(tasks);
  } catch (err) {
    list.innerHTML = `<div class="empty-state">
      <span class="empty-icon">⚠</span>
      <p>Could not load tasks.</p>
      <small>Check your server connection.</small>
    </div>`;
  }
}

/* ============================================================
   TASKS — RENDER
   ============================================================ */
function renderTasks(tasks) {
  const list = document.getElementById("task-list");
  const countLabel = document.getElementById("task-count-label");

  if (tasks.length === 0) {
    countLabel.textContent = "No tasks yet";
    list.innerHTML = `<div class="empty-state">
      <span class="empty-icon">◈</span>
      <p>No tasks yet.</p>
      <small>Click "New Task" to add your first one.</small>
    </div>`;
    return;
  }

  countLabel.textContent = `${tasks.length} task${tasks.length !== 1 ? "s" : ""}`;

  list.innerHTML = tasks.map((task, i) => `
    <div class="task-card" style="animation-delay: ${i * 0.05}s">
      <div class="task-dot"></div>
      <div class="task-body">
        <div class="task-text">${escapeHTML(task.task)}</div>
        <div class="task-meta">Task #${task.id}</div>
      </div>
    </div>
  `).join("");
}

/* ============================================================
   TASKS — ADD
   ============================================================ */
async function handleAddTask(e) {
  e.preventDefault();
  const btn   = document.getElementById("add-task-btn");
  const input = document.getElementById("task-input");
  const task  = input.value.trim();

  if (!task) return;

  hideMessage("task-error");
  setLoading(btn, true);

  try {
    const res  = await fetch(API.addTask, {
      method: "POST",
      headers: {
        "Content-Type":  "application/json",
        "Authorization": authToken,
      },
      body: JSON.stringify({ task }),
    });
    const data = await res.json();

    if (data.status === "task added") {
      input.value = "";
      closeModal();
      loadTasks();
    } else {
      showMessage("task-error", "Failed to add task. Please try again.");
    }
  } catch (err) {
    showMessage("task-error", "Could not connect to server.");
  } finally {
    setLoading(btn, false);
  }
}

/* ============================================================
   MODAL
   ============================================================ */
function openModal() {
  document.getElementById("modal-overlay").classList.remove("hidden");
  setTimeout(() => document.getElementById("task-input").focus(), 100);
}

function closeModal() {
  document.getElementById("modal-overlay").classList.add("hidden");
  document.getElementById("task-input").value = "";
  hideMessage("task-error");
}

function closeModalOutside(e) {
  if (e.target === document.getElementById("modal-overlay")) {
    closeModal();
  }
}

// Close modal on Escape key
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});

/* ============================================================
   HELPERS
   ============================================================ */
function setLoading(btn, loading) {
  btn.disabled = loading;
  if (loading) {
    btn.dataset.original = btn.innerHTML;
    btn.innerHTML = `<span class="spinner"></span>`;
  } else {
    btn.innerHTML = btn.dataset.original || btn.innerHTML;
  }
}

function showMessage(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.classList.remove("hidden");
}

function hideMessage(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add("hidden");
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
