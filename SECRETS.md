# Secrets & environment reference

Two distinct buckets — don't mix them up:

- **GitHub Actions secrets** (Repo → Settings → Secrets and variables → Actions
  → *New repository secret*) — consumed by the deploy **workflows** only.
- **App environment variables** (set in Render / Vercel dashboards) — consumed by
  the running **apps** at build/runtime. These are NOT GitHub secrets.

Generate values with: `openssl rand -hex 32` (tokens) / `openssl rand -base64 32`
(session secret). Never commit real values.

---

## A. GitHub Actions secrets (optional — only if you want CI to deploy)

| Secret | Used by | Required? | Where to get it |
|---|---|---|---|
| `VERCEL_TOKEN` | `incident-agent-deploy.yml` | for CI Vercel deploy | Vercel → Account Settings → Tokens |
| `VERCEL_ORG_ID` | `incident-agent-deploy.yml` | for CI Vercel deploy | `vercel link` → `.vercel/project.json` (`orgId`) |
| `VERCEL_PROJECT_ID` | `incident-agent-deploy.yml` | for CI Vercel deploy | `.vercel/project.json` (`projectId`) |
| `RENDER_DEPLOY_HOOK_URL` | `incident-agent-backend-deploy.yml` | optional | Render → service → Settings → Deploy Hook |
| `FLY_API_TOKEN` | `incident-agent-backend-deploy.yml` (Fly job, commented) | only if using Fly | `fly tokens create deploy` |

> The deploy workflows run green and print setup notes until these exist. If you
> deploy via the Render/Vercel dashboards directly (recommended, see GO-LIVE.md),
> you don't need any GitHub Actions secrets at all.

---

## B. App environment variables (set in the hosting dashboards)

### Backend — Render / Fly / Railway

| Variable | Required? | Notes |
|---|---|---|
| `BACKEND_API_TOKEN` | **yes** | Long random string. MUST match the frontend value. |
| `ANTHROPIC_API_KEY` | for AI agent | Your Anthropic key. |
| `DATABASE_URL` | for persistence | **Same Supabase URL as the main site**; tables auto-prefixed `iia_`. |
| `IIA_DB_PREFIX` | no | Defaults to `iia_`. Only change to re-namespace. |
| `SUPABASE_URL` | for file uploads | Supabase project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | for file uploads | Service role key. |
| `SUPABASE_EVIDENCE_PUBLIC` | no | `false` = private bucket + signed URLs (recommended). |
| `SUPABASE_EVIDENCE_BUCKET` | no | Defaults to `evidence`. |
| `ANTHROPIC_MODEL` | no | Defaults to a current Claude model. |
| `FRONTEND_ORIGINS` | no | CORS allow-list; rarely needed behind the proxy. |

### Investigation frontend — Vercel (Root Directory = `incident-agent`)

| Variable | Required? | Notes |
|---|---|---|
| `NEXT_PUBLIC_BASE_PATH` | for `/investigation` mode | Set to `/investigation` (build-time). |
| `BACKEND_INTERNAL_URL` | **yes** | The deployed backend URL (server-side only). |
| `BACKEND_API_TOKEN` | **yes** | Same value as the backend. |
| `ADMIN_PASSWORD` | to require sign-in | Same as the main site's admin password. |
| `ADMIN_SESSION_SECRET` | to require sign-in | ≥16 chars; same value as the main site. |
| `ANTHROPIC_API_KEY` | for `/agent` chat | Optional. |

### Main site — Vercel (existing project)

| Variable | Required? | Notes |
|---|---|---|
| `INVESTIGATION_ZONE_URL` | for `/investigation` mode | Origin of the investigation frontend (drives the rewrite). |
| `NEXT_PUBLIC_INVESTIGATION_PATH` | for `/investigation` mode | Set to `/investigation` (makes the nav link same-domain). |
| `NEXT_PUBLIC_INVESTIGATION_URL` | alt: external link | Use instead of the two above for a separate-subdomain link. |

---

## Which values must match across apps

- `BACKEND_API_TOKEN` — backend **and** investigation frontend (identical).
- `ADMIN_PASSWORD` + `ADMIN_SESSION_SECRET` — main site **and** investigation
  frontend (identical → one password unlocks both).
- `DATABASE_URL` — backend points at the **same** DB the main site uses.
- `NEXT_PUBLIC_BASE_PATH` (frontend) **=** the path the main site rewrites
  (`/investigation`).

See `GO-LIVE.md` for the ordered deployment steps.
