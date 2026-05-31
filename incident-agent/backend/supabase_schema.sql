-- Schema for the Incident Investigation Agent backend.
-- The app applies this automatically on startup (see app/migrate.py). This file
-- is for pasting straight into the Supabase SQL editor if you prefer.
--
-- Tables are prefixed "iia_" so this app can SHARE a database with the main
-- site (whose tables are `tiers` and `transactions`) with no collision. If you
-- override IIA_DB_PREFIX in the backend env, rename these to match.

create table if not exists iia_cases (
    id text primary key,
    data jsonb not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists iia_cases_updated_at_idx on iia_cases (updated_at desc);

-- Evidence file storage:
-- In Supabase Studio -> Storage, create a bucket named "evidence".
-- For a private bucket (recommended), set SUPABASE_EVIDENCE_PUBLIC=false on the
-- backend; the app serves files via short-lived signed URLs.
