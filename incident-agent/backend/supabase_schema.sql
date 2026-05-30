-- Schema for the Incident Investigation Agent backend.
-- Run once in the Supabase SQL editor (or it is auto-created on first startup
-- when DATABASE_URL is set).

create table if not exists cases (
    id text primary key,
    data jsonb not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists cases_updated_at_idx on cases (updated_at desc);

-- Evidence file storage:
-- In Supabase Studio -> Storage, create a bucket named "evidence".
-- For quick testing make it public; for real use, keep it private and serve
-- via signed URLs (the backend can be extended to issue them).
