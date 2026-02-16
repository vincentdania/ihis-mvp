import bcrypt from "bcryptjs";
import { getDb, grantConsent, initDatabase, upsertResource, upsertUser } from "../src/db";

type DemoResourceInput = {
  resourceType: "Patient" | "Encounter" | "MedicationStatement" | "Immunization";
  resourceId: string;
  patientId: string;
  body: Record<string, unknown>;
  createdBy: string;
  createdAt: string;
};

function insertResourceAt(input: DemoResourceInput): void {
  const result = upsertResource({
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    patientId: input.patientId,
    body: input.body,
    createdBy: input.createdBy,
  });

  getDb()
    .prepare(
      `
      UPDATE resources
      SET created_at = ?
      WHERE resource_type = ? AND resource_id = ? AND version = ?
    `,
    )
    .run(input.createdAt, input.resourceType, input.resourceId, result.version);
}

async function seedDemoDeborah() {
  initDatabase();

  const [
    adminHash,
    deborahHash,
    aminaHash,
    emekaHash,
    kanoClinicianHash,
    lagosClinicianHash,
    enuguClinicianHash,
    portHarcourtClinicianHash,
    beninClinicianHash,
  ] = await Promise.all([
    bcrypt.hash("Admin123!", 10),
    bcrypt.hash("Deborah123!", 10),
    bcrypt.hash("Amina123!", 10),
    bcrypt.hash("Emeka123!", 10),
    bcrypt.hash("KanoClinician123!", 10),
    bcrypt.hash("LagosClinician123!", 10),
    bcrypt.hash("EnuguClinician123!", 10),
    bcrypt.hash("PortHarcourtClinician123!", 10),
    bcrypt.hash("BeninClinician123!", 10),
  ]);

  const admin = upsertUser({
    id: "user-admin-001",
    email: "admin@ihis.ng",
    passwordHash: adminHash,
    role: "admin",
  });

  const deborah = upsertUser({
    id: "user-patient-deborah-001",
    email: "patient.deborah@ihis.ng",
    passwordHash: deborahHash,
    role: "patient",
    patientId: "pat-deborah-001",
  });

  const amina = upsertUser({
    id: "user-patient-amina-001",
    email: "patient.amina@ihis.ng",
    passwordHash: aminaHash,
    role: "patient",
    patientId: "pat-amina-001",
  });

  const emeka = upsertUser({
    id: "user-patient-emeka-001",
    email: "patient.emeka@ihis.ng",
    passwordHash: emekaHash,
    role: "patient",
    patientId: "pat-emeka-001",
  });

  const kanoClinician = upsertUser({
    id: "user-clinician-kano-001",
    email: "clinician.kano@ihis.ng",
    passwordHash: kanoClinicianHash,
    role: "clinician",
  });

  const lagosClinician = upsertUser({
    id: "user-clinician-lagos-001",
    email: "clinician.lagos@ihis.ng",
    passwordHash: lagosClinicianHash,
    role: "clinician",
  });

  const enuguClinician = upsertUser({
    id: "user-clinician-enugu-001",
    email: "clinician.enugu@ihis.ng",
    passwordHash: enuguClinicianHash,
    role: "clinician",
  });

  const portHarcourtClinician = upsertUser({
    id: "user-clinician-portharcourt-001",
    email: "clinician.portharcourt@ihis.ng",
    passwordHash: portHarcourtClinicianHash,
    role: "clinician",
  });

  const beninClinician = upsertUser({
    id: "user-clinician-benin-001",
    email: "clinician.benin@ihis.ng",
    passwordHash: beninClinicianHash,
    role: "clinician",
  });

  const allClinicians = [
    kanoClinician,
    lagosClinician,
    enuguClinician,
    portHarcourtClinician,
    beninClinician,
  ];

  insertResourceAt({
    resourceType: "Patient",
    resourceId: "pat-deborah-001",
    patientId: "pat-deborah-001",
    createdBy: admin.id,
    createdAt: "2026-01-05T09:00:00.000Z",
    body: {
      resourceType: "Patient",
      id: "pat-deborah-001",
      identifier: [
        {
          system: "https://ihis.ng/pilot/national-patient-id",
          value: "NGA-DEB-0001",
        },
      ],
      name: [
        {
          family: "Okonkwo",
          given: ["Deborah"],
          text: "Deborah Okonkwo",
        },
      ],
      telecom: [
        {
          system: "phone",
          value: "+2348030001001",
        },
      ],
      gender: "female",
      birthDate: "1990-03-12",
    },
  });

  insertResourceAt({
    resourceType: "Patient",
    resourceId: "pat-amina-001",
    patientId: "pat-amina-001",
    createdBy: admin.id,
    createdAt: "2026-01-09T08:40:00.000Z",
    body: {
      resourceType: "Patient",
      id: "pat-amina-001",
      identifier: [
        {
          system: "https://ihis.ng/pilot/national-patient-id",
          value: "NGA-AMI-0002",
        },
      ],
      name: [
        {
          family: "Yusuf",
          given: ["Amina"],
          text: "Amina Yusuf",
        },
      ],
      telecom: [
        {
          system: "phone",
          value: "+2348030002002",
        },
      ],
      gender: "female",
      birthDate: "1987-11-04",
    },
  });

  insertResourceAt({
    resourceType: "Patient",
    resourceId: "pat-emeka-001",
    patientId: "pat-emeka-001",
    createdBy: admin.id,
    createdAt: "2026-01-10T08:55:00.000Z",
    body: {
      resourceType: "Patient",
      id: "pat-emeka-001",
      identifier: [
        {
          system: "https://ihis.ng/pilot/national-patient-id",
          value: "NGA-EME-0003",
        },
      ],
      name: [
        {
          family: "Nwosu",
          given: ["Emeka"],
          text: "Emeka Nwosu",
        },
      ],
      telecom: [
        {
          system: "phone",
          value: "+2348030003003",
        },
      ],
      gender: "male",
      birthDate: "1984-06-18",
    },
  });

  for (const clinician of allClinicians) {
    grantConsent({
      patientId: "pat-deborah-001",
      clinicianUserId: clinician.id,
      purpose: "Continuity of care across pilot facilities",
      actorUserId: deborah.id,
    });
  }

  for (const clinician of [portHarcourtClinician, beninClinician]) {
    grantConsent({
      patientId: "pat-amina-001",
      clinicianUserId: clinician.id,
      purpose: "Diabetes continuity between Port Harcourt and Benin",
      actorUserId: amina.id,
    });
  }

  for (const clinician of [beninClinician, lagosClinician]) {
    grantConsent({
      patientId: "pat-emeka-001",
      clinicianUserId: clinician.id,
      purpose: "Orthopedic continuity between Benin and Lagos",
      actorUserId: emeka.id,
    });
  }

  const resources: DemoResourceInput[] = [
    {
      resourceType: "Encounter",
      resourceId: "enc-deborah-kano-001",
      patientId: "pat-deborah-001",
      createdBy: kanoClinician.id,
      createdAt: "2026-01-08T10:15:00.000Z",
      body: {
        resourceType: "Encounter",
        id: "enc-deborah-kano-001",
        status: "finished",
        class: { code: "AMB" },
        subject: { reference: "Patient/pat-deborah-001" },
        reasonCode: [
          {
            text: "Facility: Murtala Muhammad Specialist Hospital (Kano). Visit: Antenatal consultation with elevated blood pressure.",
          },
        ],
      },
    },
    {
      resourceType: "MedicationStatement",
      resourceId: "med-deborah-kano-001",
      patientId: "pat-deborah-001",
      createdBy: kanoClinician.id,
      createdAt: "2026-01-08T10:25:00.000Z",
      body: {
        resourceType: "MedicationStatement",
        id: "med-deborah-kano-001",
        status: "active",
        subject: { reference: "Patient/pat-deborah-001" },
        medicationCodeableConcept: { text: "Ferrous sulfate 200mg tablets" },
        dosage: [
          {
            text: "Facility: Murtala Muhammad Specialist Hospital (Kano). 1 tablet orally twice daily for 30 days.",
          },
        ],
      },
    },
    {
      resourceType: "Immunization",
      resourceId: "imm-deborah-kano-001",
      patientId: "pat-deborah-001",
      createdBy: kanoClinician.id,
      createdAt: "2026-01-08T10:35:00.000Z",
      body: {
        resourceType: "Immunization",
        id: "imm-deborah-kano-001",
        status: "completed",
        vaccineCode: {
          text: "Tetanus Toxoid (TT) dose administered at Murtala Muhammad Specialist Hospital (Kano)",
        },
        patient: { reference: "Patient/pat-deborah-001" },
        occurrenceDateTime: "2026-01-08T10:35:00.000Z",
      },
    },
    {
      resourceType: "Encounter",
      resourceId: "enc-deborah-lagos-001",
      patientId: "pat-deborah-001",
      createdBy: lagosClinician.id,
      createdAt: "2026-01-23T14:05:00.000Z",
      body: {
        resourceType: "Encounter",
        id: "enc-deborah-lagos-001",
        status: "finished",
        class: { code: "EMER" },
        subject: { reference: "Patient/pat-deborah-001" },
        reasonCode: [
          {
            text: "Facility: Lagos University Teaching Hospital (Lagos). Referral review for persistent hypertension in pregnancy.",
          },
        ],
      },
    },
    {
      resourceType: "MedicationStatement",
      resourceId: "med-deborah-lagos-001",
      patientId: "pat-deborah-001",
      createdBy: lagosClinician.id,
      createdAt: "2026-01-23T14:20:00.000Z",
      body: {
        resourceType: "MedicationStatement",
        id: "med-deborah-lagos-001",
        status: "completed",
        subject: { reference: "Patient/pat-deborah-001" },
        medicationCodeableConcept: { text: "Nifedipine 20mg tablets" },
        dosage: [
          {
            text: "Facility: Lagos University Teaching Hospital (Lagos). 1 tablet orally every 12 hours for 14 days.",
          },
        ],
      },
    },
    {
      resourceType: "Immunization",
      resourceId: "imm-deborah-lagos-001",
      patientId: "pat-deborah-001",
      createdBy: lagosClinician.id,
      createdAt: "2026-01-23T14:40:00.000Z",
      body: {
        resourceType: "Immunization",
        id: "imm-deborah-lagos-001",
        status: "completed",
        vaccineCode: {
          text: "Influenza vaccine administered at Lagos University Teaching Hospital (Lagos)",
        },
        patient: { reference: "Patient/pat-deborah-001" },
        occurrenceDateTime: "2026-01-23T14:40:00.000Z",
      },
    },
    {
      resourceType: "Encounter",
      resourceId: "enc-deborah-enugu-001",
      patientId: "pat-deborah-001",
      createdBy: enuguClinician.id,
      createdAt: "2026-02-06T11:40:00.000Z",
      body: {
        resourceType: "Encounter",
        id: "enc-deborah-enugu-001",
        status: "finished",
        class: { code: "AMB" },
        subject: { reference: "Patient/pat-deborah-001" },
        reasonCode: [
          {
            text: "Facility: University of Nigeria Teaching Hospital (Enugu). Follow-up after referral; blood pressure stabilizing.",
          },
        ],
      },
    },
    {
      resourceType: "MedicationStatement",
      resourceId: "med-deborah-enugu-001",
      patientId: "pat-deborah-001",
      createdBy: enuguClinician.id,
      createdAt: "2026-02-06T11:55:00.000Z",
      body: {
        resourceType: "MedicationStatement",
        id: "med-deborah-enugu-001",
        status: "active",
        subject: { reference: "Patient/pat-deborah-001" },
        medicationCodeableConcept: { text: "Calcium supplement 500mg tablets" },
        dosage: [
          {
            text: "Facility: University of Nigeria Teaching Hospital (Enugu). 1 tablet daily for 30 days with diet counseling.",
          },
        ],
      },
    },
    {
      resourceType: "Immunization",
      resourceId: "imm-deborah-enugu-001",
      patientId: "pat-deborah-001",
      createdBy: enuguClinician.id,
      createdAt: "2026-02-06T12:02:00.000Z",
      body: {
        resourceType: "Immunization",
        id: "imm-deborah-enugu-001",
        status: "completed",
        vaccineCode: {
          text: "Hepatitis B booster administered at University of Nigeria Teaching Hospital (Enugu)",
        },
        patient: { reference: "Patient/pat-deborah-001" },
        occurrenceDateTime: "2026-02-06T12:02:00.000Z",
      },
    },
    {
      resourceType: "Encounter",
      resourceId: "enc-deborah-portharcourt-001",
      patientId: "pat-deborah-001",
      createdBy: portHarcourtClinician.id,
      createdAt: "2026-02-18T09:30:00.000Z",
      body: {
        resourceType: "Encounter",
        id: "enc-deborah-portharcourt-001",
        status: "finished",
        class: { code: "AMB" },
        subject: { reference: "Patient/pat-deborah-001" },
        reasonCode: [
          {
            text: "Facility: University of Port Harcourt Teaching Hospital (Port Harcourt). Antenatal follow-up during interstate travel.",
          },
        ],
      },
    },
    {
      resourceType: "MedicationStatement",
      resourceId: "med-deborah-portharcourt-001",
      patientId: "pat-deborah-001",
      createdBy: portHarcourtClinician.id,
      createdAt: "2026-02-18T09:45:00.000Z",
      body: {
        resourceType: "MedicationStatement",
        id: "med-deborah-portharcourt-001",
        status: "active",
        subject: { reference: "Patient/pat-deborah-001" },
        medicationCodeableConcept: { text: "Methyldopa 250mg tablets" },
        dosage: [
          {
            text: "Facility: University of Port Harcourt Teaching Hospital (Port Harcourt). 1 tablet orally three times daily.",
          },
        ],
      },
    },
    {
      resourceType: "Immunization",
      resourceId: "imm-deborah-portharcourt-001",
      patientId: "pat-deborah-001",
      createdBy: portHarcourtClinician.id,
      createdAt: "2026-02-18T09:55:00.000Z",
      body: {
        resourceType: "Immunization",
        id: "imm-deborah-portharcourt-001",
        status: "completed",
        vaccineCode: {
          text: "Tdap vaccine administered at University of Port Harcourt Teaching Hospital (Port Harcourt)",
        },
        patient: { reference: "Patient/pat-deborah-001" },
        occurrenceDateTime: "2026-02-18T09:55:00.000Z",
      },
    },
    {
      resourceType: "Encounter",
      resourceId: "enc-deborah-benin-001",
      patientId: "pat-deborah-001",
      createdBy: beninClinician.id,
      createdAt: "2026-03-04T15:10:00.000Z",
      body: {
        resourceType: "Encounter",
        id: "enc-deborah-benin-001",
        status: "finished",
        class: { code: "AMB" },
        subject: { reference: "Patient/pat-deborah-001" },
        reasonCode: [
          {
            text: "Facility: University of Benin Teaching Hospital (Benin). Postnatal review after interstate delivery referral.",
          },
        ],
      },
    },
    {
      resourceType: "MedicationStatement",
      resourceId: "med-deborah-benin-001",
      patientId: "pat-deborah-001",
      createdBy: beninClinician.id,
      createdAt: "2026-03-04T15:22:00.000Z",
      body: {
        resourceType: "MedicationStatement",
        id: "med-deborah-benin-001",
        status: "active",
        subject: { reference: "Patient/pat-deborah-001" },
        medicationCodeableConcept: { text: "Postnatal multivitamin tablets" },
        dosage: [
          {
            text: "Facility: University of Benin Teaching Hospital (Benin). 1 tablet daily for 6 weeks postpartum.",
          },
        ],
      },
    },
    {
      resourceType: "Immunization",
      resourceId: "imm-deborah-benin-001",
      patientId: "pat-deborah-001",
      createdBy: beninClinician.id,
      createdAt: "2026-03-04T15:35:00.000Z",
      body: {
        resourceType: "Immunization",
        id: "imm-deborah-benin-001",
        status: "completed",
        vaccineCode: {
          text: "COVID-19 booster administered at University of Benin Teaching Hospital (Benin)",
        },
        patient: { reference: "Patient/pat-deborah-001" },
        occurrenceDateTime: "2026-03-04T15:35:00.000Z",
      },
    },
    {
      resourceType: "Encounter",
      resourceId: "enc-amina-portharcourt-001",
      patientId: "pat-amina-001",
      createdBy: portHarcourtClinician.id,
      createdAt: "2026-02-02T10:05:00.000Z",
      body: {
        resourceType: "Encounter",
        id: "enc-amina-portharcourt-001",
        status: "finished",
        class: { code: "AMB" },
        subject: { reference: "Patient/pat-amina-001" },
        reasonCode: [
          {
            text: "Facility: Rivers State University Teaching Hospital (Port Harcourt). Diabetes follow-up with elevated fasting glucose.",
          },
        ],
      },
    },
    {
      resourceType: "MedicationStatement",
      resourceId: "med-amina-portharcourt-001",
      patientId: "pat-amina-001",
      createdBy: portHarcourtClinician.id,
      createdAt: "2026-02-02T10:18:00.000Z",
      body: {
        resourceType: "MedicationStatement",
        id: "med-amina-portharcourt-001",
        status: "active",
        subject: { reference: "Patient/pat-amina-001" },
        medicationCodeableConcept: { text: "Metformin 500mg tablets" },
        dosage: [
          {
            text: "Facility: Rivers State University Teaching Hospital (Port Harcourt). 1 tablet orally twice daily.",
          },
        ],
      },
    },
    {
      resourceType: "Immunization",
      resourceId: "imm-amina-portharcourt-001",
      patientId: "pat-amina-001",
      createdBy: portHarcourtClinician.id,
      createdAt: "2026-02-02T10:30:00.000Z",
      body: {
        resourceType: "Immunization",
        id: "imm-amina-portharcourt-001",
        status: "completed",
        vaccineCode: {
          text: "Influenza vaccine administered at Rivers State University Teaching Hospital (Port Harcourt)",
        },
        patient: { reference: "Patient/pat-amina-001" },
        occurrenceDateTime: "2026-02-02T10:30:00.000Z",
      },
    },
    {
      resourceType: "Encounter",
      resourceId: "enc-amina-benin-001",
      patientId: "pat-amina-001",
      createdBy: beninClinician.id,
      createdAt: "2026-02-20T09:45:00.000Z",
      body: {
        resourceType: "Encounter",
        id: "enc-amina-benin-001",
        status: "finished",
        class: { code: "AMB" },
        subject: { reference: "Patient/pat-amina-001" },
        reasonCode: [
          {
            text: "Facility: University of Benin Teaching Hospital (Benin). Referral for diabetes foot-risk assessment.",
          },
        ],
      },
    },
    {
      resourceType: "MedicationStatement",
      resourceId: "med-amina-benin-001",
      patientId: "pat-amina-001",
      createdBy: beninClinician.id,
      createdAt: "2026-02-20T10:00:00.000Z",
      body: {
        resourceType: "MedicationStatement",
        id: "med-amina-benin-001",
        status: "active",
        subject: { reference: "Patient/pat-amina-001" },
        medicationCodeableConcept: { text: "Insulin glargine 10 units nightly" },
        dosage: [
          {
            text: "Facility: University of Benin Teaching Hospital (Benin). Continue insulin and home glucose monitoring.",
          },
        ],
      },
    },
    {
      resourceType: "Immunization",
      resourceId: "imm-amina-benin-001",
      patientId: "pat-amina-001",
      createdBy: beninClinician.id,
      createdAt: "2026-02-20T10:12:00.000Z",
      body: {
        resourceType: "Immunization",
        id: "imm-amina-benin-001",
        status: "completed",
        vaccineCode: {
          text: "Hepatitis B booster administered at University of Benin Teaching Hospital (Benin)",
        },
        patient: { reference: "Patient/pat-amina-001" },
        occurrenceDateTime: "2026-02-20T10:12:00.000Z",
      },
    },
    {
      resourceType: "Encounter",
      resourceId: "enc-emeka-benin-001",
      patientId: "pat-emeka-001",
      createdBy: beninClinician.id,
      createdAt: "2026-01-29T12:00:00.000Z",
      body: {
        resourceType: "Encounter",
        id: "enc-emeka-benin-001",
        status: "finished",
        class: { code: "EMER" },
        subject: { reference: "Patient/pat-emeka-001" },
        reasonCode: [
          {
            text: "Facility: University of Benin Teaching Hospital (Benin). Emergency review after road traffic injury with knee pain.",
          },
        ],
      },
    },
    {
      resourceType: "MedicationStatement",
      resourceId: "med-emeka-benin-001",
      patientId: "pat-emeka-001",
      createdBy: beninClinician.id,
      createdAt: "2026-01-29T12:15:00.000Z",
      body: {
        resourceType: "MedicationStatement",
        id: "med-emeka-benin-001",
        status: "completed",
        subject: { reference: "Patient/pat-emeka-001" },
        medicationCodeableConcept: { text: "Ibuprofen 400mg tablets" },
        dosage: [
          {
            text: "Facility: University of Benin Teaching Hospital (Benin). 1 tablet every 8 hours for 5 days with food.",
          },
        ],
      },
    },
    {
      resourceType: "Immunization",
      resourceId: "imm-emeka-benin-001",
      patientId: "pat-emeka-001",
      createdBy: beninClinician.id,
      createdAt: "2026-01-29T12:22:00.000Z",
      body: {
        resourceType: "Immunization",
        id: "imm-emeka-benin-001",
        status: "completed",
        vaccineCode: {
          text: "Tetanus booster administered at University of Benin Teaching Hospital (Benin)",
        },
        patient: { reference: "Patient/pat-emeka-001" },
        occurrenceDateTime: "2026-01-29T12:22:00.000Z",
      },
    },
    {
      resourceType: "Encounter",
      resourceId: "enc-emeka-lagos-001",
      patientId: "pat-emeka-001",
      createdBy: lagosClinician.id,
      createdAt: "2026-02-14T16:10:00.000Z",
      body: {
        resourceType: "Encounter",
        id: "enc-emeka-lagos-001",
        status: "finished",
        class: { code: "AMB" },
        subject: { reference: "Patient/pat-emeka-001" },
        reasonCode: [
          {
            text: "Facility: Lagos University Teaching Hospital (Lagos). Orthopedic follow-up and physiotherapy planning.",
          },
        ],
      },
    },
    {
      resourceType: "MedicationStatement",
      resourceId: "med-emeka-lagos-001",
      patientId: "pat-emeka-001",
      createdBy: lagosClinician.id,
      createdAt: "2026-02-14T16:25:00.000Z",
      body: {
        resourceType: "MedicationStatement",
        id: "med-emeka-lagos-001",
        status: "active",
        subject: { reference: "Patient/pat-emeka-001" },
        medicationCodeableConcept: { text: "Diclofenac gel 1%" },
        dosage: [
          {
            text: "Facility: Lagos University Teaching Hospital (Lagos). Apply thin layer to affected knee twice daily for 10 days.",
          },
        ],
      },
    },
    {
      resourceType: "Immunization",
      resourceId: "imm-emeka-lagos-001",
      patientId: "pat-emeka-001",
      createdBy: lagosClinician.id,
      createdAt: "2026-02-14T16:33:00.000Z",
      body: {
        resourceType: "Immunization",
        id: "imm-emeka-lagos-001",
        status: "completed",
        vaccineCode: {
          text: "COVID-19 booster administered at Lagos University Teaching Hospital (Lagos)",
        },
        patient: { reference: "Patient/pat-emeka-001" },
        occurrenceDateTime: "2026-02-14T16:33:00.000Z",
      },
    },
  ];

  for (const resource of resources) {
    insertResourceAt(resource);
  }

  process.stdout.write("Multi-patient demo seed complete.\n");
  process.stdout.write("Hospitals covered: Kano, Lagos, Enugu, Port Harcourt, Benin.\n");
  process.stdout.write("Patients:\n");
  process.stdout.write("  - Deborah Okonkwo: pat-deborah-001 (patient.deborah@ihis.ng / Deborah123!)\n");
  process.stdout.write("  - Amina Yusuf: pat-amina-001 (patient.amina@ihis.ng / Amina123!)\n");
  process.stdout.write("  - Emeka Nwosu: pat-emeka-001 (patient.emeka@ihis.ng / Emeka123!)\n");
  process.stdout.write("Clinician demo logins:\n");
  process.stdout.write("  - Kano: clinician.kano@ihis.ng / KanoClinician123!\n");
  process.stdout.write("  - Lagos: clinician.lagos@ihis.ng / LagosClinician123!\n");
  process.stdout.write("  - Enugu: clinician.enugu@ihis.ng / EnuguClinician123!\n");
  process.stdout.write("  - Port Harcourt: clinician.portharcourt@ihis.ng / PortHarcourtClinician123!\n");
  process.stdout.write("  - Benin: clinician.benin@ihis.ng / BeninClinician123!\n");
}

void seedDemoDeborah();
