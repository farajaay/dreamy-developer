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

1. **Deploy the backend** using `incident-agent/backend/Dockerfile`. Ready-made
   configs are included:
   - **Render** — New → Blueprint → select this repo; Render reads the
     **root** `render.yaml` (Blueprints are only detected at the repo root) which
     sets `rootDir: incident-agent/backend`. Auto-deploys on push. Optional CI
     trigger: add `RENDER_DEPLOY_HOOK_URL` (workflow `incident-agent-backend-deploy.yml`).
   - **Fly.io** — `cd incident-agent/backend && fly launch --no-deploy && fly deploy`
     (uses `fly.toml`); set secrets with `fly secrets set ...`.
   Set env: `BACKEND_API_TOKEN`, `ANTHROPIC_API_KEY`, and (optional)
   `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
   `SUPABASE_EVIDENCE_PUBLIC`. Note its public URL,
   e.g. `https://incident-agent-backend.onrender.com`.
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

## Sharing the main site's database & secrets

Both apps can run as separate deployments while sharing the **same Supabase
database** and the **same secrets** as the main site:

- **Database** — set the backend's `DATABASE_URL` to the **same** value the main
  site uses. The investigation tables are prefixed **`iia_`** (e.g. `iia_cases`),
  so they coexist with the main site's `tiers` / `transactions` with zero
  collision. The prefix is configurable via `IIA_DB_PREFIX`.
- **AI** — reuse the same `ANTHROPIC_API_KEY`.
- **Sign-in** — set the frontend's `ADMIN_PASSWORD` + `ADMIN_SESSION_SECRET` to
  the **same** values as the main site, so one password unlocks both.
- **Storage** — reuse the same Supabase project; evidence files go in their own
  bucket (default `evidence`), separate from any main-site storage.

No schema changes are needed on the main site — the backend creates its own
`iia_*` tables on first startup (or paste `backend/supabase_schema.sql`).

## Serving it under the main domain at `/investigation` (multi-zone)

Instead of a separate subdomain, you can serve the investigation app under the
**main site's domain** at `/investigation`, via a Next.js multi-zone rewrite.
Both apps are still deployed separately; the main site proxies the path.

1. **Build the investigation frontend with a base path.** Set (build-time) on
   the investigation Vercel project:
   - `NEXT_PUBLIC_BASE_PATH=/investigation`
   - plus the usual `BACKEND_INTERNAL_URL`, `BACKEND_API_TOKEN`, `ADMIN_*`.
   The app now serves all pages, assets and API routes under `/investigation`.
2. **Point the main site at the zone.** On the **main** project set:
   - `INVESTIGATION_ZONE_URL` = the investigation app's origin
     (e.g. `https://incident-agent.vercel.app`) — drives the rewrite.
   - `NEXT_PUBLIC_INVESTIGATION_PATH=/investigation` — makes the header/home
     link point at the same-domain path.
   Redeploy the main site. Visiting `https://<main-domain>/investigation` now
   serves the investigation app, and the nav link uses `/investigation`.

> The investigation app must be built with the SAME base path that the main site
> rewrites to. Use `/investigation` on both, or change both together.

### Link modes (main site)

The "Investigation" link resolves in this order:
- `NEXT_PUBLIC_INVESTIGATION_PATH` set → same-domain link (e.g. `/investigation`).
- else `NEXT_PUBLIC_INVESTIGATION_URL` set (non-localhost) → external link.
- else → hidden (no dead link).

## Environment variables

| Where | Variable | Purpose |
|---|---|---|
| Backend | `BACKEND_API_TOKEN` | Required for API auth; must match the frontend's value |
| Backend | `ANTHROPIC_API_KEY` | Enables the live AI agent |
| Backend | `DATABASE_URL` | Supabase Postgres (persistence); in-memory if unset |
| Backend | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Evidence file storage |
| Backend | `SUPABASE_EVIDENCE_PUBLIC` | `false` → private bucket + signed URLs |
| Frontend | `BACKEND_INTERNAL_URL` | URL of the deployed backend (server-side) |
| Frontend | `BACKEND_API_TOKEN` | Same value as the backend (injected by the proxy) |
| Frontend | `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` | Sign-in gate (same as the main site) |
| Frontend | `ANTHROPIC_API_KEY` | Standalone `/agent` quick-chat |
| **Main site** | `NEXT_PUBLIC_INVESTIGATION_URL` | The deployed frontend URL → reveals the link |

## CI workflows

- `incident-agent-ci.yml` / `incident-agent-backend-ci.yml` — build + tests on PR.
- `incident-agent-deploy.yml` — deploys the frontend to Vercel (needs
  `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`).
- `incident-agent-backend-deploy.yml` — triggers the backend deploy (needs
  `RENDER_DEPLOY_HOOK_URL`, or use Render Blueprint auto-deploy / Fly).

All deploy workflows run green and print instructions until their secrets exist.

## Checklist

- [ ] Backend deployed, reachable, `BACKEND_API_TOKEN` set
- [ ] Frontend deployed with `BACKEND_INTERNAL_URL` + `BACKEND_API_TOKEN` (+ `ADMIN_*`)
- [ ] `NEXT_PUBLIC_INVESTIGATION_URL` set on the **main** site → redeploy
- [ ] (Optional) `DATABASE_URL` + Supabase Storage for persistence and uploads
