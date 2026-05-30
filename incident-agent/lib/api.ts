/**
 * Typed client for the Python (FastAPI) backend.
 * Base URL is configurable via NEXT_PUBLIC_API_URL (default localhost:8000).
 */

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export interface CaseIntake {
  title: string;
  datetime: string;
  location: string;
  activity: string;
  people_involved: string;
  severity: string;
  potential_severity: string;
  energy_sources: string;
  equipment: string;
  environment: string;
  immediate_actions: string;
  operational_status: string;
  narrative: string;
}

export interface EvidenceItem {
  id?: string;
  label: string;
  classification: string;
  description: string;
  file_url?: string | null;
}

export interface Calculation {
  id?: string;
  calculator_id: string;
  title: string;
  inputs: Record<string, number>;
  result: Record<string, unknown>;
  created_at?: string;
}

export interface Case {
  id: string;
  title: string;
  intake: CaseIntake;
  evidence: EvidenceItem[];
  calculations: Calculation[];
  analysis: string | null;
  created_at: string;
  updated_at: string;
}

export interface CaseSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  evidence_count: number;
  calculation_count: number;
  has_analysis: boolean;
}

export interface Health {
  status: string;
  persistence: string;
  storage_configured: boolean;
  agent_configured: boolean;
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    cache: "no-store",
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { detail?: string }).detail || `${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => req<Health>("/health"),
  listCases: () => req<CaseSummary[]>("/cases"),
  createCase: (title: string) => req<Case>("/cases", { method: "POST", body: JSON.stringify({ title }) }),
  getCase: (id: string) => req<Case>(`/cases/${id}`),
  updateCase: (id: string, patch: Partial<Pick<Case, "title" | "intake" | "evidence" | "calculations">>) =>
    req<Case>(`/cases/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteCase: (id: string) => req<{ deleted: boolean }>(`/cases/${id}`, { method: "DELETE" }),
  addCalculation: (id: string, calculator_id: string, inputs: Record<string, number>) =>
    req<Case>(`/cases/${id}/calculations`, { method: "POST", body: JSON.stringify({ calculator_id, inputs }) }),
  uploadEvidence: async (
    id: string,
    fields: { label: string; classification: string; description?: string; file?: File | null },
  ): Promise<Case> => {
    const fd = new FormData();
    fd.append("label", fields.label);
    fd.append("classification", fields.classification);
    fd.append("description", fields.description || "");
    if (fields.file) fd.append("file", fields.file);
    // Note: no Content-Type header — the browser sets the multipart boundary.
    const res = await fetch(`${API_BASE}/cases/${id}/evidence/upload`, {
      method: "POST",
      body: fd,
      cache: "no-store",
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error((body as { detail?: string }).detail || `${res.status} ${res.statusText}`);
    }
    return res.json() as Promise<Case>;
  },
  analyze: (id: string, question?: string) =>
    req<Case>(`/cases/${id}/analyze`, { method: "POST", body: JSON.stringify({ question: question || null }) }),
};

export function emptyIntake(): CaseIntake {
  return {
    title: "",
    datetime: "",
    location: "",
    activity: "",
    people_involved: "",
    severity: "",
    potential_severity: "",
    energy_sources: "",
    equipment: "",
    environment: "",
    immediate_actions: "",
    operational_status: "",
    narrative: "",
  };
}
