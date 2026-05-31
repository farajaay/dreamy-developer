# Deployment — making the app reachable on the internet

The "Investigation" link on the main site points to `localhost` until the
investigation app is **deployed to a public URL** and that URL is set on the main
site. The link is hidden automatically while it still resolves to localhost, so
it never shows a dead link.

The app has **two services**:

- **Frontend** — the Next.js app in `incident-agent/` (this folder).
- **Backend** — the FastAPI service in `incident-agent/backend/`.

The browser only ever talks to the frontend; the frontend's server-side proxy
(`/api/backend`) forwards to the backend and injects `BACKEND_API_TOKEN`.

## Option A — Vercel (frontend) + container host (backend)  ·  recommended

1. **Deploy the backend** (Render / Railway / Fly.io) using
   `incident-agent/backend/Dockerfile`. Set env: `BACKEND_API_TOKEN`,
   `ANTHROPIC_API_KEY`, and (optional) `DATABASE_URL`, `SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_EVIDENCE_PUBLIC`. Note its public URL,
   e.g. `https://incident-backend.onrender.com`.
2. **Deploy the frontend** on Vercel — create a project with **Root Directory =
   `incident-agent`**. Set env (server-side):
   - `BACKEND_INTERNAL_URL` = the backend URL from step 1
   - `BACKEND_API_TOKEN` = same value as the backend
   - `ADMIN_PASSWORD` + `ADMIN_SESSION_SECRET` = same as the main site (to gate it)
   - `ANTHROPIC_API_KEY` (optional, for the standalone `/agent` chat)
   The existing `.github/workflows/incident-agent-deploy.yml` can drive this once
   `VERCEL_TOKEN`/`VERCEL_ORG_ID`/`VERCEL_PROJECT_ID` are set. Note the frontend
   URL, e.g. `https://incident-agent.vercel.app`.
3. **Link it from the main site:** set `NEXT_PUBLIC_INVESTIGATION_URL` on the
   **main** project (dreamy-developer) to the frontend URL from step 2 and
   redeploy. The "Investigation ↗" link now appears and works.

## Option B — Docker Compose on a VPS

```bash
cd incident-agent
cp .env.example .env        # fill in tokens; set BACKEND_API_TOKEN + ADMIN_* 
docker compose up --build   # frontend :3000, backend :8000
```

Put a reverse proxy (Caddy or Nginx) in front of `:3000` for HTTPS and a public
domain, then set `NEXT_PUBLIC_INVESTIGATION_URL` on the main site to that domain.

## Checklist

- [ ] Backend deployed, reachable, `BACKEND_API_TOKEN` set
- [ ] Frontend deployed with `BACKEND_INTERNAL_URL` + `BACKEND_API_TOKEN` (+ `ADMIN_*`)
- [ ] `NEXT_PUBLIC_INVESTIGATION_URL` set on the **main** site → redeploy
- [ ] (Optional) `DATABASE_URL` + Supabase Storage for persistence and uploads
