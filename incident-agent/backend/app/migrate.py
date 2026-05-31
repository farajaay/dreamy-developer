"""Lightweight, dependency-free database migration runner.

Applies the versioned `.sql` files in `backend/migrations/` in order, recording
each in a `schema_migrations` table so they run exactly once. No Alembic / ORM
required — just psycopg and plain SQL.

Usage:
    python -m app.migrate            # apply pending migrations
    python -m app.migrate --status   # list applied / pending

Runs automatically on backend startup when DATABASE_URL is set. A no-op (and
prints a hint) when DATABASE_URL is unset (in-memory mode).
"""

from __future__ import annotations

import sys
from pathlib import Path

MIGRATIONS_DIR = Path(__file__).resolve().parent.parent / "migrations"


def migration_files() -> list[Path]:
    return sorted(MIGRATIONS_DIR.glob("*.sql"))


def _statements(sql: str) -> list[str]:
    # Substitute the table prefix so migrations can share a DB with the main
    # site. Migration SQL uses the {prefix} placeholder.
    from .store import DB_PREFIX

    sql = sql.replace("{prefix}", DB_PREFIX)
    # naive split is fine for our DDL (no semicolons inside string literals)
    return [s.strip() for s in sql.split(";") if s.strip()]


def applied_versions() -> set[str]:
    from .store import DATABASE_URL, DB_PREFIX, _connect

    if not DATABASE_URL:
        return set()
    table = f"{DB_PREFIX}schema_migrations"
    with _connect() as conn:
        conn.execute(
            f"CREATE TABLE IF NOT EXISTS {table} ("
            "version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())"
        )
        return {r[0] for r in conn.execute(f"SELECT version FROM {table}").fetchall()}


def run_migrations() -> list[str]:
    """Apply pending migrations; return the versions applied."""
    from .store import DATABASE_URL, DB_PREFIX, _connect

    if not DATABASE_URL:
        return []

    table = f"{DB_PREFIX}schema_migrations"
    done = applied_versions()
    applied: list[str] = []
    with _connect() as conn:
        for f in migration_files():
            version = f.name
            if version in done:
                continue
            for stmt in _statements(f.read_text()):
                conn.execute(stmt)
            conn.execute(f"INSERT INTO {table} (version) VALUES (%s)", (version,))
            applied.append(version)
    return applied


def status() -> None:
    from .store import DATABASE_URL

    if not DATABASE_URL:
        print("DATABASE_URL not set — using the in-memory store; no migrations to run.")
        return
    done = applied_versions()
    for f in migration_files():
        mark = "applied" if f.name in done else "PENDING"
        print(f"  [{mark}] {f.name}")


def main() -> None:
    if "--status" in sys.argv:
        status()
        return
    applied = run_migrations()
    if applied:
        print(f"Applied {len(applied)} migration(s): {', '.join(applied)}")
    else:
        from .store import DATABASE_URL

        print("No pending migrations." if DATABASE_URL else "DATABASE_URL not set — nothing to do (in-memory mode).")


if __name__ == "__main__":
    main()
