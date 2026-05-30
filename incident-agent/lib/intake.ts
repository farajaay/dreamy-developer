/**
 * Incident intake model + artifact generators (initial brief, evidence
 * register and missing-evidence register) rendered as Markdown so they can be
 * downloaded and dropped straight into an investigation file.
 */

export interface IncidentIntake {
  title: string;
  datetime: string;
  location: string;
  activity: string;
  peopleInvolved: string;
  severity: string;
  potentialSeverity: string;
  energySources: string;
  equipment: string;
  environment: string;
  immediateActions: string;
  operationalStatus: string;
  narrative: string;
  /** which evidence categories are AVAILABLE (checkbox keys) */
  evidenceAvailable: string[];
}

export const EVIDENCE_CHECKLIST: { key: string; label: string; collectIfMissing: string }[] = [
  { key: "photos", label: "Photographs / video of scene", collectIfMissing: "Photograph as-found from multiple angles with scale references before anything is moved." },
  { key: "cctv", label: "CCTV / dashcam / bodycam footage", collectIfMissing: "Secure and export footage immediately — many systems overwrite within days." },
  { key: "drawings", label: "Drawings / P&IDs / layouts", collectIfMissing: "Obtain current as-built drawings and the relevant P&ID/GA." },
  { key: "alarms", label: "Alarm logs", collectIfMissing: "Export the alarm log around the event window before it rolls over." },
  { key: "trends", label: "PLC / DCS / historian trends", collectIfMissing: "Pull historian trends and sequence-of-events at high resolution." },
  { key: "maintenance", label: "Maintenance & inspection records", collectIfMissing: "Retrieve maintenance, inspection and defect history for the assets involved." },
  { key: "permits", label: "Permit-to-work / LOTO / isolation", collectIfMissing: "Recover the permit, isolation certificate and LOTO records for the task." },
  { key: "procedures", label: "SOP / JSA / method statement / MOC", collectIfMissing: "Collect the controlling procedure, risk assessment and any MOC." },
  { key: "training", label: "Training & competency records", collectIfMissing: "Verify training, competency and authorisation for everyone involved." },
  { key: "witnesses", label: "Witness statements", collectIfMissing: "Identify and interview witnesses individually, as soon as practicable." },
  { key: "physical", label: "Physical evidence / failed parts", collectIfMissing: "Quarantine failed components with chain-of-custody for later analysis." },
  { key: "weather", label: "Weather / environmental data", collectIfMissing: "Record weather, lighting, temperature and ground conditions at the time." },
];

function field(label: string, value: string): string {
  return `- **${label}:** ${value?.trim() ? value.trim() : "_(not provided — see missing-evidence register)_"}`;
}

export function initialBrief(d: IncidentIntake): string {
  const date = new Date().toISOString().slice(0, 10);
  return `# Initial Incident Brief — ${d.title || "Untitled incident"}

> Decision-support material. Draft prepared ${date}. Must be reviewed by qualified human investigators, engineers and site leadership before any formal use. No blame is assigned.

## 1. Incident identification
${field("Title", d.title)}
${field("Date / time", d.datetime)}
${field("Location", d.location)}
${field("Activity being performed", d.activity)}
${field("People involved", d.peopleInvolved)}

## 2. Severity
${field("Actual severity / injuries", d.severity)}
${field("Potential (maximum reasonable) severity", d.potentialSeverity)}

## 3. Energy, equipment & environment
${field("Energy sources", d.energySources)}
${field("Equipment / tools / vehicles / materials", d.equipment)}
${field("Environmental conditions", d.environment)}

## 4. Response & status
${field("Immediate actions taken", d.immediateActions)}
${field("Current operational status", d.operationalStatus)}

## 5. Narrative (as currently understood)
${d.narrative?.trim() || "_(no narrative provided yet)_"}

---
_Facts above are as reported and unverified. Separate fact from assumption during analysis._
`;
}

export function evidenceRegister(d: IncidentIntake): string {
  const rows = EVIDENCE_CHECKLIST.map((e) => {
    const have = d.evidenceAvailable.includes(e.key);
    return `| ${e.label} | ${have ? "Available" : "**Missing / not confirmed**"} | ${have ? "Log, secure & analyse" : e.collectIfMissing} |`;
  }).join("\n");
  return `# Evidence & Missing-Evidence Register — ${d.title || "Untitled incident"}

| Evidence | Status | Action |
|---|---|---|
${rows}

> "Missing" items reduce confidence in any conclusion. Prioritise the perishable ones (CCTV, alarms, historian, witness memory) first.
`;
}

export function missingEvidence(d: IncidentIntake): string[] {
  return EVIDENCE_CHECKLIST.filter((e) => !d.evidenceAvailable.includes(e.key)).map((e) => e.collectIfMissing);
}

export const EMPTY_INTAKE: IncidentIntake = {
  title: "",
  datetime: "",
  location: "",
  activity: "",
  peopleInvolved: "",
  severity: "",
  potentialSeverity: "",
  energySources: "",
  equipment: "",
  environment: "",
  immediateActions: "",
  operationalStatus: "",
  narrative: "",
  evidenceAvailable: [],
};
