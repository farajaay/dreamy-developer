# 05 — Backlog / TODO

Tracked future work. Ordered roughly by priority.

## Security
- [ ] **Protect the backend API.** The Next.js UI is password-gated (proxy.ts), but the
      FastAPI backend is currently open. Add a shared-secret/bearer token (or forward the
      session) so `/cases`, `/physics`, `/analyze` and evidence upload require auth.
      Until then, do not expose the backend publicly without a network boundary.

## Investigation features
- [ ] Timeline / Event & Causal Factor (ECFC) builder per case.
- [ ] Structured RCA helpers (5-Why, bowtie/barrier, fault tree) attached to findings.
- [ ] Competency-gap matrix per case.
- [ ] Scenario comparison (candidate scenarios tested against evidence).
- [ ] Auto missing-evidence register inside a case (from the intake checklist).

## Platform
- [ ] Signed URLs for a private evidence bucket (instead of public).
- [ ] Server-side PDF generation for reports (currently browser print-to-PDF).
- [ ] Backend persistence migration tooling / non-JSONB normalized schema option.
- [ ] Auth on the backend shared with the frontend session.

## Done (recent)
- [x] Findings & Corrective Action Plan (CAPA) on a case.
- [x] Password gate on the UI reusing the main site's credentials.
- [x] Link to the investigation app from the main site.
- [x] Render attached calculations (PhysicsCard + 3D) in the case workspace.
