-- OPTIONAL normalized schema (reference only — NOT applied by the migration
-- runner). The default store keeps each case as one JSONB document (see
-- migrations/0001_initial.sql), which is simple and flexible. If you instead
-- need relational querying/reporting across cases, this shows one way to
-- normalize. Adopting it requires reworking app/store.py to read/write these
-- tables; the JSONB store remains the supported default.

CREATE TABLE IF NOT EXISTS cases_n (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL DEFAULT 'Untitled incident',
    intake JSONB NOT NULL DEFAULT '{}'::jsonb,
    evidence_available TEXT[] NOT NULL DEFAULT '{}',
    analysis TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS timeline_events (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases_n(id) ON DELETE CASCADE,
    seq INT NOT NULL DEFAULT 0,
    time TEXT, title TEXT NOT NULL, type TEXT, actor TEXT, source TEXT, confidence TEXT
);

CREATE TABLE IF NOT EXISTS evidence (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases_n(id) ON DELETE CASCADE,
    label TEXT NOT NULL, classification TEXT, description TEXT, file_url TEXT, file_path TEXT
);

CREATE TABLE IF NOT EXISTS calculations (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases_n(id) ON DELETE CASCADE,
    calculator_id TEXT NOT NULL, title TEXT, inputs JSONB, result JSONB, created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS findings (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases_n(id) ON DELETE CASCADE,
    description TEXT NOT NULL, level TEXT, category TEXT
);

CREATE TABLE IF NOT EXISTS corrective_actions (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases_n(id) ON DELETE CASCADE,
    action TEXT NOT NULL, type TEXT, control TEXT, owner TEXT, due_date TEXT,
    verification TEXT, status TEXT, finding_id TEXT
);

CREATE INDEX IF NOT EXISTS evidence_case_idx ON evidence(case_id);
CREATE INDEX IF NOT EXISTS calculations_case_idx ON calculations(case_id);
CREATE INDEX IF NOT EXISTS timeline_case_idx ON timeline_events(case_id);
