# Incident Investigation Agent — Backend (FastAPI)

Python compute + case API for the incident-investigation-agent. It is the
**authoritative physics engine**, persists **cases** to Supabase Postgres, stores
**evidence files** in Supabase Storage, and runs the **AI agent grounded in a saved
case**.

Everything degrades gracefully: with no `DATABASE_URL` it uses an in-memory
store, and with no `ANTHROPIC_API_KEY` the agent returns a case-grounded
template — so you can test the full flow with zero infrastructure.

## Run locally

```bash
cd incident-agent/backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # optional; fill in to enable Supabase / agent
uvicorn app.main:app --reload --port 8000
```

- API docs (Swagger): http://localhost:8000/docs
- Health: http://localhost:8000/health

The backend reads `.env` if you export it (e.g. `set -a; source .env; set +a`)
or set the variables in your shell / deployment platform.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Service + which backends are configured |
| GET | `/physics/calculators` | Calculator registry (ids + input fields) |
| POST | `/physics/compute` | Run a calculator → traceable result |
| GET | `/cases` | List case summaries |
| POST | `/cases` | Create a case |
| GET | `/cases/{id}` | Full case |
| PATCH | `/cases/{id}` | Update title / intake / evidence / calculations |
| DELETE | `/cases/{id}` | Delete a case |
| POST | `/cases/{id}/calculations` | Compute and attach a calculation |
| POST | `/cases/{id}/evidence/upload` | Upload an evidence file (Supabase Storage) |
| GET | `/cases/{id}/report.pdf` | Server-generated 12-section investigation PDF |
| GET | `/storage/sign?path=` | Mint a short-lived signed URL (private bucket) |
| POST | `/cases/{id}/analyze` | **Run the AI agent grounded in the case** |

## Configuration

See `.env.example`. `DATABASE_URL` is a Supabase Postgres connection string
(transaction pooler, port 6543). `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`
enable evidence uploads. `ANTHROPIC_API_KEY` enables the live agent.
`FRONTEND_ORIGINS` controls CORS.

## Schema & migrations

Versioned SQL migrations live in `migrations/` and are applied by a small,
dependency-free runner. They run automatically on startup (when `DATABASE_URL`
is set), or manually:

```bash
python -m app.migrate            # apply pending migrations
python -m app.migrate --status   # list applied / pending
```

Cases are stored as a single JSONB document (`migrations/0001_initial.sql`) for
flexibility. Tables are prefixed **`iia_`** (configurable via `IIA_DB_PREFIX`) so
this backend can share a Postgres database with the main site without collisions
— point `DATABASE_URL` at the same database. `normalized_schema.optional.sql` is
an optional relational schema for cross-case SQL querying (not applied
automatically). `supabase_schema.sql` is for pasting into the Supabase SQL editor.
