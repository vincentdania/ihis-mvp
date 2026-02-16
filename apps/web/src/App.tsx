import { FormEvent, useMemo, useState } from "react";
import { api } from "./api";
import type { ConsentRow, PatientSummary, SessionUser, TimelineEntry } from "./types";

type SessionState = {
  token: string;
  user: SessionUser;
};

const QUICK_USERS = [
  { label: "Admin", email: "admin@ihis.ng", password: "Admin123!" },
  { label: "Kano Clinician", email: "clinician.kano@ihis.ng", password: "KanoClinician123!" },
  { label: "Lagos Clinician", email: "clinician.lagos@ihis.ng", password: "LagosClinician123!" },
  { label: "Enugu Clinician", email: "clinician.enugu@ihis.ng", password: "EnuguClinician123!" },
  {
    label: "Port Harcourt Clinician",
    email: "clinician.portharcourt@ihis.ng",
    password: "PortHarcourtClinician123!",
  },
  { label: "Benin Clinician", email: "clinician.benin@ihis.ng", password: "BeninClinician123!" },
  { label: "Deborah", email: "patient.deborah@ihis.ng", password: "Deborah123!" },
  { label: "Amina", email: "patient.amina@ihis.ng", password: "Amina123!" },
  { label: "Emeka", email: "patient.emeka@ihis.ng", password: "Emeka123!" },
];

const DEFAULT_CLINICIAN_IDS = [
  "user-clinician-kano-001",
  "user-clinician-lagos-001",
  "user-clinician-enugu-001",
  "user-clinician-portharcourt-001",
  "user-clinician-benin-001",
];

function timestamp(input: string): string {
  if (!input) {
    return "-";
  }

  const date = new Date(input);
  if (Number.isNaN(date.getTime())) {
    return input;
  }

  return date.toLocaleString();
}

function extractResourceText(entry: TimelineEntry): string {
  const resource = entry.resource;

  if (entry.resourceType === "Encounter") {
    const reasonCode = (resource.reasonCode as Array<Record<string, unknown>> | undefined) ?? [];
    return typeof reasonCode[0]?.text === "string" ? reasonCode[0].text : "Encounter";
  }

  if (entry.resourceType === "MedicationStatement") {
    const medication = resource.medicationCodeableConcept as Record<string, unknown> | undefined;
    const dosage = (resource.dosage as Array<Record<string, unknown>> | undefined) ?? [];

    const medicationText = typeof medication?.text === "string" ? medication.text : "Medication";
    const dosageText = typeof dosage[0]?.text === "string" ? dosage[0].text : "";

    return dosageText ? `${medicationText}. ${dosageText}` : medicationText;
  }

  if (entry.resourceType === "Immunization") {
    const vaccineCode = resource.vaccineCode as Record<string, unknown> | undefined;
    return typeof vaccineCode?.text === "string" ? vaccineCode.text : "Immunization";
  }

  return entry.resourceType;
}

function extractFacility(entry: TimelineEntry): string {
  const text = extractResourceText(entry);
  const direct = text.match(/Facility:\s*([^\.]+)\./i);

  if (direct?.[1]) {
    return direct[1].trim();
  }

  const administered = text.match(/administered at\s+([^.)]+)(?:\)|\.|$)/i);
  if (administered?.[1]) {
    return administered[1].trim();
  }

  return "Facility not specified";
}

export function App() {
  const [session, setSession] = useState<SessionState | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [patientSearch, setPatientSearch] = useState("");
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedPatientName, setSelectedPatientName] = useState("");

  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [consents, setConsents] = useState<ConsentRow[]>([]);

  const [consentClinicianId, setConsentClinicianId] = useState(DEFAULT_CLINICIAN_IDS[0]);
  const [consentPurpose, setConsentPurpose] = useState("Continuity of care across pilot facilities");

  const [activity, setActivity] = useState<string[]>(["Ready."]);

  const user = session?.user ?? null;
  const token = session?.token ?? "";

  const canManageConsent = user?.role === "admin" || user?.role === "patient";
  const canBrowsePatients = user?.role === "admin" || user?.role === "clinician";

  const activePatientId = useMemo(() => {
    if (!user) {
      return "";
    }

    if (user.role === "patient") {
      return user.patientId ?? "";
    }

    return selectedPatientId;
  }, [selectedPatientId, user]);

  function addActivity(message: string): void {
    const stamp = new Date().toLocaleTimeString();
    setActivity((prev) => [`[${stamp}] ${message}`, ...prev].slice(0, 140));
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const login = await api.login(email.trim(), password);
      const me = await api.me(login.accessToken);

      const nextSession: SessionState = {
        token: login.accessToken,
        user: me.user,
      };

      setSession(nextSession);
      setTimeline([]);
      setConsents([]);
      setPatients([]);
      setSelectedPatientName("");

      if (me.user.role === "patient" && me.user.patientId) {
        setSelectedPatientId(me.user.patientId);
      }

      addActivity(`Logged in as ${me.user.email} (${me.user.role}).`);

      if (me.user.role === "admin" || me.user.role === "clinician") {
        const list = await api.listPatients(login.accessToken);
        setPatients(list.patients);
        if (list.patients.length > 0) {
          setSelectedPatientId(list.patients[0].patientId);
          setSelectedPatientName(list.patients[0].fullName);
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Login failed";
      setError(message);
      addActivity(`Login failed: ${message}`);
    } finally {
      setIsLoading(false);
    }
  }

  async function searchPatients(): Promise<void> {
    if (!token || !canBrowsePatients) {
      return;
    }

    try {
      const list = await api.listPatients(token, patientSearch);
      setPatients(list.patients);
      addActivity(`Loaded ${list.patients.length} patient summaries.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load patients";
      setError(message);
      addActivity(`Patient search failed: ${message}`);
    }
  }

  async function loadTimeline(patientId?: string): Promise<void> {
    const resolved = patientId ?? activePatientId;

    if (!token || !resolved) {
      setError("Select a patient first.");
      return;
    }

    setError(null);

    try {
      const result = await api.getTimeline(token, resolved);
      setTimeline(result.entries);
      addActivity(`Loaded timeline for ${resolved} (${result.entries.length} records).`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load timeline";
      setError(message);
      addActivity(`Timeline load failed: ${message}`);
      setTimeline([]);
    }
  }

  async function loadConsents(patientId?: string): Promise<void> {
    const resolved = patientId ?? activePatientId;

    if (!token || !resolved) {
      setError("Select a patient first.");
      return;
    }

    setError(null);

    try {
      const result = await api.listConsents(token, resolved);
      setConsents(result.consents);
      addActivity(`Loaded ${result.consents.length} consent records for ${resolved}.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load consents";
      setError(message);
      addActivity(`Consent list failed: ${message}`);
      setConsents([]);
    }
  }

  async function submitConsent(action: "grant" | "revoke"): Promise<void> {
    if (!token || !activePatientId || !consentClinicianId) {
      setError("Patient and clinician IDs are required.");
      return;
    }

    try {
      if (action === "grant") {
        await api.grantConsent(token, {
          patientId: activePatientId,
          clinicianUserId: consentClinicianId,
          purpose: consentPurpose,
        });
        addActivity(`Granted consent for ${consentClinicianId} on ${activePatientId}.`);
      } else {
        await api.revokeConsent(token, {
          patientId: activePatientId,
          clinicianUserId: consentClinicianId,
        });
        addActivity(`Revoked consent for ${consentClinicianId} on ${activePatientId}.`);
      }

      await loadConsents(activePatientId);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Consent request failed";
      setError(message);
      addActivity(`Consent update failed: ${message}`);
    }
  }

  function usePreset(emailPreset: string, passwordPreset: string): void {
    setEmail(emailPreset);
    setPassword(passwordPreset);
  }

  function logout(): void {
    if (user) {
      addActivity(`Logged out ${user.email}.`);
    }

    setSession(null);
    setPatients([]);
    setTimeline([]);
    setConsents([]);
    setSelectedPatientId("");
    setSelectedPatientName("");
    setError(null);
  }

  return (
    <div className="app-shell">
      <header className="header">
        <div>
          <p className="kicker">Interoperable Health Information System</p>
          <h1>IHIS Web Application</h1>
        </div>
        <p className="api-badge">API: {api.baseUrl}</p>
      </header>

      <section className="card">
        <div className="section-head">
          <h2>Authentication</h2>
          {user ? <button onClick={logout}>Logout</button> : null}
        </div>

        <div className="preset-grid">
          {QUICK_USERS.map((preset) => (
            <button
              key={preset.email}
              className="secondary"
              onClick={() => usePreset(preset.email, preset.password)}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <form className="login-form" onSubmit={handleLogin}>
          <label>
            Email
            <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required />
          </label>
          <label>
            Password
            <input
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              required
            />
          </label>
          <button disabled={isLoading} type="submit">
            {isLoading ? "Signing In..." : "Sign In"}
          </button>
        </form>

        {user ? (
          <div className="session-note">
            Logged in as <strong>{user.email}</strong> ({user.role})
            {user.patientId ? ` • Patient ID: ${user.patientId}` : ""}
          </div>
        ) : null}

        {error ? <p className="error">{error}</p> : null}
      </section>

      {user ? (
        <div className="workspace-grid">
          <section className="card">
            <div className="section-head">
              <h2>Patient Explorer</h2>
              {canBrowsePatients ? (
                <button className="secondary" onClick={() => void searchPatients()}>
                  Refresh
                </button>
              ) : null}
            </div>

            {canBrowsePatients ? (
              <div className="search-row">
                <input
                  value={patientSearch}
                  onChange={(event) => setPatientSearch(event.target.value)}
                  placeholder="Search by name, patient ID, phone"
                />
                <button onClick={() => void searchPatients()}>Search</button>
              </div>
            ) : null}

            <div className="patient-list">
              {(canBrowsePatients ? patients : []).map((patient) => (
                <button
                  key={patient.patientId}
                  className={`patient-item ${selectedPatientId === patient.patientId ? "active" : ""}`}
                  onClick={() => {
                    setSelectedPatientId(patient.patientId);
                    setSelectedPatientName(patient.fullName);
                  }}
                >
                  <span>{patient.fullName}</span>
                  <small>{patient.patientId}</small>
                </button>
              ))}

              {user.role === "patient" ? (
                <div className="patient-item active readonly">
                  <span>{user.email}</span>
                  <small>{user.patientId}</small>
                </div>
              ) : null}
            </div>

            <div className="action-row">
              <button onClick={() => void loadTimeline()}>Load Timeline</button>
              <button className="secondary" onClick={() => void loadConsents()}>
                Load Consents
              </button>
            </div>
          </section>

          <section className="card">
            <div className="section-head">
              <h2>Timeline {activePatientId ? `• ${activePatientId}` : ""}</h2>
              {selectedPatientName ? <p className="inline-note">{selectedPatientName}</p> : null}
            </div>

            <div className="timeline-list">
              {timeline.length === 0 ? <p className="muted">No timeline loaded yet.</p> : null}
              {timeline.map((entry) => (
                <article className="timeline-card" key={`${entry.resourceType}-${entry.resourceId}`}>
                  <div className="timeline-head">
                    <span className="pill">{entry.resourceType}</span>
                    <strong>{entry.resourceId}</strong>
                  </div>
                  <p>{extractResourceText(entry)}</p>
                  <div className="meta-row">
                    <span>{extractFacility(entry)}</span>
                    <span>{timestamp(entry.recordedAt)}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {canManageConsent ? (
            <section className="card consent-card">
              <div className="section-head">
                <h2>Consent Management</h2>
              </div>

              {user.role === "admin" ? (
                <label>
                  Patient ID
                  <input value={selectedPatientId} onChange={(event) => setSelectedPatientId(event.target.value)} />
                </label>
              ) : null}

              <label>
                Clinician User ID
                <input
                  value={consentClinicianId}
                  onChange={(event) => setConsentClinicianId(event.target.value)}
                  list="clinician-id-list"
                />
              </label>

              <datalist id="clinician-id-list">
                {DEFAULT_CLINICIAN_IDS.map((id) => (
                  <option key={id} value={id} />
                ))}
              </datalist>

              <label>
                Purpose
                <input value={consentPurpose} onChange={(event) => setConsentPurpose(event.target.value)} />
              </label>

              <div className="action-row">
                <button onClick={() => void submitConsent("grant")}>Grant Consent</button>
                <button className="danger" onClick={() => void submitConsent("revoke")}>
                  Revoke Consent
                </button>
                <button className="secondary" onClick={() => void loadConsents()}>
                  Refresh Consents
                </button>
              </div>

              <div className="consent-list">
                {consents.length === 0 ? <p className="muted">No consent records loaded.</p> : null}
                {consents.map((consent) => (
                  <article className="consent-item" key={`${consent.patient_id}-${consent.clinician_user_id}`}>
                    <div>
                      <strong>{consent.clinician_user_id}</strong>
                      <p>{consent.purpose}</p>
                    </div>
                    <span className={`status ${consent.status}`}>{consent.status}</span>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      <section className="card">
        <div className="section-head">
          <h2>Activity</h2>
        </div>
        <pre className="activity-log">{activity.join("\n")}</pre>
      </section>
    </div>
  );
}
