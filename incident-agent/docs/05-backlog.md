# 05 — Backlog / TODO

Tracked future work. Ordered roughly by priority.

## Security
- [x] **Protect the backend API.** Done — `BACKEND_API_TOKEN` bearer auth on the FastAPI
      side (health/docs stay open), and a server-side Next.js proxy (`app/api/backend`)
      injects the token so it never reaches the browser. Backend access is now tied to the
      password-gated UI session. Open mode remains when the token is unset (local testing).

## Investigation features
- [x] Timeline / Event & Causal Factor (ECFC) builder per case. Done — ordered,
      typed (Action/Condition/Event/Barrier failure/Cause/Observation), with confidence
      and source; fed to the agent and the report.
- [x] Structured RCA helpers (5-Why, bowtie/barrier) attached to findings. Done — 5-Why
      chains and a barrier/bowtie analysis (Intact/Degraded/Failed/Missing); fed to the agent
      and the report.
- [x] Competency-gap matrix per case. Done — role × required competency with status
      (Competent/Gap/Expired/Not assessed) and training-record reference; fed to the agent
      and the report (section 10).
- [x] Scenario comparison (candidate scenarios tested against evidence). Done — named
      scenarios with plausibility (Most probable/Plausible/Unlikely/Rejected) and
      supporting/contradicting evidence; fed to the agent and the report (section 11).
- [x] Auto missing-evidence register inside a case (from the intake checklist). Done —
      per-case evidence checklist; missing categories (with collection actions) derived
      automatically and fed to the agent and the report (section 12).

## Platform
- [x] Signed URLs for a private evidence bucket (instead of public). Done — set
      `SUPABASE_EVIDENCE_PUBLIC=false`; uploads store the object path, `/storage/sign`
      mints short-lived signed URLs, and the workspace resolves them on demand.
- [x] Server-side PDF generation for reports. Done — `GET /cases/{id}/report.pdf` builds a
      paginated 12-section PDF with reportlab (pure Python); the workspace 'PDF' button opens
      it via the proxy. Client print-to-PDF (Printable HTML) retained for the live view.
- [x] Backend persistence migration tooling / non-JSONB normalized schema option. Done —
      a dependency-free versioned migration runner (`python -m app.migrate`, auto-applied on
      startup) with `migrations/0001_initial.sql`, plus `normalized_schema.optional.sql` as an
      opt-in relational schema.
- [x] Auth on the backend shared with the frontend session. Done in Phase 7 — the BFF
      proxy (`app/api/backend`) sits behind the UI password gate and injects the backend
      token, so backend access requires a valid session.

## Done (recent)
- [x] Findings & Corrective Action Plan (CAPA) on a case.
- [x] Password gate on the UI reusing the main site's credentials.
- [x] Link to the investigation app from the main site.
- [x] Render attached calculations (PhysicsCard + 3D) in the case workspace.
- [x] Deployment scaffolding: Dockerfiles (frontend standalone + backend), docker-compose,
      and DEPLOYMENT.md. Main-site investigation link is hidden until
      NEXT_PUBLIC_INVESTIGATION_URL is set to a real (non-localhost) URL.
- [x] Backend host configs + deploy: backend Dockerfile, Render blueprint
      (render.yaml), Fly config (fly.toml), and a backend deploy workflow
      (Render hook / Fly). Frontend Vercel deploy workflow already present.
