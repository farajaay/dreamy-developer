# Incident Investigation Agent

A web app for **major incident investigation, physics reconstruction and 3D evidence work** — industrial accidents, dropped objects, lifting and structural failures, vehicle/machinery incidents, collisions, fires and explosions.

It supports the full loop: evidence intake → physics analysis → 3D reconstruction → root-cause methodology → an AI investigation agent that works to a fixed, auditable structure.

> **Decision-support only.** Every output must be reviewed by qualified human investigators, engineers and site leadership before formal use. The tool separates fact from assumption, shows every formula, declares uncertainty, flags where specialist validation is required, and assigns no blame.

## Features

| Route | What it does |
|---|---|
| `/` | Overview, standard 11-section response structure, 20 output artifacts. |
| `/intake` | Structured incident intake; auto-generates an initial brief and an evidence / missing-evidence register (Markdown + JSON). All in-browser. |
| `/physics` | Calculation engine: dropped/falling objects, projectiles, vehicle braking, sling/rigging tension, tipping/stability, impact force, rotational energy/torque, and TNT-scaled blast screening. Every calc shows objective, inputs, assumptions, formula, step-by-step working, result, uncertainty and interpretation. Exports a calc sheet. |
| `/reconstruct` | Real-scale, physics-driven 3D scene (Three.js) you can orbit, with exports to a standalone **Three.js HTML scene** and a **Blender Python script** — both keyframed from the calculation. |
| `/methodology` | 16-step workflow, RCA methods, required-expertise matrix, evidence classes, witness-interview guide, and the agent's operating prompt. |
| `/agent` | Chat with the investigation agent (Claude). Degrades gracefully to a local template when no API key is set. |
| `/cases` | **Persisted investigation cases** (backed by the Python API + Supabase): intake, evidence register (drag-and-drop multi-file upload with progress), physics calculations, the AI agent reasoning over the saved case, and one-click **report export** (Markdown / printable HTML → PDF). |

## Architecture

```
incident-agent/
├─ app, components, lib …   Next.js 16 frontend (this directory)
└─ backend/                 FastAPI (Python) — physics, cases, agent
```

- **Frontend:** Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4. Three.js (imperative viewer, no react-three-fiber) for live 3D. The standalone `/agent` chat uses `@anthropic-ai/sdk` via a Next.js route.
- **Backend:** FastAPI (Python) — the authoritative physics engine, case persistence to **Supabase Postgres**, evidence files to **Supabase Storage**, and the **case-grounded AI agent**. See [`backend/README.md`](backend/README.md).
- **Data:** Supabase (Postgres + Storage). No auth yet.

Both degrade gracefully: no `DATABASE_URL` → in-memory store; no `ANTHROPIC_API_KEY` → case-grounded template. So you can test the whole system with zero infrastructure.

## Run locally (full stack)

**1. Backend** (terminal 1):
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000     # http://localhost:8000/docs
```

**2. Frontend** (terminal 2):
```bash
npm install
cp .env.example .env.local    # set NEXT_PUBLIC_API_URL if backend isn't on :8000
npm run dev                   # http://localhost:3000
```

Open http://localhost:3000/cases → create a case → add intake, evidence and calculations → **Run analysis**. The calculators, 3D reconstruction, intake and methodology pages are fully local and work without the backend.

## Deployment (Vercel)

CI (`.github/workflows/incident-agent-ci.yml`) builds and type-checks every change to `incident-agent/`. A deploy workflow (`.github/workflows/incident-agent-deploy.yml`) ships the app to Vercel on merge to `main` (or via manual **Run workflow**).

To enable deploys, link the project once and add three repository secrets:

```bash
cd incident-agent
npx vercel link          # creates .vercel/project.json with the org & project IDs
```

Then in **GitHub → Settings → Secrets and variables → Actions**, add:

| Secret | Where to find it |
|---|---|
| `VERCEL_TOKEN` | Vercel → Account Settings → Tokens |
| `VERCEL_ORG_ID` | `.vercel/project.json` (`orgId`) |
| `VERCEL_PROJECT_ID` | `.vercel/project.json` (`projectId`) |

To enable the live AI agent on the deployment, also add `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`) to the **Vercel project's** Environment Variables. Until `VERCEL_TOKEN` is present, the deploy workflow runs green and prints setup instructions instead of failing.

> If you keep this app inside the parent repo, set the Vercel project's **Root Directory** to `incident-agent`. Once extracted to its own repo, the root is the repo itself.

## Physics notes

All calculations are SI and intentionally transparent (screening-grade). They are upper/lower bounds and order-of-magnitude estimates where stated — air drag is neglected for free fall/projectiles, friction models are simplified, and blast is a TNT-equivalent screening only. Anything load-bearing or formal must be validated by a qualified engineer / specialist. The app says so where it matters.

## Documentation

Full documentation is in [`docs/`](docs/) and rendered in-app at **`/docs`**:

- [Initial instructions / mission](docs/00-initial-instructions.md)
- [Architecture & workflow diagram](docs/01-architecture.md)
- [Components & I/O](docs/02-components.md)
- [User & operator manual](docs/03-manual.md)
- [Changelog](docs/04-changelog.md)

## Disclaimer

This software is not a certified forensic tool. It produces decision-support material to help qualified investigators think clearly, reconstruct accurately and prevent recurrence. It does not make legal, regulatory or disciplinary determinations.
