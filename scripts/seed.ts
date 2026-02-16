import bcrypt from "bcryptjs";
import { initDatabase, upsertResource, upsertUser } from "../src/db";

async function seed() {
  initDatabase();

  const [adminHash, clinicianHash, patientHash] = await Promise.all([
    bcrypt.hash("Admin123!", 10),
    bcrypt.hash("Clinician123!", 10),
    bcrypt.hash("Patient123!", 10),
  ]);

  const admin = upsertUser({
    id: "user-admin-001",
    email: "admin@ihis.ng",
    passwordHash: adminHash,
    role: "admin",
  });

  const clinician = upsertUser({
    id: "user-clinician-001",
    email: "clinician@ihis.ng",
    passwordHash: clinicianHash,
    role: "clinician",
  });

  const patient = upsertUser({
    id: "user-patient-001",
    email: "patient.ada@ihis.ng",
    passwordHash: patientHash,
    role: "patient",
    patientId: "pat-0001",
  });

  const patientResource = {
    resourceType: "Patient",
    id: "pat-0001",
    identifier: [
      {
        system: "https://ihis.ng/pilot/mrn",
        value: "MRN-0001",
      },
    ],
    name: [
      {
        family: "Okafor",
        given: ["Ada"],
      },
    ],
    gender: "female",
    birthDate: "1992-05-14",
  };

  upsertResource({
    resourceType: "Patient",
    resourceId: "pat-0001",
    patientId: "pat-0001",
    body: patientResource,
    createdBy: admin.id,
  });

  process.stdout.write("Seed complete.\n");
  process.stdout.write(`Admin: ${admin.email} / Admin123!\n`);
  process.stdout.write(`Clinician: ${clinician.email} / Clinician123!\n`);
  process.stdout.write(`Patient: ${patient.email} / Patient123!\n`);
}

void seed();
