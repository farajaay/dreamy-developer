# 02 — Components & I/O

The same reference is rendered in-app at `/docs#components`.

## Backend (`backend/app/`)

| Component | Role | Inputs | Outputs |
|---|---|---|---|
| `main.py` | FastAPI app: routing, CORS, startup table init. | HTTP requests | JSON responses; mounts all routers |
| `physics.py` | Authoritative physics engine (8 calculators) + registry. | `calculator_id` + numeric inputs | `CalcResult`: objective, inputs, assumptions, formula, steps, result, uncertainty, interpretation, optional trajectory |
| `store.py` | Case persistence. Supabase Postgres (JSONB) or in-memory. | `Case` objects, case ids | persisted `Case`, `CaseSummary` lists |
| `storage.py` | Evidence file upload to Supabase Storage. | `case_id`, filename, bytes, content-type | public file URL (or `None` if unconfigured) |
| `agent.py` | Assembles case context; calls Claude or returns a template. | `Case` (+ optional question) | Markdown analysis, `configured`/`model` flags |
| `models.py` | Pydantic schemas. | raw dicts | validated `Case`, `Intake`, `EvidenceItem`, `Calculation`, request bodies |
| `methodology.py` | Shared constants. | — | `AGENT_SYSTEM_PROMPT`, `STANDARD_RESPONSE_STRUCTURE` |

## Frontend shared logic (`lib/`)

| Component | Role | Inputs | Outputs |
|---|---|---|---|
| `api.ts` | Typed backend client; XHR upload-with-progress. | method calls | typed `Case`/`CaseSummary`/`Health`; multipart uploads |
| `physics.ts` | Client mirror of the engine; drives live 3D + instant UI. | calculator inputs | `CalcResult` incl. trajectory points |
| `report.ts` | Investigation report generator. | `Case` | Markdown + self-contained printable HTML |
| `reconstruct.ts` | Reconstruction artifact generator. | `Trajectory` + scene meta | Three.js HTML scene + Blender Python script |
| `intake.ts` | Intake model + brief/register generators. | `IncidentIntake` | Markdown brief, evidence register, missing-evidence list |
| `methodology.ts` | Workflow / RCA / expertise / witness data + prompt. | — | reference data + `AGENT_SYSTEM_PROMPT` |
| `docs.ts` | Documentation content (this reference, manual, changelog, API). | — | structured docs data |
| `download.ts` | Client download / open-in-tab helpers. | filename + content | browser download / new tab |

## Frontend components (`components/`)

| Component | Role | Inputs | Outputs |
|---|---|---|---|
| `Nav.tsx` | Top navigation, active-route highlight. | current path | nav UI |
| `SceneViewer.tsx` | Imperative Three.js viewer (no react-three-fiber). | `Trajectory` | animated, orbitable, real-scale 3D canvas |
| `PhysicsCard.tsx` | Renders a `CalcResult`. | `CalcResult` | formatted calc sheet UI |
| `AttachToCase.tsx` | Writes the current calculation into a chosen case. | `calculator_id` + inputs, active case (localStorage) | `POST /cases/{id}/calculations` |
| `WorkflowDiagram.tsx` | The 6-stage workflow pipeline diagram. | `WORKFLOW` data | colour-coded flow diagram |

## Pages (`app/`)

| Route | Role | Inputs | Outputs |
|---|---|---|---|
| `/` | Overview, capabilities, standard structure, artifacts. | — | landing UI |
| `/cases` | List / create / delete cases; backend status chip. | — | case management |
| `/cases/[id]` | Case workspace: intake, evidence (+ uploads), calcs, analysis, report. | case id | all case mutations + report export |
| `/intake` | Standalone intake → brief + registers (in-browser). | form input | Markdown/JSON downloads |
| `/physics` | Interactive calculators + live 3D + attach to case. | calculator inputs | calc sheet, 3D, attach |
| `/reconstruct` | Physics-driven 3D + Three.js/Blender export + attach. | calculator inputs | 3D, code exports, attach |
| `/methodology` | 16-step workflow, RCA, expertise, witness guide, prompt. | — | reference UI |
| `/agent` | Standalone quick-chat agent. | chat messages | Claude reply / template |
| `/docs` | This documentation, in-app. | — | docs UI |
| `/api/agent` | Next serverless quick-chat route. | messages | Claude reply / template |
