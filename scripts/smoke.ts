type LoginResult = {
  accessToken: string;
  user: {
    id: string;
    email: string;
    role: string;
    patientId: string | null;
  };
};

const baseUrl = process.env.BASE_URL ?? "http://localhost:4000";

async function request<T>(input: string, init?: RequestInit): Promise<{ status: number; body: T }> {
  const headers = {
    "content-type": "application/json",
    ...((init?.headers ?? {}) as Record<string, string>),
  };

  const response = await fetch(`${baseUrl}${input}`, {
    ...init,
    headers,
  });

  let body: T;

  try {
    body = (await response.json()) as T;
  } catch {
    body = {} as T;
  }

  return { status: response.status, body };
}

async function login(email: string, password: string): Promise<LoginResult> {
  const result = await request<LoginResult | { error: string }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  if (result.status !== 200) {
    throw new Error(`Login failed for ${email}: ${JSON.stringify(result.body)}`);
  }

  return result.body as LoginResult;
}

function assertStatus(actual: number, expected: number, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label} expected status ${expected}, got ${actual}`);
  }
}

async function run() {
  process.stdout.write(`Running smoke flow against ${baseUrl}\n`);

  const clinician = await login("clinician@ihis.ng", "Clinician123!");
  const patient = await login("patient.ada@ihis.ng", "Patient123!");

  const firstRead = await request<{ error?: string }>("/fhir/Patient/pat-0001", {
    method: "GET",
    headers: { authorization: `Bearer ${clinician.accessToken}` },
  });
  assertStatus(firstRead.status, 403, "clinician read before consent");

  const grant = await request<{ consent: unknown }>("/consents/grant", {
    method: "POST",
    headers: { authorization: `Bearer ${patient.accessToken}` },
    body: JSON.stringify({
      patientId: "pat-0001",
      clinicianUserId: clinician.user.id,
      purpose: "treatment",
    }),
  });
  assertStatus(grant.status, 200, "consent grant");

  const secondRead = await request<{ resource: { id: string } }>("/fhir/Patient/pat-0001", {
    method: "GET",
    headers: { authorization: `Bearer ${clinician.accessToken}` },
  });
  assertStatus(secondRead.status, 200, "clinician read after consent");

  const encounter = await request<{ resource: { id: string } }>("/fhir/Encounter", {
    method: "POST",
    headers: { authorization: `Bearer ${clinician.accessToken}` },
    body: JSON.stringify({
      resourceType: "Encounter",
      status: "finished",
      class: { code: "AMB" },
      subject: { reference: "Patient/pat-0001" },
      reasonCode: [{ text: "Routine follow-up" }],
    }),
  });
  assertStatus(encounter.status, 201, "encounter create");

  const timeline = await request<{ entries: unknown[] }>("/patients/pat-0001/timeline", {
    method: "GET",
    headers: { authorization: `Bearer ${clinician.accessToken}` },
  });
  assertStatus(timeline.status, 200, "timeline read");

  const report = await request<{ totalEvents: number; uniquePatients: number }>(
    "/reports/immunization-summary",
    {
      method: "GET",
      headers: { authorization: `Bearer ${clinician.accessToken}` },
    },
  );
  assertStatus(report.status, 200, "immunization report");

  const revoke = await request<{ consent: unknown }>("/consents/revoke", {
    method: "POST",
    headers: { authorization: `Bearer ${patient.accessToken}` },
    body: JSON.stringify({
      patientId: "pat-0001",
      clinicianUserId: clinician.user.id,
    }),
  });
  assertStatus(revoke.status, 200, "consent revoke");

  const thirdRead = await request<{ error?: string }>("/fhir/Patient/pat-0001", {
    method: "GET",
    headers: { authorization: `Bearer ${clinician.accessToken}` },
  });
  assertStatus(thirdRead.status, 403, "clinician read after revoke");

  process.stdout.write("Smoke flow completed successfully.\n");
}

run().catch((error) => {
  process.stderr.write(`Smoke flow failed: ${String(error)}\n`);
  process.exit(1);
});
