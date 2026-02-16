import type { ConsentRow, LoginResponse, PatientSummary, SessionUser, TimelineEntry } from "./types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000";

async function request<T>(
  path: string,
  options?: {
    method?: "GET" | "POST";
    token?: string;
    body?: Record<string, unknown>;
  },
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options?.method ?? "GET",
    headers: {
      "content-type": "application/json",
      ...(options?.token ? { authorization: `Bearer ${options.token}` } : {}),
    },
    body: options?.body ? JSON.stringify(options.body) : undefined,
  });

  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;

  if (!response.ok) {
    const message =
      typeof payload.error === "string"
        ? payload.error
        : typeof payload.message === "string"
          ? payload.message
          : `Request failed with ${response.status}`;

    throw new Error(message);
  }

  return payload as T;
}

export const api = {
  baseUrl: API_BASE_URL,

  login(email: string, password: string): Promise<LoginResponse> {
    return request<LoginResponse>("/auth/login", {
      method: "POST",
      body: { email, password },
    });
  },

  me(token: string): Promise<{ user: SessionUser }> {
    return request<{ user: SessionUser }>("/auth/me", { token });
  },

  listPatients(token: string, q?: string): Promise<{ patients: PatientSummary[] }> {
    const query = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
    return request<{ patients: PatientSummary[] }>(`/patients${query}`, { token });
  },

  getTimeline(token: string, patientId: string): Promise<{ patientId: string; entries: TimelineEntry[] }> {
    return request<{ patientId: string; entries: TimelineEntry[] }>(
      `/patients/${encodeURIComponent(patientId)}/timeline`,
      { token },
    );
  },

  listConsents(token: string, patientId: string): Promise<{ patientId: string; consents: ConsentRow[] }> {
    return request<{ patientId: string; consents: ConsentRow[] }>(
      `/consents/${encodeURIComponent(patientId)}`,
      { token },
    );
  },

  grantConsent(token: string, input: { patientId: string; clinicianUserId: string; purpose: string }) {
    return request<{ consent: ConsentRow }>("/consents/grant", {
      method: "POST",
      token,
      body: input,
    });
  },

  revokeConsent(token: string, input: { patientId: string; clinicianUserId: string }) {
    return request<{ consent: ConsentRow }>("/consents/revoke", {
      method: "POST",
      token,
      body: input,
    });
  },
};
