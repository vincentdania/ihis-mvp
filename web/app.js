const state = {
  token: "",
  user: null,
};

const el = {
  loginForm: document.getElementById("login-form"),
  email: document.getElementById("email"),
  password: document.getElementById("password"),
  loginBtn: document.getElementById("login-btn"),
  sessionCard: document.getElementById("session-card"),
  workspace: document.getElementById("workspace"),
  sessionUserId: document.getElementById("session-user-id"),
  sessionEmail: document.getElementById("session-email"),
  sessionRole: document.getElementById("session-role"),
  sessionPatientId: document.getElementById("session-patient-id"),
  timelineForm: document.getElementById("timeline-form"),
  timelinePatientId: document.getElementById("timeline-patient-id"),
  timelineResults: document.getElementById("timeline-results"),
  consentCard: document.getElementById("consent-card"),
  consentPatientId: document.getElementById("consent-patient-id"),
  consentClinicianId: document.getElementById("consent-clinician-id"),
  consentPurpose: document.getElementById("consent-purpose"),
  consentResults: document.getElementById("consent-results"),
  grantBtn: document.getElementById("grant-btn"),
  revokeBtn: document.getElementById("revoke-btn"),
  listConsentsBtn: document.getElementById("list-consents-btn"),
  logoutBtn: document.getElementById("logout-btn"),
  statusLog: document.getElementById("status-log"),
  seedButtons: [...document.querySelectorAll(".seed-btn")],
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(value) {
  if (!value || Number.isNaN(Date.parse(value))) {
    return "-";
  }
  return new Date(value).toLocaleString();
}

function toTitleCase(value) {
  return String(value)
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (match) => match.toUpperCase());
}

function log(message) {
  const stamp = new Date().toLocaleTimeString();
  el.statusLog.textContent = `[${stamp}] ${message}\n${el.statusLog.textContent}`;
}

function setBusy(button, isBusy, label) {
  if (!button) {
    return;
  }

  button.disabled = isBusy;
  if (label) {
    button.dataset.prev = button.textContent;
    button.textContent = label;
  } else if (!isBusy && button.dataset.prev) {
    button.textContent = button.dataset.prev;
    delete button.dataset.prev;
  }
}

function authHeader() {
  return state.token ? { authorization: `Bearer ${state.token}` } : {};
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    method: options.method || "GET",
    headers: {
      "content-type": "application/json",
      ...authHeader(),
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = payload.error || payload.message || `HTTP ${response.status}`;
    throw new Error(error);
  }

  return payload;
}

function updateSessionUi() {
  if (!state.user) {
    el.sessionCard.classList.add("hidden");
    el.workspace.classList.add("hidden");
    return;
  }

  el.sessionCard.classList.remove("hidden");
  el.workspace.classList.remove("hidden");
  el.sessionUserId.textContent = state.user.id;
  el.sessionEmail.textContent = state.user.email;
  el.sessionRole.textContent = state.user.role;
  el.sessionPatientId.textContent = state.user.patientId || "-";

  if (state.user.patientId) {
    el.timelinePatientId.value = state.user.patientId;
    el.consentPatientId.value = state.user.patientId;
  }

  const role = state.user.role;
  const canManageConsent = role === "patient" || role === "admin";
  el.consentCard.classList.toggle("hidden", !canManageConsent);
}

function renderTimeline(entries) {
  if (!entries?.length) {
    el.timelineResults.innerHTML = '<div class="item"><p>No timeline entries found.</p></div>';
    return;
  }

  el.timelineResults.innerHTML = entries
    .map((entry) => {
      const resourceType = escapeHtml(entry.resourceType || "Unknown");
      const resourceId = escapeHtml(entry.resourceId || "-");
      const version = escapeHtml(entry.version || 1);
      const recordedAt = formatDate(entry.recordedAt);
      return `
        <article class="item">
          <h3>
            <span class="pill">${resourceType}</span>
            <span>${resourceId}</span>
          </h3>
          <p>Version: <strong>${version}</strong></p>
          <p>Recorded: ${escapeHtml(recordedAt)}</p>
        </article>
      `;
    })
    .join("");
}

function renderConsentList(consents) {
  if (!consents?.length) {
    el.consentResults.innerHTML = '<div class="item"><p>No consent records found.</p></div>';
    return;
  }

  el.consentResults.innerHTML = consents
    .map((consent) => {
      const clinicianId = escapeHtml(consent.clinician_user_id || "-");
      const status = escapeHtml(consent.status || "unknown");
      const purpose = escapeHtml(consent.purpose || "-");
      const updatedAt = escapeHtml(formatDate(consent.updated_at));
      const statusClass = status.toLowerCase() === "active" ? "pill-active" : "pill-revoked";
      return `
      <article class="item">
        <h3>${clinicianId}</h3>
        <p>Status: <span class="pill ${statusClass}">${toTitleCase(status)}</span></p>
        <p>Purpose: ${purpose}</p>
        <p>Updated: ${updatedAt}</p>
      </article>
      `;
    })
    .join("");
}

async function handleLogin(event) {
  event.preventDefault();
  setBusy(el.loginBtn, true, "Logging in...");

  try {
    const payload = await api("/auth/login", {
      method: "POST",
      body: {
        email: el.email.value.trim(),
        password: el.password.value,
      },
    });

    state.token = payload.accessToken;
    state.user = payload.user;
    updateSessionUi();
    log(`Logged in as ${state.user.email} (${state.user.role}).`);
  } catch (error) {
    log(`Login failed: ${error.message}`);
    alert(`Login failed: ${error.message}`);
  } finally {
    setBusy(el.loginBtn, false);
  }
}

async function loadTimeline(event) {
  event.preventDefault();
  const patientId = el.timelinePatientId.value.trim();

  if (!patientId) {
    alert("Enter a patient id.");
    return;
  }

  try {
    const payload = await api(`/patients/${encodeURIComponent(patientId)}/timeline`);
    renderTimeline(payload.entries || []);
    log(`Loaded timeline for ${patientId}.`);
  } catch (error) {
    log(`Timeline load failed: ${error.message}`);
    el.timelineResults.innerHTML = `<div class="item"><p>Error: ${error.message}</p></div>`;
  }
}

async function grantConsent() {
  const patientId = el.consentPatientId.value.trim();
  const clinicianUserId = el.consentClinicianId.value.trim();
  const purpose = el.consentPurpose.value.trim() || "treatment";

  setBusy(el.grantBtn, true, "Granting...");

  try {
    await api("/consents/grant", {
      method: "POST",
      body: { patientId, clinicianUserId, purpose },
    });

    log(`Consent granted: ${patientId} -> ${clinicianUserId}.`);
    await listConsents();
  } catch (error) {
    log(`Consent grant failed: ${error.message}`);
    alert(`Consent grant failed: ${error.message}`);
  } finally {
    setBusy(el.grantBtn, false);
  }
}

async function revokeConsent() {
  const patientId = el.consentPatientId.value.trim();
  const clinicianUserId = el.consentClinicianId.value.trim();

  setBusy(el.revokeBtn, true, "Revoking...");

  try {
    await api("/consents/revoke", {
      method: "POST",
      body: { patientId, clinicianUserId },
    });

    log(`Consent revoked: ${patientId} -> ${clinicianUserId}.`);
    await listConsents();
  } catch (error) {
    log(`Consent revoke failed: ${error.message}`);
    alert(`Consent revoke failed: ${error.message}`);
  } finally {
    setBusy(el.revokeBtn, false);
  }
}

async function listConsents() {
  const patientId = el.consentPatientId.value.trim();

  if (!patientId) {
    return;
  }

  setBusy(el.listConsentsBtn, true, "Loading...");

  try {
    const payload = await api(`/consents/${encodeURIComponent(patientId)}`);
    renderConsentList(payload.consents || []);
    log(`Loaded consent list for ${patientId}.`);
  } catch (error) {
    log(`Consent list failed: ${error.message}`);
    el.consentResults.innerHTML = `<div class="item"><p>Error: ${error.message}</p></div>`;
  } finally {
    setBusy(el.listConsentsBtn, false);
  }
}

function logout() {
  state.token = "";
  state.user = null;
  el.timelineResults.innerHTML = "";
  el.consentResults.innerHTML = "";
  updateSessionUi();
  log("Logged out.");
}

function bindEvents() {
  el.loginForm.addEventListener("submit", handleLogin);
  el.timelineForm.addEventListener("submit", loadTimeline);
  el.grantBtn.addEventListener("click", grantConsent);
  el.revokeBtn.addEventListener("click", revokeConsent);
  el.listConsentsBtn.addEventListener("click", listConsents);
  el.logoutBtn.addEventListener("click", logout);

  el.seedButtons.forEach((button) => {
    button.addEventListener("click", () => {
      el.email.value = button.dataset.email || "";
      el.password.value = button.dataset.password || "";
      log(`Credential template applied for ${el.email.value}.`);
    });
  });
}

bindEvents();
updateSessionUi();
