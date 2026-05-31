/**
 * Structured documentation content — single source of truth for the in-app
 * /docs page and the markdown files under docs/. Covers the workflow,
 * architecture, component/I-O reference, user manual, API reference and the
 * changelog of work developed.
 */

export interface WorkflowStage {
  n: number;
  title: string;
  blurb: string;
  layer: "Frontend" | "Backend" | "Data" | "AI";
  route?: string;
}

export const WORKFLOW: WorkflowStage[] = [
  { n: 1, title: "Intake", blurb: "Capture the incident facts and the evidence checklist; generate the initial brief.", layer: "Frontend", route: "/intake" },
  { n: 2, title: "Case + Evidence", blurb: "Persist a case; build the evidence register and upload files (photos/CCTV/docs).", layer: "Data", route: "/cases" },
  { n: 3, title: "Physics", blurb: "Run traceable calculations (the FastAPI engine is authoritative) and attach them to the case.", layer: "Backend", route: "/physics" },
  { n: 4, title: "3D Reconstruct", blurb: "Render a real-scale, physics-driven scene; export Three.js / Blender; attach to the case.", layer: "Frontend", route: "/reconstruct" },
  { n: 5, title: "AI Analysis", blurb: "The agent reads the whole case and responds in the standard 11-section structure.", layer: "AI", route: "/cases" },
  { n: 6, title: "Report", blurb: "Bundle intake + evidence + calculations + analysis into Markdown / printable PDF.", layer: "Frontend", route: "/cases" },
];

export interface ComponentDoc {
  name: string;
  area: "Frontend" | "Backend" | "Shared";
  role: string;
  inputs: string;
  outputs: string;
}

export const COMPONENTS: ComponentDoc[] = [
  // Backend
  { name: "backend/app/main.py", area: "Backend", role: "FastAPI app: routing, CORS, startup.", inputs: "HTTP requests", outputs: "JSON responses; mounts all routers" },
  { name: "backend/app/physics.py", area: "Backend", role: "Authoritative physics engine (8 calculators).", inputs: "calculator_id + numeric inputs", outputs: "CalcResult (objective, inputs, formula, steps, result, uncertainty, trajectory)" },
  { name: "backend/app/store.py", area: "Backend", role: "Case persistence (Supabase Postgres / in-memory).", inputs: "Case objects, case ids", outputs: "Case rows (JSONB), CaseSummary lists" },
  { name: "backend/app/storage.py", area: "Backend", role: "Evidence file upload to Supabase Storage.", inputs: "case_id, filename, bytes, content-type", outputs: "Public file URL (or None if unconfigured)" },
  { name: "backend/app/agent.py", area: "Backend", role: "Builds case context and calls Claude (or template).", inputs: "Case (+ optional question)", outputs: "Markdown analysis + configured/model flags" },
  { name: "backend/app/models.py", area: "Backend", role: "Pydantic schemas.", inputs: "raw dicts", outputs: "validated Case / Intake / Evidence / Calculation" },
  // Shared logic (frontend lib)
  { name: "lib/api.ts", area: "Frontend", role: "Typed client for the backend (incl. XHR upload-with-progress).", inputs: "method calls", outputs: "typed Case / CaseSummary / Health; multipart uploads" },
  { name: "lib/physics.ts", area: "Frontend", role: "Client-side mirror of the engine driving the live 3D + instant UI.", inputs: "calculator inputs", outputs: "CalcResult incl. trajectory points" },
  { name: "lib/report.ts", area: "Frontend", role: "Investigation report generator.", inputs: "Case", outputs: "Markdown + self-contained printable HTML" },
  { name: "lib/reconstruct.ts", area: "Frontend", role: "Reconstruction artifact generator.", inputs: "Trajectory + scene meta", outputs: "Three.js HTML scene + Blender Python script" },
  { name: "lib/intake.ts", area: "Frontend", role: "Intake model + brief/register generators.", inputs: "IncidentIntake", outputs: "Markdown brief, evidence register, missing-evidence list" },
  // Frontend components
  { name: "components/SceneViewer.tsx", area: "Frontend", role: "Imperative Three.js viewer.", inputs: "Trajectory", outputs: "Animated, orbitable real-scale 3D canvas" },
  { name: "components/PhysicsCard.tsx", area: "Frontend", role: "Renders a CalcResult.", inputs: "CalcResult", outputs: "Formatted calc sheet UI" },
  { name: "components/AttachToCase.tsx", area: "Frontend", role: "Writes the current calculation into a chosen case.", inputs: "calculator_id + inputs, active case", outputs: "POST /cases/{id}/calculations" },
  // Pages
  { name: "app/cases/[id]/page.tsx", area: "Frontend", role: "Case workspace: intake, evidence, calcs, analysis, report.", inputs: "case id (route)", outputs: "all case mutations + report export" },
  { name: "app/api/agent/route.ts", area: "Frontend", role: "Standalone quick-chat agent (Next serverless).", inputs: "chat messages", outputs: "Claude reply (or local template)" },
];

export interface ApiEndpoint {
  method: string;
  path: string;
  purpose: string;
}

export const API_ENDPOINTS: ApiEndpoint[] = [
  { method: "GET", path: "/health", purpose: "Service status + which backends are configured" },
  { method: "GET", path: "/physics/calculators", purpose: "Calculator registry (ids + input fields)" },
  { method: "POST", path: "/physics/compute", purpose: "Run a calculator → traceable result" },
  { method: "GET", path: "/cases", purpose: "List case summaries" },
  { method: "POST", path: "/cases", purpose: "Create a case" },
  { method: "GET", path: "/cases/{id}", purpose: "Fetch a full case" },
  { method: "PATCH", path: "/cases/{id}", purpose: "Update title / intake / evidence / calculations" },
  { method: "DELETE", path: "/cases/{id}", purpose: "Delete a case" },
  { method: "POST", path: "/cases/{id}/calculations", purpose: "Compute and attach a calculation" },
  { method: "POST", path: "/cases/{id}/evidence/upload", purpose: "Upload an evidence file (multipart → Supabase Storage)" },
  { method: "POST", path: "/cases/{id}/analyze", purpose: "Run the AI agent grounded in the case" },
];

export const MANUAL: { title: string; steps: string[] }[] = [
  {
    title: "Start the system",
    steps: [
      "Backend: cd incident-agent/backend, create a venv, pip install -r requirements.txt, then uvicorn app.main:app --port 8000.",
      "Frontend: cd incident-agent, npm install, npm run dev (http://localhost:3000).",
      "Optional: set DATABASE_URL (Supabase Postgres), SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (Storage), ANTHROPIC_API_KEY (live agent). Everything degrades gracefully without them.",
    ],
  },
  {
    title: "Run an investigation",
    steps: [
      "Open /cases and create a case (or create one inline from /physics).",
      "Fill the intake fields in the case workspace and Save intake.",
      "Add evidence: drag-and-drop files (uploaded to Supabase Storage) and/or add non-file notes, each classified.",
      "Attach physics: on /physics or /reconstruct, pick a calculator, set evidence-derived inputs, and Attach to the case.",
      "Run analysis: in the workspace, click Run analysis — the agent reads intake + evidence + calculations and responds in 11 sections.",
      "Export: use Printable/PDF, .html or .md to produce the investigation report.",
    ],
  },
  {
    title: "Quality discipline (built in)",
    steps: [
      "Facts are separated from assumptions; the agent never invents evidence.",
      "Every calculation shows formula, inputs, units, steps, result, uncertainty and interpretation.",
      "Calculations flag where specialist validation (FEA/CFD/metallurgy/blast/forensic) is required.",
      "3D reconstructions are generated from the physics, never hand-animated.",
      "All outputs are decision-support only and must be reviewed by qualified humans.",
    ],
  },
];

export interface ChangeEntry {
  phase: string;
  title: string;
  items: string[];
}

export const CHANGELOG: ChangeEntry[] = [
  {
    phase: "Phase 1",
    title: "Frontend investigation workspace",
    items: [
      "Next.js 16 + React 19 + Tailwind v4 app with a dark forensic theme.",
      "Physics engine (8 calculators) with fully-traceable results.",
      "Live, real-scale Three.js 3D reconstruction with Three.js / Blender export.",
      "Intake with auto-generated brief and evidence / missing-evidence register.",
      "Methodology reference (16-step workflow, RCA methods, expertise, witness guide).",
      "AI agent quick-chat with graceful no-key fallback.",
    ],
  },
  {
    phase: "Phase 2",
    title: "CI / CD workflows",
    items: [
      "GitHub Actions CI: build + TypeScript type-check on push/PR.",
      "Vercel deploy workflow (skips gracefully until secrets are set).",
    ],
  },
  {
    phase: "Phase 3",
    title: "Python backend + Supabase + case-grounded agent",
    items: [
      "FastAPI backend as the authoritative physics engine.",
      "Case persistence to Supabase Postgres (JSONB) with in-memory fallback.",
      "AI agent that reads a saved case (intake + evidence + calcs) → 11-section analysis.",
      "Backend CI: install + end-to-end smoke test.",
    ],
  },
  {
    phase: "Phase 4",
    title: "Evidence files + reporting",
    items: [
      "Evidence file upload to Supabase Storage with image thumbnails.",
      "Drag-and-drop multi-file upload with per-file progress.",
      "Investigation report export (Markdown + printable HTML / PDF).",
    ],
  },
  {
    phase: "Phase 5",
    title: "Case integration + documentation",
    items: [
      "Physics & reconstruction pages write calculations into the active case.",
      "This documentation section: workflow diagram, manual, component/I-O reference, API reference.",
    ],
  },
  {
    phase: "Phase 6",
    title: "Access control, findings & corrective actions",
    items: [
      "Password gate on the UI reusing the main site's credentials; link from the main site.",
      "Attached calculations render (PhysicsCard + live 3D) inside the case workspace.",
      "Findings / causal factors and a Corrective & Preventive Action Plan (CAPA) per case — fed to the agent and the report.",
    ],
  },
  {
    phase: "Phase 7",
    title: "Backend protection & timeline",
    items: [
      "Backend API token auth + server-side proxy (BFF) so the token never reaches the browser; backend access tied to the UI session.",
      "Timeline / Event & Causal Factor builder per case (typed, ordered, with confidence and source) — fed to the agent and the report.",
    ],
  },
  {
    phase: "Phase 8",
    title: "Full investigation depth",
    items: [
      "Structured RCA: 5-Why chains and a barrier/bowtie analysis.",
      "Competency-gap matrix per case.",
      "Candidate scenario comparison (plausibility + supporting/contradicting evidence).",
      "Auto missing-evidence register from a per-case evidence checklist.",
      "All fed to the AI agent's context and the 12-section investigation report.",
    ],
  },
];
