# 01 — Architecture

## Layers

| Layer | Tech | Responsibility |
|---|---|---|
| **Frontend** | Next.js 16, React 19, Tailwind v4, Three.js | Pages & workspace, live real-scale 3D viewer, instant client-side physics for interactivity, report/artifact generation. |
| **Backend** | FastAPI (Python 3.11) | Authoritative physics engine, case API, evidence-file upload, the case-grounded AI agent. |
| **Data** | Supabase Postgres + Storage | Cases stored as JSONB; evidence files in a Storage bucket. In-memory fallback when unconfigured. |
| **AI** | Claude via Anthropic SDK | Reads the saved case and produces the standard 11-section analysis; degrades to a case-aware template without a key. |

The frontend keeps a **client-side mirror** of the physics engine (`lib/physics.ts`) so
the calculators and 3D viewer respond instantly, while the **backend** (`backend/app/physics.py`)
is the authoritative engine used for stored case calculations and AI grounding. The two
share identical calculator ids and input fields, so a calculation produced interactively
can be attached to a case and recomputed authoritatively server-side.

## End-to-end workflow

```mermaid
flowchart LR
  A[1 Intake\nFrontend] --> B[2 Case + Evidence\nData]
  B --> C[3 Physics\nBackend]
  C --> D[4 3D Reconstruct\nFrontend]
  D --> E[5 AI Analysis\nClaude]
  E --> F[6 Report\nFrontend]
  C -.attach.-> B
  D -.attach.-> B
  E -.saved on case.-> B
```

1. **Intake** — capture incident facts + evidence checklist; generate the initial brief.
2. **Case + Evidence** — persist a case; build the evidence register; upload files.
3. **Physics** — run traceable calculations; attach them to the case.
4. **3D Reconstruct** — physics-driven scene + Three.js/Blender export; attach to the case.
5. **AI Analysis** — the agent reads the whole case → 11-section structured analysis.
6. **Report** — bundle intake + evidence + calculations + analysis → Markdown / printable PDF.

## Request flow

```mermaid
sequenceDiagram
  participant B as Browser (Next.js)
  participant P as Next proxy (/api/backend)
  participant API as FastAPI
  participant DB as Supabase (Postgres + Storage)
  participant AI as Claude

  B->>P: lib/api.ts fetch / XHR (same-origin, session-gated)
  P->>API: forward + inject Bearer BACKEND_API_TOKEN
  API->>DB: read / append / save case (JSONB)
  API->>DB: upload evidence file (Storage)
  B->>P: POST /api/backend/cases/{id}/analyze
  P->>API: forward (+ token)
  API->>AI: system prompt + assembled case context
  AI-->>API: 11-section analysis
  API-->>P: updated Case
  P-->>B: updated Case (analysis saved)
```

**Backend auth.** The browser never talks to FastAPI directly. It calls the
same-origin Next.js proxy (`app/api/backend/[...path]`), which is behind the
password gate and injects `BACKEND_API_TOKEN` server-side. FastAPI rejects any
request without the token (except `/health` and `/docs`). When the token is
unset, the API is open for local testing.

## Graceful degradation

- **No `DATABASE_URL`** → cases held in memory (per process); the flow still works.
- **No `SUPABASE_URL` / key** → file uploads return a clear "not configured" error; notes & calcs still work.
- **No `ANTHROPIC_API_KEY`** → the agent returns a case-grounded template that also shows the exact context it would reason over.

This means the entire system is demonstrable and testable with **zero external infrastructure**.

## Deployment

- Frontend: Vercel (workflow in `.github/workflows/incident-agent-deploy.yml`).
- Backend: any Python host (uvicorn/gunicorn). Set the env vars from `backend/.env.example`.
- CI: `incident-agent-ci.yml` (frontend build + type-check) and `incident-agent-backend-ci.yml` (backend install + smoke test).
