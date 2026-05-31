"""Evidence file storage on Supabase Storage (optional).

Uploads to a Supabase Storage bucket via the REST API using the service role
key. Supports both public buckets (returns a public URL) and private buckets
(returns only the object path; callers mint short-lived signed URLs on demand).
If Supabase env vars are absent, callers get a clear 'not configured' signal —
the rest of the system still works.
"""

from __future__ import annotations

import os
from typing import Optional, TypedDict

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
EVIDENCE_BUCKET = os.getenv("SUPABASE_EVIDENCE_BUCKET", "evidence")
# Set SUPABASE_EVIDENCE_PUBLIC=false when the bucket is private; uploads then
# return no public URL and the app serves files via short-lived signed URLs.
EVIDENCE_PUBLIC = os.getenv("SUPABASE_EVIDENCE_PUBLIC", "true").lower() != "false"


class UploadResult(TypedDict):
    path: str
    url: Optional[str]  # public URL when the bucket is public, else None


def configured() -> bool:
    return bool(SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)


def upload(case_id: str, filename: str, content: bytes, content_type: str) -> Optional[UploadResult]:
    """Upload bytes; return the object path and (for public buckets) a public URL."""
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

    public_url = f"{SUPABASE_URL}/storage/v1/object/public/{EVIDENCE_BUCKET}/{path}" if EVIDENCE_PUBLIC else None
    return {"path": path, "url": public_url}


def signed_url(path: str, expires_in: int = 3600) -> Optional[str]:
    """Mint a short-lived signed URL for an object in the bucket."""
    if not configured():
        return None

    import httpx

    sign = f"{SUPABASE_URL}/storage/v1/object/sign/{EVIDENCE_BUCKET}/{path}"
    headers = {"Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}", "Content-Type": "application/json"}
    with httpx.Client(timeout=30) as client:
        resp = client.post(sign, headers=headers, json={"expiresIn": expires_in})
        resp.raise_for_status()
        signed = resp.json().get("signedURL") or resp.json().get("signedUrl")
    if not signed:
        return None
    # signedURL is returned as a path like "/object/sign/<bucket>/<path>?token=..."
    return f"{SUPABASE_URL}/storage/v1{signed}" if signed.startswith("/") else signed
