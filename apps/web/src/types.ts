export type UserRole = "admin" | "clinician" | "patient";

export interface SessionUser {
  id: string;
  email: string;
  role: UserRole;
  patientId: string | null;
}

export interface LoginResponse {
  accessToken: string;
  user: SessionUser;
}

export interface PatientSummary {
  patientId: string;
  fullName: string;
  gender: string | null;
  birthDate: string | null;
  phone: string | null;
  lastUpdatedAt: string;
}

export interface TimelineEntry {
  resourceType: string;
  resourceId: string;
  version: number;
  recordedAt: string;
  resource: Record<string, unknown>;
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
