"""Evidence file storage on Supabase Storage (optional).

Uploads a file to a Supabase Storage bucket via the REST API using the service
role key and returns a public URL. If Supabase env vars are absent, callers get
a clear 'not configured' signal — the rest of the system still works.
"""

from __future__ import annotations

import os
from typing import Optional

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
EVIDENCE_BUCKET = os.getenv("SUPABASE_EVIDENCE_BUCKET", "evidence")


def configured() -> bool:
    return bool(SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)


def upload(case_id: str, filename: str, content: bytes, content_type: str) -> Optional[str]:
    """Upload bytes and return a public URL, or None if storage isn't configured."""
    if not configured():
        return None

    import httpx

    path = f"{case_id}/{filename}"
    url = f"{SUPABASE_URL}/storage/v1/object/{EVIDENCE_BUCKET}/{path}"
    headers = {
        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": content_type or "application/octet-stream",
        "x-upsert": "true",
    }
    with httpx.Client(timeout=30) as client:
        resp = client.post(url, headers=headers, content=content)
        resp.raise_for_status()
    return f"{SUPABASE_URL}/storage/v1/object/public/{EVIDENCE_BUCKET}/{path}"
