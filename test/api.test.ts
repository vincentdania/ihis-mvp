import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import bcrypt from "bcryptjs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildServer } from "../src/server";
import { closeDatabase, upsertResource, upsertUser } from "../src/db";

describe("IHIS API", () => {
  let dbPath: string;
  let app: ReturnType<typeof buildServer>;

  beforeEach(async () => {
    dbPath = path.join(os.tmpdir(), `ihis-test-${Date.now()}-${Math.random()}.db`);
    process.env.DB_PATH = dbPath;
    process.env.JWT_SECRET = "test-secret";

    app = buildServer();

    const [adminHash, clinicianHash, patientHash] = await Promise.all([
      bcrypt.hash("Admin123!", 4),
      bcrypt.hash("Clinician123!", 4),
      bcrypt.hash("Patient123!", 4),
    ]);

    upsertUser({
      id: "user-admin-001",
      email: "admin@ihis.ng",
      passwordHash: adminHash,
      role: "admin",
    });

    upsertUser({
      id: "user-clinician-001",
      email: "clinician@ihis.ng",
      passwordHash: clinicianHash,
      role: "clinician",
    });

    upsertUser({
      id: "user-patient-001",
      email: "patient.ada@ihis.ng",
      passwordHash: patientHash,
      role: "patient",
      patientId: "pat-0001",
    });

    upsertResource({
      resourceType: "Patient",
      resourceId: "pat-0001",
      patientId: "pat-0001",
      createdBy: "user-admin-001",
      body: {
        resourceType: "Patient",
        id: "pat-0001",
        name: [{ family: "Okafor", given: ["Ada"] }],
        gender: "female",
      },
    });

    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    closeDatabase();

    if (fs.existsSync(dbPath)) {
      fs.unlinkSync(dbPath);
    }

    const walPath = `${dbPath}-wal`;
    const shmPath = `${dbPath}-shm`;

    if (fs.existsSync(walPath)) {
      fs.unlinkSync(walPath);
    }

    if (fs.existsSync(shmPath)) {
      fs.unlinkSync(shmPath);
    }
  });

  it("authenticates seeded users", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: {
        email: "clinician@ihis.ng",
        password: "Clinician123!",
      },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.accessToken).toBeTypeOf("string");
    expect(body.user.role).toBe("clinician");
  });

  it("serves root status route", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/",
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.service).toBe("ihis-api");
    expect(body.status).toBe("ok");
  });

  it("serves ui index route", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/ui",
    });

    expect(response.statusCode).toBe(200);
    expect(response.body).toContain("IHIS Pilot Console");
  });

  it("returns auth profile and patient list by role", async () => {
    const clinicianLogin = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: {
        email: "clinician@ihis.ng",
        password: "Clinician123!",
      },
    });

    const patientLogin = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: {
        email: "patient.ada@ihis.ng",
        password: "Patient123!",
      },
    });

    const clinicianToken = clinicianLogin.json().accessToken as string;
    const patientToken = patientLogin.json().accessToken as string;

    const me = await app.inject({
      method: "GET",
      url: "/auth/me",
      headers: { authorization: `Bearer ${clinicianToken}` },
    });

    expect(me.statusCode).toBe(200);
    expect(me.json().user.email).toBe("clinician@ihis.ng");

    const clinicianBeforeConsent = await app.inject({
      method: "GET",
      url: "/patients",
      headers: { authorization: `Bearer ${clinicianToken}` },
    });
    expect(clinicianBeforeConsent.statusCode).toBe(200);
    expect(clinicianBeforeConsent.json().patients).toHaveLength(0);

    const patientListSelf = await app.inject({
      method: "GET",
      url: "/patients",
      headers: { authorization: `Bearer ${patientToken}` },
    });
    expect(patientListSelf.statusCode).toBe(200);
    expect(patientListSelf.json().patients).toHaveLength(1);
    expect(patientListSelf.json().patients[0].patientId).toBe("pat-0001");

    const grant = await app.inject({
      method: "POST",
      url: "/consents/grant",
      headers: { authorization: `Bearer ${patientToken}` },
      payload: {
        patientId: "pat-0001",
        clinicianUserId: "user-clinician-001",
        purpose: "treatment",
      },
    });
    expect(grant.statusCode).toBe(200);

    const clinicianAfterConsent = await app.inject({
      method: "GET",
      url: "/patients",
      headers: { authorization: `Bearer ${clinicianToken}` },
    });
    expect(clinicianAfterConsent.statusCode).toBe(200);
    expect(clinicianAfterConsent.json().patients).toHaveLength(1);
    expect(clinicianAfterConsent.json().patients[0].patientId).toBe("pat-0001");
  });

  it("enforces patient consent for clinician read", async () => {
    const clinicianLogin = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: {
        email: "clinician@ihis.ng",
        password: "Clinician123!",
      },
    });

    const patientLogin = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: {
        email: "patient.ada@ihis.ng",
        password: "Patient123!",
      },
    });

    const clinicianToken = clinicianLogin.json().accessToken as string;
    const patientToken = patientLogin.json().accessToken as string;

    const beforeConsent = await app.inject({
      method: "GET",
      url: "/fhir/Patient/pat-0001",
      headers: {
        authorization: `Bearer ${clinicianToken}`,
      },
    });

    expect(beforeConsent.statusCode).toBe(403);

    const grant = await app.inject({
      method: "POST",
      url: "/consents/grant",
      headers: {
        authorization: `Bearer ${patientToken}`,
      },
      payload: {
        patientId: "pat-0001",
        clinicianUserId: "user-clinician-001",
        purpose: "treatment",
      },
    });

    expect(grant.statusCode).toBe(200);

    const afterConsent = await app.inject({
      method: "GET",
      url: "/fhir/Patient/pat-0001",
      headers: {
        authorization: `Bearer ${clinicianToken}`,
      },
    });

    expect(afterConsent.statusCode).toBe(200);
    expect(afterConsent.json().resource.id).toBe("pat-0001");
  });
});
