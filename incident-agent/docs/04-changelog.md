# 04 — Work Developed (Changelog)

Phase-by-phase record of everything built. The in-app version is at `/docs#changelog`.

## Phase 1 — Frontend investigation workspace
- Next.js 16 + React 19 + Tailwind v4 app with a dark "forensic console" theme.
- Physics engine (8 calculators): dropped/falling objects, projectiles, vehicle braking,
  sling/rigging tension, tipping/stability, impact force, rotational energy/torque, and
  TNT-scaled blast screening — each fully traceable.
- Live, real-scale Three.js 3D reconstruction (imperative viewer) with Three.js HTML and
  Blender Python script export.
- Intake page with auto-generated initial brief and evidence / missing-evidence register.
- Methodology reference: 16-step workflow, RCA methods, required-expertise matrix,
  evidence classes, witness-interview guide, and the operating prompt.
- AI agent quick-chat (`/agent`) with graceful no-key fallback.

## Phase 2 — CI / CD
- GitHub Actions **CI**: `npm ci` + `npm run build` (build + TypeScript type-check) on push/PR.
- **Vercel deploy** workflow on merge to `main` / manual dispatch; skips gracefully with
  setup instructions until `VERCEL_TOKEN` is configured.

## Phase 3 — Python backend + Supabase + case-grounded agent
- FastAPI backend as the **authoritative physics engine** (ported from TS).
- **Case persistence** to Supabase Postgres (JSONB) with an in-memory fallback.
- **Evidence file upload** endpoint to Supabase Storage.
- **Case-grounded AI agent**: assembles intake + evidence register + calculation results
  and runs Claude in the 11-section structure; degrades to a case-grounded template.
- Backend **CI**: install + end-to-end smoke test (calculators, compute, case, analyze, 404).

## Phase 4 — Evidence files + reporting
- Evidence file upload wired into the workspace UI with image thumbnails / file links.
- **Drag-and-drop multi-file** upload with per-file progress (sequential to avoid
  clobbering the server-side read-append-save).
- **Investigation report export**: bundles intake + evidence + calculations + AI analysis
  into a Markdown report and a self-contained, printable HTML (browser Print → PDF).

## Phase 5 — Case integration + documentation
- `/physics` and `/reconstruct` can **attach calculations to the active case**
  (active case tracked in `localStorage`, with inline case creation).
- This **documentation section**: in-app `/docs` (workflow diagram, architecture,
  component & I/O reference, API reference, manual, changelog, mission) plus the markdown
  in `docs/`.

## Phase 7 — Backend protection + timeline
- **Backend API auth**: `BACKEND_API_TOKEN` bearer/`X-API-Token` middleware (health/docs open);
  a server-side Next.js proxy (`app/api/backend`) injects the token so it never reaches the
  browser, tying backend access to the password-gated UI session. Open when unset.
- **Timeline / Event & Causal Factor builder** per case: typed events
  (Action/Condition/Event/Barrier failure/Cause/Observation), confidence and source,
  reorder + sort-by-time. Fed to the agent context and added as report section 3
  (others renumbered).

## Verification performed
- Frontend production builds clean (all routes type-check) at each phase.
- Backend: real `uvicorn` boot + full create→compute→analyze→list flow; CI smoke test green.
- Storage upload logic verified with mocked `httpx` (URL, auth, public URL).
- Report generators executed against a mock case (Markdown/HTML structure asserted).
- Sequential server-side evidence accumulation confirmed.
