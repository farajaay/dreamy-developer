"""Case persistence.

Uses Supabase Postgres (via the DATABASE_URL connection string) when
configured, storing each case as a JSONB document. Falls back to an in-memory
store when no database is configured, so the system is fully testable with zero
infrastructure.
"""

from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Optional

from .models import Case, CaseSummary

DATABASE_URL = os.getenv("DATABASE_URL")

# Table name. Prefixed with "iia_" by default so the investigation app can
# SAFELY share a Postgres database with the main site (whose tables are `tiers`
# and `transactions`) without any collision. Override via IIA_DB_PREFIX.
DB_PREFIX = os.getenv("IIA_DB_PREFIX", "iia_")
CASES_TABLE = f"{DB_PREFIX}cases"

# in-memory fallback
_mem: dict[str, Case] = {}

_pg_ready = False


def backend_name() -> str:
    return "postgres" if DATABASE_URL else "memory"


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _connect():
    import psycopg  # imported lazily so the app runs without the driver in memory mode

    return psycopg.connect(DATABASE_URL, autocommit=True)


def init() -> None:
    """Apply pending migrations (no-op in memory mode)."""
    global _pg_ready
    if not DATABASE_URL:
        return
    from . import migrate

    migrate.run_migrations()
    _pg_ready = True


def _summary(case: Case) -> CaseSummary:
    return CaseSummary(
        id=case.id,
        title=case.title,
        created_at=case.created_at,
        updated_at=case.updated_at,
        evidence_count=len(case.evidence),
        calculation_count=len(case.calculations),
        has_analysis=bool(case.analysis),
    )


def list_cases() -> list[CaseSummary]:
    if not DATABASE_URL:
        return sorted(
            (_summary(c) for c in _mem.values()),
            key=lambda s: s.updated_at,
            reverse=True,
        )
    import json

    with _connect() as conn:
        rows = conn.execute(
            f"SELECT data FROM {CASES_TABLE} ORDER BY updated_at DESC"
        ).fetchall()
    return [_summary(Case(**(r[0] if isinstance(r[0], dict) else json.loads(r[0])))) for r in rows]


def get_case(case_id: str) -> Optional[Case]:
    if not DATABASE_URL:
        return _mem.get(case_id)
    import json

    with _connect() as conn:
        row = conn.execute(f"SELECT data FROM {CASES_TABLE} WHERE id = %s", (case_id,)).fetchone()
    if not row:
        return None
    data = row[0] if isinstance(row[0], dict) else json.loads(row[0])
    return Case(**data)


def save_case(case: Case) -> Case:
    case.updated_at = _now()
    if not DATABASE_URL:
        _mem[case.id] = case
        return case
    import json

    payload = json.dumps(case.model_dump())
    with _connect() as conn:
        conn.execute(
            f"""
            INSERT INTO {CASES_TABLE} (id, data, created_at, updated_at)
            VALUES (%s, %s::jsonb, now(), now())
            ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()
            """,
            (case.id, payload),
        )
    return case


def delete_case(case_id: str) -> bool:
    if not DATABASE_URL:
        return _mem.pop(case_id, None) is not None
    with _connect() as conn:
        cur = conn.execute(f"DELETE FROM {CASES_TABLE} WHERE id = %s", (case_id,))
        return cur.rowcount > 0
