-- Initial schema: cases stored as a single JSONB document.
-- {prefix} is substituted by the migration runner (default "iia_") so this app
-- can share a Postgres database with the main site without table collisions.
CREATE TABLE IF NOT EXISTS {prefix}cases (
    id TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS {prefix}cases_updated_at_idx ON {prefix}cases (updated_at DESC);
