# 03 — User & Operator Manual

## A. Start the system

**Backend** (terminal 1):
```bash
cd incident-agent/backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000      # http://localhost:8000/docs
```

**Frontend** (terminal 2):
```bash
cd incident-agent
npm install
cp .env.example .env.local        # set NEXT_PUBLIC_API_URL if backend ≠ :8000
npm run dev                       # http://localhost:3000
```

**Optional configuration** (everything degrades gracefully without it):
- `DATABASE_URL` — Supabase Postgres (transaction pooler, port 6543) for persistence.
- `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` + a public `evidence` bucket — for file uploads.
- `ANTHROPIC_API_KEY` (+ optional `ANTHROPIC_MODEL`) — for the live AI agent.

Check `GET http://localhost:8000/health` to see which backends are active.

## B. Run an investigation

1. **Create a case** — open `/cases` and create one (or create inline from `/physics`).
2. **Intake** — in the case workspace, fill the incident fields and **Save intake**.
3. **Evidence** — drag-and-drop files into the evidence panel (stored in Supabase Storage,
   shown as thumbnails/links) and/or add non-file notes; classify each item
   (Direct / Indirect / Witness / Digital / Physical / Procedural / Missing-weak).
4. **Physics** — on `/physics` (or `/reconstruct`), pick a calculator, enter
   evidence-derived inputs, review the traceable result and live 3D, then **Attach** it
   to the active case.
5. **Analyse** — back in the workspace, click **Run analysis**. The agent reads the
   intake, evidence register and calculation results and replies in the standard
   11-section structure. Add an optional question to focus it.
6. **Export** — use **Printable / PDF**, **.html** or **.md** to produce the
   investigation report bundling everything.

## C. Standalone tools (no backend required)

- `/intake` — generate an initial brief + evidence/missing-evidence register, download as Markdown/JSON.
- `/physics` — interactive calculators with live 3D and a downloadable calc sheet.
- `/reconstruct` — physics-driven 3D scenes with Three.js HTML and Blender Python exports.
- `/methodology` — the methodology, team, evidence framework, witness guide and operating prompt.
- `/agent` — quick chat with the agent.

## D. Quality discipline (built in)

- Facts are separated from assumptions; the agent never invents evidence.
- Every calculation shows formula, inputs, units, step-by-step working, result, uncertainty and interpretation.
- Calculations flag where specialist validation (FEA / CFD / metallurgy / blast / forensic) is required.
- 3D reconstructions are generated **from the physics**, never hand-animated.
- All outputs are **decision-support only** and must be reviewed by qualified humans before formal use. No blame is assigned; no legal/disciplinary determination is made.

## E. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `/cases` shows "backend offline" | Backend not running, or `NEXT_PUBLIC_API_URL` wrong. Start uvicorn / fix the URL. |
| File upload returns 503 | Storage not configured — set `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` and create the `evidence` bucket. |
| Cases vanish after restart | No `DATABASE_URL` — using the in-memory store. Set it for persistence. |
| Agent returns a template | No `ANTHROPIC_API_KEY` — set it to enable the live model. |
| CORS error in the browser | Add the frontend origin to `FRONTEND_ORIGINS` on the backend. |
