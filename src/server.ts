import Fastify, { FastifyReply, FastifyRequest } from "fastify";
import fastifyCors from "@fastify/cors";
import fastifyJwt from "@fastify/jwt";
import fastifyStatic from "@fastify/static";
import bcrypt from "bcryptjs";
import path from "node:path";
import { v4 as uuidv4 } from "uuid";
import {
  findUserByEmail,
  findUserById,
  getImmunizationSummary,
  getLatestResource,
  grantConsent,
  hasActiveConsent,
  initDatabase,
  insertAuditLog,
  listActiveConsentedPatientIds,
  listAuditLogs,
  listConsentsForPatient,
  listLatestResourcesForPatient,
  listPatientSummaries,
  revokeConsent,
  upsertResource,
} from "./db";
import {
  auditQuerySchema,
  encounterResourceSchema,
  grantConsentBodySchema,
  immunizationResourceSchema,
  loginBodySchema,
  medicationStatementResourceSchema,
  patientResourceSchema,
  patientListQuerySchema,
  revokeConsentBodySchema,
  timelineQuerySchema,
} from "./schemas";

type Role = "admin" | "clinician" | "patient";

type AuthUser = {
  sub: string;
  role: Role;
  patientId?: string;
};

function createId(prefix: string): string {
  return `${prefix}-${uuidv4().slice(0, 8)}`;
}

function parsePatientIdFromReference(reference: string): string {
  return reference.replace("Patient/", "");
}

async function authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    reply.status(401).send({ error: "Unauthorized" });
  }
}

function requiresRole(user: AuthUser, allowed: Role[]): boolean {
  return allowed.includes(user.role);
}

function canAccessPatient(input: {
  user: AuthUser;
  patientId: string;
  createdBy?: string;
}): boolean {
  if (input.user.role === "admin") {
    return true;
  }

  if (input.user.role === "patient") {
    return input.user.patientId === input.patientId;
  }

  if (input.user.role === "clinician") {
    if (input.createdBy && input.createdBy === input.user.sub) {
      return true;
    }

    return hasActiveConsent(input.patientId, input.user.sub);
  }

  return false;
}

function auditDenied(input: {
  userId: string;
  action: string;
  patientId?: string;
  resourceType?: string;
  resourceId?: string;
}): void {
  insertAuditLog({
    actorUserId: input.userId,
    action: input.action,
    patientId: input.patientId,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    outcome: "denied",
  });
}

function auditSuccess(input: {
  userId: string;
  action: string;
  patientId?: string;
  resourceType?: string;
  resourceId?: string;
  details?: Record<string, unknown>;
}): void {
  insertAuditLog({
    actorUserId: input.userId,
    action: input.action,
    patientId: input.patientId,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    outcome: "success",
    details: input.details,
  });
}

function authUser(request: FastifyRequest): AuthUser {
  return request.user as AuthUser;
}

export function buildServer() {
  initDatabase();

  const app = Fastify({ logger: false });

  app.register(fastifyCors, {
    origin: true,
    credentials: false,
  });

  app.register(fastifyJwt, {
    secret: process.env.JWT_SECRET || "dev-insecure-change-me",
  });

  app.register(fastifyStatic, {
    root: path.join(process.cwd(), "web"),
    prefix: "/ui/",
  });

  app.get("/", async () => ({
    service: "ihis-api",
    status: "ok",
    docs: {
      health: "/health",
      ui: "/ui",
      login: "/auth/login",
      me: "/auth/me",
      patients: "/patients",
      patientTimeline: "/patients/:patientId/timeline",
      consentGrant: "/consents/grant",
      consentRevoke: "/consents/revoke",
    },
  }));

  app.get("/ui", async (_request, reply) => {
    return reply.sendFile("index.html");
  });

  app.get("/health", async () => ({ status: "ok", service: "ihis-api" }));

  app.post("/auth/login", async (request, reply) => {
    const parsed = loginBodySchema.safeParse(request.body);

    if (!parsed.success) {
      reply.status(400).send({ error: "Invalid login request" });
      return;
    }

    const user = findUserByEmail(parsed.data.email);

    if (!user) {
      reply.status(401).send({ error: "Invalid credentials" });
      return;
    }

    const isValid = await bcrypt.compare(parsed.data.password, user.password_hash);

    if (!isValid) {
      reply.status(401).send({ error: "Invalid credentials" });
      return;
    }

    const token = await reply.jwtSign({
      sub: user.id,
      role: user.role,
      patientId: user.patient_id || undefined,
    });

    reply.send({
      accessToken: token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        patientId: user.patient_id,
      },
    });
  });

  app.get("/auth/me", { preHandler: [authenticate] }, async (request, reply) => {
    const user = authUser(request);
    const profile = findUserById(user.sub);

    if (!profile) {
      reply.status(404).send({ error: "User not found" });
      return;
    }

    reply.send({
      user: {
        id: profile.id,
        email: profile.email,
        role: profile.role,
        patientId: profile.patient_id,
      },
    });
  });

  app.post("/fhir/Patient", { preHandler: [authenticate] }, async (request, reply) => {
    const user = authUser(request);

    if (!requiresRole(user, ["admin", "clinician"])) {
      auditDenied({ userId: user.sub, action: "PATIENT_CREATE" });
      reply.status(403).send({ error: "Forbidden" });
      return;
    }

    const parsed = patientResourceSchema.safeParse(request.body);

    if (!parsed.success) {
      reply.status(400).send({ error: "Invalid Patient payload", details: parsed.error.issues });
      return;
    }

    const patientId = parsed.data.id ?? createId("pat");
    const resource = { ...parsed.data, id: patientId };

    const result = upsertResource({
      resourceType: "Patient",
      resourceId: patientId,
      patientId,
      body: resource,
      createdBy: user.sub,
    });

    auditSuccess({
      userId: user.sub,
      action: "PATIENT_CREATE",
      patientId,
      resourceType: "Patient",
      resourceId: patientId,
      details: { version: result.version },
    });

    reply.status(201).send({
      resource,
      meta: { versionId: result.version },
    });
  });

  app.get("/fhir/Patient/:id", { preHandler: [authenticate] }, async (request, reply) => {
    const user = authUser(request);
    const params = request.params as { id: string };

    const row = getLatestResource("Patient", params.id);

    if (!row) {
      reply.status(404).send({ error: "Patient not found" });
      return;
    }

    const allowed = canAccessPatient({
      user,
      patientId: row.patient_id,
      createdBy: row.created_by,
    });

    if (!allowed) {
      auditDenied({
        userId: user.sub,
        action: "PATIENT_READ",
        patientId: row.patient_id,
        resourceType: "Patient",
        resourceId: row.resource_id,
      });
      reply.status(403).send({ error: "Consent required or access denied" });
      return;
    }

    auditSuccess({
      userId: user.sub,
      action: "PATIENT_READ",
      patientId: row.patient_id,
      resourceType: "Patient",
      resourceId: row.resource_id,
    });

    reply.send({ resource: row.parsedBody, meta: { versionId: row.version } });
  });

  app.post("/fhir/Encounter", { preHandler: [authenticate] }, async (request, reply) => {
    const user = authUser(request);

    if (!requiresRole(user, ["admin", "clinician"])) {
      auditDenied({ userId: user.sub, action: "ENCOUNTER_CREATE" });
      reply.status(403).send({ error: "Forbidden" });
      return;
    }

    const parsed = encounterResourceSchema.safeParse(request.body);

    if (!parsed.success) {
      reply.status(400).send({ error: "Invalid Encounter payload", details: parsed.error.issues });
      return;
    }

    const patientId = parsePatientIdFromReference(parsed.data.subject.reference);
    const encounterId = parsed.data.id ?? createId("enc");
    const resource = {
      ...parsed.data,
      id: encounterId,
      subject: {
        reference: `Patient/${patientId}`,
      },
    };

    const result = upsertResource({
      resourceType: "Encounter",
      resourceId: encounterId,
      patientId,
      body: resource,
      createdBy: user.sub,
    });

    auditSuccess({
      userId: user.sub,
      action: "ENCOUNTER_CREATE",
      patientId,
      resourceType: "Encounter",
      resourceId: encounterId,
      details: { version: result.version },
    });

    reply.status(201).send({ resource, meta: { versionId: result.version } });
  });

  app.post("/fhir/MedicationStatement", { preHandler: [authenticate] }, async (request, reply) => {
    const user = authUser(request);

    if (!requiresRole(user, ["admin", "clinician"])) {
      auditDenied({ userId: user.sub, action: "MEDICATION_CREATE" });
      reply.status(403).send({ error: "Forbidden" });
      return;
    }

    const parsed = medicationStatementResourceSchema.safeParse(request.body);

    if (!parsed.success) {
      reply
        .status(400)
        .send({ error: "Invalid MedicationStatement payload", details: parsed.error.issues });
      return;
    }

    const patientId = parsePatientIdFromReference(parsed.data.subject.reference);
    const medicationId = parsed.data.id ?? createId("med");
    const resource = {
      ...parsed.data,
      id: medicationId,
      subject: {
        reference: `Patient/${patientId}`,
      },
    };

    const result = upsertResource({
      resourceType: "MedicationStatement",
      resourceId: medicationId,
      patientId,
      body: resource,
      createdBy: user.sub,
    });

    auditSuccess({
      userId: user.sub,
      action: "MEDICATION_CREATE",
      patientId,
      resourceType: "MedicationStatement",
      resourceId: medicationId,
      details: { version: result.version },
    });

    reply.status(201).send({ resource, meta: { versionId: result.version } });
  });

  app.post("/fhir/Immunization", { preHandler: [authenticate] }, async (request, reply) => {
    const user = authUser(request);

    if (!requiresRole(user, ["admin", "clinician"])) {
      auditDenied({ userId: user.sub, action: "IMMUNIZATION_CREATE" });
      reply.status(403).send({ error: "Forbidden" });
      return;
    }

    const parsed = immunizationResourceSchema.safeParse(request.body);

    if (!parsed.success) {
      reply.status(400).send({ error: "Invalid Immunization payload", details: parsed.error.issues });
      return;
    }

    const patientId = parsePatientIdFromReference(parsed.data.patient.reference);
    const immunizationId = parsed.data.id ?? createId("imm");
    const resource = {
      ...parsed.data,
      id: immunizationId,
      patient: {
        reference: `Patient/${patientId}`,
      },
    };

    const result = upsertResource({
      resourceType: "Immunization",
      resourceId: immunizationId,
      patientId,
      body: resource,
      createdBy: user.sub,
    });

    auditSuccess({
      userId: user.sub,
      action: "IMMUNIZATION_CREATE",
      patientId,
      resourceType: "Immunization",
      resourceId: immunizationId,
      details: { version: result.version },
    });

    reply.status(201).send({ resource, meta: { versionId: result.version } });
  });

  async function readResource(
    request: FastifyRequest,
    reply: FastifyReply,
    resourceType: "Encounter" | "MedicationStatement" | "Immunization",
    action: string,
  ): Promise<void> {
    const user = authUser(request);
    const params = request.params as { id: string };

    const row = getLatestResource(resourceType, params.id);

    if (!row) {
      reply.status(404).send({ error: `${resourceType} not found` });
      return;
    }

    const allowed = canAccessPatient({
      user,
      patientId: row.patient_id,
      createdBy: row.created_by,
    });

    if (!allowed) {
      auditDenied({
        userId: user.sub,
        action,
        patientId: row.patient_id,
        resourceType,
        resourceId: row.resource_id,
      });
      reply.status(403).send({ error: "Consent required or access denied" });
      return;
    }

    auditSuccess({
      userId: user.sub,
      action,
      patientId: row.patient_id,
      resourceType,
      resourceId: row.resource_id,
    });

    reply.send({ resource: row.parsedBody, meta: { versionId: row.version } });
  }

  app.get("/fhir/Encounter/:id", { preHandler: [authenticate] }, async (request, reply) => {
    await readResource(request, reply, "Encounter", "ENCOUNTER_READ");
  });

  app.get(
    "/fhir/MedicationStatement/:id",
    { preHandler: [authenticate] },
    async (request, reply) => {
      await readResource(request, reply, "MedicationStatement", "MEDICATION_READ");
    },
  );

  app.get("/fhir/Immunization/:id", { preHandler: [authenticate] }, async (request, reply) => {
    await readResource(request, reply, "Immunization", "IMMUNIZATION_READ");
  });

  app.get("/patients", { preHandler: [authenticate] }, async (request, reply) => {
    const user = authUser(request);
    const query = patientListQuerySchema.safeParse(request.query ?? {});

    if (!query.success) {
      reply.status(400).send({ error: "Invalid patient list query", details: query.error.issues });
      return;
    }

    if (!requiresRole(user, ["admin", "clinician", "patient"])) {
      auditDenied({ userId: user.sub, action: "PATIENT_LIST" });
      reply.status(403).send({ error: "Forbidden" });
      return;
    }

    let patientIds: string[] | undefined;

    if (user.role === "patient") {
      patientIds = user.patientId ? [user.patientId] : [];
    } else if (user.role === "clinician") {
      patientIds = listActiveConsentedPatientIds(user.sub);
    }

    const patients = listPatientSummaries({
      q: query.data.q,
      limit: query.data.limit,
      patientIds,
    });

    auditSuccess({
      userId: user.sub,
      action: "PATIENT_LIST",
      details: { count: patients.length },
    });

    reply.send({ patients });
  });

  app.get("/patients/:patientId/timeline", { preHandler: [authenticate] }, async (request, reply) => {
    const user = authUser(request);
    const params = request.params as { patientId: string };
    const query = timelineQuerySchema.safeParse(request.query ?? {});

    if (!query.success) {
      reply.status(400).send({ error: "Invalid query", details: query.error.issues });
      return;
    }

    const allowed = canAccessPatient({ user, patientId: params.patientId });

    if (!allowed) {
      auditDenied({
        userId: user.sub,
        action: "PATIENT_TIMELINE_READ",
        patientId: params.patientId,
      });
      reply.status(403).send({ error: "Consent required or access denied" });
      return;
    }

    const rows = listLatestResourcesForPatient(params.patientId, query.data.resourceType);

    auditSuccess({
      userId: user.sub,
      action: "PATIENT_TIMELINE_READ",
      patientId: params.patientId,
      details: { count: rows.length },
    });

    reply.send({
      patientId: params.patientId,
      entries: rows.map((row) => ({
        resourceType: row.resource_type,
        resourceId: row.resource_id,
        version: row.version,
        recordedAt: row.created_at,
        resource: row.parsedBody,
      })),
    });
  });

  app.post("/consents/grant", { preHandler: [authenticate] }, async (request, reply) => {
    const user = authUser(request);
    const parsed = grantConsentBodySchema.safeParse(request.body);

    if (!parsed.success) {
      reply.status(400).send({ error: "Invalid consent payload", details: parsed.error.issues });
      return;
    }

    if (!requiresRole(user, ["patient", "admin"])) {
      auditDenied({ userId: user.sub, action: "CONSENT_GRANT", patientId: parsed.data.patientId });
      reply.status(403).send({ error: "Only patients or admins can grant consent" });
      return;
    }

    if (user.role === "patient" && user.patientId !== parsed.data.patientId) {
      auditDenied({ userId: user.sub, action: "CONSENT_GRANT", patientId: parsed.data.patientId });
      reply.status(403).send({ error: "You can only grant consent for your own record" });
      return;
    }

    const clinician = findUserById(parsed.data.clinicianUserId);

    if (!clinician || clinician.role !== "clinician") {
      reply.status(400).send({ error: "Invalid clinician user id" });
      return;
    }

    const consent = grantConsent({
      patientId: parsed.data.patientId,
      clinicianUserId: parsed.data.clinicianUserId,
      purpose: parsed.data.purpose,
      endAt: parsed.data.endAt,
      actorUserId: user.sub,
    });

    auditSuccess({
      userId: user.sub,
      action: "CONSENT_GRANT",
      patientId: parsed.data.patientId,
      details: { clinicianUserId: parsed.data.clinicianUserId },
    });

    reply.send({ consent });
  });

  app.post("/consents/revoke", { preHandler: [authenticate] }, async (request, reply) => {
    const user = authUser(request);
    const parsed = revokeConsentBodySchema.safeParse(request.body);

    if (!parsed.success) {
      reply.status(400).send({ error: "Invalid revoke payload", details: parsed.error.issues });
      return;
    }

    if (!requiresRole(user, ["patient", "admin"])) {
      auditDenied({ userId: user.sub, action: "CONSENT_REVOKE", patientId: parsed.data.patientId });
      reply.status(403).send({ error: "Only patients or admins can revoke consent" });
      return;
    }

    if (user.role === "patient" && user.patientId !== parsed.data.patientId) {
      auditDenied({ userId: user.sub, action: "CONSENT_REVOKE", patientId: parsed.data.patientId });
      reply.status(403).send({ error: "You can only revoke consent for your own record" });
      return;
    }

    const clinician = findUserById(parsed.data.clinicianUserId);

    if (!clinician || clinician.role !== "clinician") {
      reply.status(400).send({ error: "Invalid clinician user id" });
      return;
    }

    const consent = revokeConsent({
      patientId: parsed.data.patientId,
      clinicianUserId: parsed.data.clinicianUserId,
      actorUserId: user.sub,
    });

    auditSuccess({
      userId: user.sub,
      action: "CONSENT_REVOKE",
      patientId: parsed.data.patientId,
      details: { clinicianUserId: parsed.data.clinicianUserId },
    });

    reply.send({ consent });
  });

  app.get("/consents/:patientId", { preHandler: [authenticate] }, async (request, reply) => {
    const user = authUser(request);
    const params = request.params as { patientId: string };

    const canList = user.role === "admin" || (user.role === "patient" && user.patientId === params.patientId);

    if (!canList) {
      auditDenied({ userId: user.sub, action: "CONSENT_LIST", patientId: params.patientId });
      reply.status(403).send({ error: "Forbidden" });
      return;
    }

    const consents = listConsentsForPatient(params.patientId);

    auditSuccess({
      userId: user.sub,
      action: "CONSENT_LIST",
      patientId: params.patientId,
      details: { count: consents.length },
    });

    reply.send({ patientId: params.patientId, consents });
  });

  app.get("/audit", { preHandler: [authenticate] }, async (request, reply) => {
    const user = authUser(request);

    if (user.role !== "admin") {
      auditDenied({ userId: user.sub, action: "AUDIT_READ" });
      reply.status(403).send({ error: "Admin only" });
      return;
    }

    const parsed = auditQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      reply.status(400).send({ error: "Invalid audit query", details: parsed.error.issues });
      return;
    }

    const logs = listAuditLogs(parsed.data);

    auditSuccess({ userId: user.sub, action: "AUDIT_READ", details: { count: logs.length } });

    reply.send({ logs });
  });

  app.get("/reports/immunization-summary", { preHandler: [authenticate] }, async (request, reply) => {
    const user = authUser(request);

    if (!requiresRole(user, ["admin", "clinician"])) {
      auditDenied({ userId: user.sub, action: "REPORT_IMMUNIZATION_SUMMARY" });
      reply.status(403).send({ error: "Forbidden" });
      return;
    }

    const summary = getImmunizationSummary();

    auditSuccess({
      userId: user.sub,
      action: "REPORT_IMMUNIZATION_SUMMARY",
      details: summary,
    });

    reply.send(summary);
  });

  return app;
}
