import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

export type UserRole = "admin" | "clinician" | "patient";

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  role: UserRole;
  patient_id: string | null;
  created_at: string;
}

export interface ResourceRow {
  resource_type: string;
  resource_id: string;
  patient_id: string;
  version: number;
  body: string;
  created_by: string;
  created_at: string;
}

export interface ConsentRow {
  patient_id: string;
  clinician_user_id: string;
  purpose: string;
  status: "active" | "revoked";
  end_at: string | null;
  updated_by: string;
  updated_at: string;
}

export interface AuditLogRow {
  id: number;
  actor_user_id: string;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  patient_id: string | null;
  outcome: string;
  details: string | null;
  created_at: string;
}

export interface PatientSummary {
  patientId: string;
  fullName: string;
  gender: string | null;
  birthDate: string | null;
  phone: string | null;
  lastUpdatedAt: string;
}

let db: Database.Database | null = null;
let activeDbPath: string | null = null;

function nowIso(): string {
  return new Date().toISOString();
}

function resolveDbPath(): string {
  return process.env.DB_PATH?.trim() || path.join(process.cwd(), "data", "ihis.db");
}

function ensureDbDirectory(dbPath: string): void {
  if (dbPath === ":memory:") {
    return;
  }

  const dir = path.dirname(dbPath);
  fs.mkdirSync(dir, { recursive: true });
}

export function getDb(): Database.Database {
  const dbPath = resolveDbPath();

  if (db && activeDbPath === dbPath) {
    return db;
  }

  if (db) {
    db.close();
  }

  ensureDbDirectory(dbPath);
  db = new Database(dbPath);
  activeDbPath = dbPath;
  db.pragma("journal_mode = WAL");

  return db;
}

export function closeDatabase(): void {
  if (db) {
    db.close();
    db = null;
    activeDbPath = null;
  }
}

export function initDatabase(): void {
  const database = getDb();

  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'clinician', 'patient')),
      patient_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS resources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resource_type TEXT NOT NULL,
      resource_id TEXT NOT NULL,
      patient_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      body TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(resource_type, resource_id, version)
    );

    CREATE INDEX IF NOT EXISTS idx_resources_type_id ON resources(resource_type, resource_id);
    CREATE INDEX IF NOT EXISTS idx_resources_patient ON resources(patient_id);

    CREATE TABLE IF NOT EXISTS consents (
      patient_id TEXT NOT NULL,
      clinician_user_id TEXT NOT NULL,
      purpose TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('active', 'revoked')),
      end_at TEXT,
      updated_by TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY(patient_id, clinician_user_id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id TEXT NOT NULL,
      action TEXT NOT NULL,
      resource_type TEXT,
      resource_id TEXT,
      patient_id TEXT,
      outcome TEXT NOT NULL,
      details TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audit_patient ON audit_logs(patient_id);
    CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs(action);
  `);
}

export function upsertUser(input: {
  id: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  patientId?: string | null;
}): UserRow {
  const database = getDb();
  const createdAt = nowIso();

  const stmt = database.prepare(`
    INSERT INTO users (id, email, password_hash, role, patient_id, created_at)
    VALUES (@id, @email, @password_hash, @role, @patient_id, @created_at)
    ON CONFLICT(email) DO UPDATE SET
      id = excluded.id,
      password_hash = excluded.password_hash,
      role = excluded.role,
      patient_id = excluded.patient_id
  `);

  stmt.run({
    id: input.id,
    email: input.email.toLowerCase(),
    password_hash: input.passwordHash,
    role: input.role,
    patient_id: input.patientId ?? null,
    created_at: createdAt,
  });

  return findUserByEmail(input.email) as UserRow;
}

export function findUserByEmail(email: string): UserRow | undefined {
  const database = getDb();
  return database
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(email.toLowerCase()) as UserRow | undefined;
}

export function findUserById(userId: string): UserRow | undefined {
  const database = getDb();
  return database.prepare("SELECT * FROM users WHERE id = ?").get(userId) as UserRow | undefined;
}

export function upsertResource(input: {
  resourceType: string;
  resourceId: string;
  patientId: string;
  body: unknown;
  createdBy: string;
}): { version: number } {
  const database = getDb();

  const latest = database
    .prepare(
      "SELECT MAX(version) AS version FROM resources WHERE resource_type = ? AND resource_id = ?",
    )
    .get(input.resourceType, input.resourceId) as { version: number | null };

  const nextVersion = (latest.version ?? 0) + 1;

  database
    .prepare(
      `
      INSERT INTO resources (
        resource_type,
        resource_id,
        patient_id,
        version,
        body,
        created_by,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    )
    .run(
      input.resourceType,
      input.resourceId,
      input.patientId,
      nextVersion,
      JSON.stringify(input.body),
      input.createdBy,
      nowIso(),
    );

  return { version: nextVersion };
}

export function getLatestResource(
  resourceType: string,
  resourceId: string,
): (ResourceRow & { parsedBody: Record<string, unknown> }) | undefined {
  const database = getDb();

  const row = database
    .prepare(
      `
      SELECT resource_type, resource_id, patient_id, version, body, created_by, created_at
      FROM resources
      WHERE resource_type = ? AND resource_id = ?
      ORDER BY version DESC
      LIMIT 1
    `,
    )
    .get(resourceType, resourceId) as ResourceRow | undefined;

  if (!row) {
    return undefined;
  }

  return {
    ...row,
    parsedBody: JSON.parse(row.body) as Record<string, unknown>,
  };
}

export function listLatestResourcesForPatient(
  patientId: string,
  resourceType?: string,
): Array<ResourceRow & { parsedBody: Record<string, unknown> }> {
  const database = getDb();

  const baseSql = `
    SELECT r.resource_type, r.resource_id, r.patient_id, r.version, r.body, r.created_by, r.created_at
    FROM resources r
    JOIN (
      SELECT resource_type, resource_id, MAX(version) AS max_version
      FROM resources
      WHERE patient_id = ?
      ${resourceType ? "AND resource_type = ?" : ""}
      GROUP BY resource_type, resource_id
    ) latest
      ON r.resource_type = latest.resource_type
      AND r.resource_id = latest.resource_id
      AND r.version = latest.max_version
    ORDER BY r.created_at DESC
  `;

  const rows = (resourceType
    ? database.prepare(baseSql).all(patientId, resourceType)
    : database.prepare(baseSql).all(patientId)) as ResourceRow[];

  return rows.map((row) => ({
    ...row,
    parsedBody: JSON.parse(row.body) as Record<string, unknown>,
  }));
}

function parsePatientSummary(row: { resource_id: string; body: string; created_at: string }): PatientSummary {
  const body = JSON.parse(row.body) as Record<string, unknown>;
  const names = (body.name as Array<Record<string, unknown>> | undefined) ?? [];
  const firstName = names[0] ?? {};

  const fullName =
    typeof firstName.text === "string" && firstName.text.trim()
      ? firstName.text
      : `${((firstName.given as string[] | undefined) ?? []).join(" ")} ${String(firstName.family ?? "")}`.trim() ||
        row.resource_id;

  const telecom = (body.telecom as Array<Record<string, unknown>> | undefined) ?? [];
  const phoneEntry = telecom.find((entry) => entry.system === "phone");

  return {
    patientId: row.resource_id,
    fullName,
    gender: typeof body.gender === "string" ? body.gender : null,
    birthDate: typeof body.birthDate === "string" ? body.birthDate : null,
    phone: typeof phoneEntry?.value === "string" ? phoneEntry.value : null,
    lastUpdatedAt: row.created_at,
  };
}

export function listPatientSummaries(input?: {
  q?: string;
  limit?: number;
  patientIds?: string[];
}): PatientSummary[] {
  const database = getDb();
  const limit = Math.min(Math.max(input?.limit ?? 50, 1), 200);
  const query = input?.q?.trim().toLowerCase();
  const patientIdsProvided = Array.isArray(input?.patientIds);
  const patientIdFilter = patientIdsProvided ? new Set(input?.patientIds ?? []) : null;

  if (patientIdFilter && patientIdFilter.size === 0) {
    return [];
  }

  const rows = database
    .prepare(
      `
      SELECT r.resource_id, r.body, r.created_at
      FROM resources r
      JOIN (
        SELECT resource_id, MAX(version) AS max_version
        FROM resources
        WHERE resource_type = 'Patient'
        GROUP BY resource_id
      ) latest
        ON r.resource_id = latest.resource_id
        AND r.version = latest.max_version
      WHERE r.resource_type = 'Patient'
      ORDER BY r.created_at DESC
    `,
    )
    .all() as Array<{ resource_id: string; body: string; created_at: string }>;

  const summaries = rows
    .filter((row) => !patientIdFilter || patientIdFilter.has(row.resource_id))
    .map(parsePatientSummary)
    .filter((summary) => {
      if (!query) {
        return true;
      }

      const haystack = `${summary.patientId} ${summary.fullName} ${summary.phone ?? ""}`.toLowerCase();
      return haystack.includes(query);
    })
    .slice(0, limit);

  return summaries;
}

export function listActiveConsentedPatientIds(clinicianUserId: string): string[] {
  const database = getDb();
  const now = Date.now();

  const rows = database
    .prepare(
      `
      SELECT patient_id, status, end_at
      FROM consents
      WHERE clinician_user_id = ?
    `,
    )
    .all(clinicianUserId) as Array<{
    patient_id: string;
    status: "active" | "revoked";
    end_at: string | null;
  }>;

  return rows
    .filter((row) => {
      if (row.status !== "active") {
        return false;
      }

      if (!row.end_at) {
        return true;
      }

      return new Date(row.end_at).getTime() > now;
    })
    .map((row) => row.patient_id);
}

export function hasActiveConsent(patientId: string, clinicianUserId: string): boolean {
  const database = getDb();

  const consent = database
    .prepare(
      `
      SELECT status, end_at
      FROM consents
      WHERE patient_id = ? AND clinician_user_id = ?
      LIMIT 1
    `,
    )
    .get(patientId, clinicianUserId) as { status: "active" | "revoked"; end_at: string | null } | undefined;

  if (!consent) {
    return false;
  }

  if (consent.status !== "active") {
    return false;
  }

  if (!consent.end_at) {
    return true;
  }

  return new Date(consent.end_at).getTime() > Date.now();
}

export function grantConsent(input: {
  patientId: string;
  clinicianUserId: string;
  purpose: string;
  endAt?: string | null;
  actorUserId: string;
}): ConsentRow {
  const database = getDb();

  database
    .prepare(
      `
      INSERT INTO consents (
        patient_id,
        clinician_user_id,
        purpose,
        status,
        end_at,
        updated_by,
        updated_at
      ) VALUES (?, ?, ?, 'active', ?, ?, ?)
      ON CONFLICT(patient_id, clinician_user_id)
      DO UPDATE SET
        purpose = excluded.purpose,
        status = 'active',
        end_at = excluded.end_at,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at
    `,
    )
    .run(
      input.patientId,
      input.clinicianUserId,
      input.purpose,
      input.endAt ?? null,
      input.actorUserId,
      nowIso(),
    );

  return getConsent(input.patientId, input.clinicianUserId) as ConsentRow;
}

export function revokeConsent(input: {
  patientId: string;
  clinicianUserId: string;
  actorUserId: string;
}): ConsentRow {
  const database = getDb();

  database
    .prepare(
      `
      INSERT INTO consents (
        patient_id,
        clinician_user_id,
        purpose,
        status,
        end_at,
        updated_by,
        updated_at
      ) VALUES (?, ?, 'revoked by owner', 'revoked', NULL, ?, ?)
      ON CONFLICT(patient_id, clinician_user_id)
      DO UPDATE SET
        status = 'revoked',
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at
    `,
    )
    .run(input.patientId, input.clinicianUserId, input.actorUserId, nowIso());

  return getConsent(input.patientId, input.clinicianUserId) as ConsentRow;
}

export function getConsent(patientId: string, clinicianUserId: string): ConsentRow | undefined {
  const database = getDb();
  return database
    .prepare(
      `
      SELECT patient_id, clinician_user_id, purpose, status, end_at, updated_by, updated_at
      FROM consents
      WHERE patient_id = ? AND clinician_user_id = ?
      LIMIT 1
    `,
    )
    .get(patientId, clinicianUserId) as ConsentRow | undefined;
}

export function listConsentsForPatient(patientId: string): ConsentRow[] {
  const database = getDb();
  return database
    .prepare(
      `
      SELECT patient_id, clinician_user_id, purpose, status, end_at, updated_by, updated_at
      FROM consents
      WHERE patient_id = ?
      ORDER BY updated_at DESC
    `,
    )
    .all(patientId) as ConsentRow[];
}

export function insertAuditLog(input: {
  actorUserId: string;
  action: string;
  resourceType?: string;
  resourceId?: string;
  patientId?: string;
  outcome: "success" | "denied" | "failure";
  details?: Record<string, unknown>;
}): void {
  const database = getDb();

  database
    .prepare(
      `
      INSERT INTO audit_logs (
        actor_user_id,
        action,
        resource_type,
        resource_id,
        patient_id,
        outcome,
        details,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    )
    .run(
      input.actorUserId,
      input.action,
      input.resourceType ?? null,
      input.resourceId ?? null,
      input.patientId ?? null,
      input.outcome,
      input.details ? JSON.stringify(input.details) : null,
      nowIso(),
    );
}

export function listAuditLogs(input?: {
  limit?: number;
  patientId?: string;
}): Array<AuditLogRow & { parsedDetails: Record<string, unknown> | null }> {
  const database = getDb();
  const limit = Math.min(Math.max(input?.limit ?? 50, 1), 500);

  let rows: AuditLogRow[];

  if (input?.patientId) {
    rows = database
      .prepare(
        `
        SELECT id, actor_user_id, action, resource_type, resource_id, patient_id, outcome, details, created_at
        FROM audit_logs
        WHERE patient_id = ?
        ORDER BY id DESC
        LIMIT ?
      `,
      )
      .all(input.patientId, limit) as AuditLogRow[];
  } else {
    rows = database
      .prepare(
        `
        SELECT id, actor_user_id, action, resource_type, resource_id, patient_id, outcome, details, created_at
        FROM audit_logs
        ORDER BY id DESC
        LIMIT ?
      `,
      )
      .all(limit) as AuditLogRow[];
  }

  return rows.map((row) => ({
    ...row,
    parsedDetails: row.details ? (JSON.parse(row.details) as Record<string, unknown>) : null,
  }));
}

export function getImmunizationSummary(): {
  totalEvents: number;
  uniquePatients: number;
} {
  const database = getDb();

  const row = database
    .prepare(
      `
      SELECT
        COUNT(*) AS total_events,
        COUNT(DISTINCT patient_id) AS unique_patients
      FROM resources
      WHERE resource_type = 'Immunization'
    `,
    )
    .get() as { total_events: number; unique_patients: number };

  return {
    totalEvents: row.total_events,
    uniquePatients: row.unique_patients,
  };
}
