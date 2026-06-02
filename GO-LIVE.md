# GO-LIVE — Incident Investigation app

Step-by-step to make the investigation app live under the main site at
`/investigation`, sharing the main site's Supabase database.

> **Secrets:** generate fresh values and paste them into your hosting
> dashboards — never commit them. Generate with:
> `openssl rand -hex 32` (token) and `openssl rand -base64 32` (session secret).

Two deployments, one database:
- **Backend** — FastAPI (`incident-agent/backend`) on Render/Fly/Railway.
- **Frontend** — Next.js (`incident-agent`) on Vercel, served under
  `/investigation` via a multi-zone rewrite from the main site.

---

## 1. Backend → Render

1. Render → **New → Blueprint** → select this repo (reads `render.yaml` at the
   **repository root** — Render only detects blueprints at the root).
2. Set environment variables:
   - `BACKEND_API_TOKEN` = `<your generated token>`  *(keep it; reused in step 2)*
   - `ANTHROPIC_API_KEY` = `<your Anthropic key>`
   - `DATABASE_URL` = **the same Supabase connection string the main site uses**
     (Settings → Database → Transaction pooler, port 6543). Tables are created
     as `iia_*` so they never collide with the main site's `tiers`/`transactions`.
   - *(optional)* `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
     `SUPABASE_EVIDENCE_PUBLIC=false` for evidence file uploads (bucket: `evidence`).
3. Deploy. Confirm `https://<backend>/health` returns `{"status":"ok",...}`.
   Copy the backend URL, e.g. `https://incident-agent-backend.onrender.com`.

## 2. Frontend → Vercel

1. New Vercel project from this repo, **Root Directory = `incident-agent`**.
2. Set environment variables:
   - `NEXT_PUBLIC_BASE_PATH` = `/investigation`
   - `BACKEND_INTERNAL_URL` = the backend URL from step 1
   - `BACKEND_API_TOKEN` = **same value** as step 1
   - `ADMIN_PASSWORD` = **same as the main site's admin password**
   - `ADMIN_SESSION_SECRET` = `<your generated session secret>` (same on both apps)
   - *(optional)* `ANTHROPIC_API_KEY` for the standalone `/agent` chat
3. Deploy. Copy the frontend URL, e.g. `https://incident-agent.vercel.app`.

## 3. Wire into the main site → Vercel (existing project)

1. Add environment variables to the **main** project:
   - `INVESTIGATION_ZONE_URL` = the frontend URL from step 2
   - `NEXT_PUBLIC_INVESTIGATION_PATH` = `/investigation`
2. Redeploy the main site.
3. Visit `https://<main-domain>/investigation` → the investigation app loads,
   and the "Investigation" nav link now appears on the main site.

---

## Checklist

- [ ] Backend deployed; `/health` ok; `BACKEND_API_TOKEN` set
- [ ] `DATABASE_URL` points at the **same** Supabase DB as the main site
- [ ] Frontend deployed with `NEXT_PUBLIC_BASE_PATH=/investigation`,
      `BACKEND_INTERNAL_URL`, `BACKEND_API_TOKEN`, `ADMIN_*`
- [ ] Main site: `INVESTIGATION_ZONE_URL` + `NEXT_PUBLIC_INVESTIGATION_PATH` set → redeployed
- [ ] `https://<main-domain>/investigation` loads; sign-in works with the main password
- [ ] (Optional) Supabase Storage configured for evidence uploads

## Verify after go-live

- Sign in at `/investigation/login` with the main site's admin password.
- Create a case, add a calculation, run **Analyze**, export the **PDF**.
- In Supabase → Table editor, confirm `iia_cases` sits alongside
  `tiers` / `transactions`.

## Notes

- `BACKEND_API_TOKEN` must be **identical** on the backend and the frontend; the
  frontend's server-side proxy injects it so the browser never sees it.
- `NEXT_PUBLIC_BASE_PATH` and the main site's rewrite must use the **same path**
  (`/investigation`). Change both together if you use a different path.
- Full details and alternatives (Fly.io, Docker Compose, link modes) are in
  `incident-agent/DEPLOYMENT.md`.
- A complete reference of every GitHub Actions secret and app env var (which to
  set where, and which must match across apps) is in `SECRETS.md`.
