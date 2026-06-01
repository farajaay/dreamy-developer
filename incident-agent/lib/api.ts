/**
 * Typed client for the Python (FastAPI) backend.
 * Base URL is configurable via NEXT_PUBLIC_API_URL (default localhost:8000).
 */

// Calls go to the same-origin Next.js proxy (app/api/backend), which injects
// the backend API token server-side and forwards to FastAPI. The browser never
// sees the token or the backend URL.
//
// basePath must be prepended manually: Next rewrites <Link>/asset URLs under
// basePath automatically, but NOT raw fetch()/XHR calls. NEXT_PUBLIC_BASE_PATH
// is inlined at build time.
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const API_BASE = `${BASE_PATH}/api/backend`;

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
  file_path?: string | null;
}

export interface Calculation {
  id?: string;
  calculator_id: string;
  title: string;
  inputs: Record<string, number>;
  result: Record<string, unknown>;
  created_at?: string;
}

export interface TimelineEvent {
  id?: string;
  time: string;
  title: string;
  type: string; // Action | Condition | Event | Barrier failure | Cause | Observation
  actor: string;
  source: string;
  confidence: string; // Confirmed | Probable | Assumed
}

export interface Finding {
  id?: string;
  description: string;
  level: string; // Immediate | Underlying | Root
  category: string;
}

export interface FiveWhy {
  id?: string;
  problem: string;
  whys: string[];
  finding_id?: string | null;
}

export interface Barrier {
  id?: string;
  hazard: string;
  barrier: string;
  type: string; // Prevention | Mitigation
  status: string; // Intact | Degraded | Failed | Missing
  notes: string;
  finding_id?: string | null;
}

export interface Scenario {
  id?: string;
  name: string;
  description: string;
  plausibility: string; // Most probable | Plausible | Unlikely | Rejected
  supports: string;
  contradicts: string;
}

export interface CompetencyItem {
  id?: string;
  role: string;
  competency: string;
  status: string; // Competent | Gap | Expired | Not assessed
  evidence: string;
  notes: string;
}

export interface CorrectiveAction {
  id?: string;
  action: string;
  type: string; // Corrective | Preventive
  control: string; // Eliminate | Substitute | Engineering | Administrative | PPE
  owner: string;
  due_date: string;
  verification: string;
  status: string; // Open | In progress | Done | Verified
  finding_id?: string | null;
}

export interface Case {
  id: string;
  title: string;
  intake: CaseIntake;
  evidence_available: string[];
  timeline: TimelineEvent[];
  evidence: EvidenceItem[];
  calculations: Calculation[];
  findings: Finding[];
  five_whys: FiveWhy[];
  barriers: Barrier[];
  scenarios: Scenario[];
  competency: CompetencyItem[];
  corrective_actions: CorrectiveAction[];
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
  storage_public?: boolean;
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
  updateCase: (
    id: string,
    patch: Partial<Pick<Case, "title" | "intake" | "evidence_available" | "timeline" | "evidence" | "calculations" | "findings" | "five_whys" | "barriers" | "scenarios" | "competency" | "corrective_actions">>,
  ) => req<Case>(`/cases/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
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
  signedUrl: (path: string) =>
    req<{ url: string }>(`/storage/sign?path=${encodeURIComponent(path)}`).then((r) => r.url),
};

/**
 * Upload one evidence file with progress reporting (XHR — fetch can't report
 * upload progress). Returns the updated case. Callers should upload files
 * SEQUENTIALLY: each request reads-appends-saves the case server-side, so
 * concurrent uploads would clobber each other.
 */
export function uploadEvidenceWithProgress(
  id: string,
  fields: { label: string; classification: string; description?: string; file: File },
  onProgress?: (fraction: number) => void,
): Promise<Case> {
  return new Promise((resolve, reject) => {
    const fd = new FormData();
    fd.append("label", fields.label);
    fd.append("classification", fields.classification);
    fd.append("description", fields.description || "");
    fd.append("file", fields.file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE}/cases/${id}/evidence/upload`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as Case);
        } catch {
          reject(new Error("Bad response from server."));
        }
      } else {
        let detail = `${xhr.status} ${xhr.statusText}`;
        try {
          detail = JSON.parse(xhr.responseText).detail || detail;
        } catch {
          /* keep default */
        }
        reject(new Error(detail));
      }
    };
    xhr.onerror = () => reject(new Error("Network error reaching the backend."));
    xhr.send(fd);
  });
}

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
