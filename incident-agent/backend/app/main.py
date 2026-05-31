"""FastAPI backend for the Incident Investigation Agent.

Endpoints
  GET  /health                       service + backend status
  GET  /physics/calculators          calculator registry (ids, fields)
  POST /physics/compute              run a calculator -> traceable result
  GET  /cases                        list case summaries
  POST /cases                        create a case
  GET  /cases/{id}                   fetch a full case
  PATCH/cases/{id}                   update intake/evidence/calculations/title
  DELETE /cases/{id}                 delete a case
  POST /cases/{id}/calculations      compute + attach a calculation to a case
  POST /cases/{id}/evidence/upload   upload an evidence file (Supabase Storage)
  POST /cases/{id}/analyze           run the AI agent grounded in the case
"""

from __future__ import annotations

import os

from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response

from . import physics, store, storage
from .agent import analyze as run_agent
from .models import (
    Calculation,
    Case,
    CaseCreate,
    CaseSummary,
    CaseUpdate,
    ComputeRequest,
    EvidenceItem,
    Intake,
    AnalyzeRequest,
)

app = FastAPI(title="Incident Investigation Agent API", version="0.1.0")


# --- API auth -----------------------------------------------------------------
# When BACKEND_API_TOKEN is set, every request (except health/docs) must carry a
# matching `Authorization: Bearer <token>` or `X-API-Token` header. The Next.js
# server-side proxy injects this token, so it never reaches the browser. When
# the token is unset, the API is open (for local testing).
_OPEN_PATHS = {"/health", "/openapi.json", "/docs", "/docs/oauth2-redirect", "/redoc", "/"}


@app.middleware("http")
async def require_api_token(request: Request, call_next):
    token = os.getenv("BACKEND_API_TOKEN")
    path = request.url.path
    if token and path not in _OPEN_PATHS and not path.startswith("/docs"):
        provided: str | None = None
        auth = request.headers.get("authorization")
        if auth and auth.lower().startswith("bearer "):
            provided = auth[7:].strip()
        else:
            provided = request.headers.get("x-api-token")
        if provided != token:
            return JSONResponse({"detail": "Missing or invalid API token."}, status_code=401)
    return await call_next(request)


# CORS: allow the Next.js frontend. Configurable via FRONTEND_ORIGINS (comma-sep).
_origins = os.getenv("FRONTEND_ORIGINS", "http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in _origins if o.strip()] or ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def _startup() -> None:
    store.init()


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "persistence": store.backend_name(),
        "storage_configured": storage.configured(),
        "storage_public": storage.EVIDENCE_PUBLIC,
        "agent_configured": bool(os.getenv("ANTHROPIC_API_KEY")),
    }


# ---- physics ----

@app.get("/physics/calculators")
def calculators() -> list[dict]:
    return physics.list_calculators()


@app.post("/physics/compute")
def physics_compute(req: ComputeRequest) -> dict:
    try:
        return physics.compute(req.calculator_id, req.inputs)
    except KeyError:
        raise HTTPException(404, f"Unknown calculator '{req.calculator_id}'")
    except Exception as exc:  # noqa: BLE001 - surface compute errors cleanly
        raise HTTPException(400, f"Compute error: {exc}")


# ---- cases ----

@app.get("/cases", response_model=list[CaseSummary])
def list_cases() -> list[CaseSummary]:
    return store.list_cases()


@app.post("/cases", response_model=Case)
def create_case(body: CaseCreate) -> Case:
    case = Case(title=body.title, intake=body.intake or Intake(title=body.title))
    return store.save_case(case)


@app.get("/cases/{case_id}", response_model=Case)
def get_case(case_id: str) -> Case:
    case = store.get_case(case_id)
    if not case:
        raise HTTPException(404, "Case not found")
    return case


@app.patch("/cases/{case_id}", response_model=Case)
def update_case(case_id: str, body: CaseUpdate) -> Case:
    case = store.get_case(case_id)
    if not case:
        raise HTTPException(404, "Case not found")
    if body.title is not None:
        case.title = body.title
    if body.intake is not None:
        case.intake = body.intake
    if body.evidence_available is not None:
        case.evidence_available = body.evidence_available
    if body.timeline is not None:
        case.timeline = body.timeline
    if body.evidence is not None:
        case.evidence = body.evidence
    if body.calculations is not None:
        case.calculations = body.calculations
    if body.findings is not None:
        case.findings = body.findings
    if body.five_whys is not None:
        case.five_whys = body.five_whys
    if body.barriers is not None:
        case.barriers = body.barriers
    if body.scenarios is not None:
        case.scenarios = body.scenarios
    if body.competency is not None:
        case.competency = body.competency
    if body.corrective_actions is not None:
        case.corrective_actions = body.corrective_actions
    return store.save_case(case)


@app.delete("/cases/{case_id}")
def delete_case(case_id: str) -> dict:
    if not store.delete_case(case_id):
        raise HTTPException(404, "Case not found")
    return {"deleted": True}


@app.post("/cases/{case_id}/calculations", response_model=Case)
def add_calculation(case_id: str, req: ComputeRequest) -> Case:
    case = store.get_case(case_id)
    if not case:
        raise HTTPException(404, "Case not found")
    try:
        result = physics.compute(req.calculator_id, req.inputs)
    except KeyError:
        raise HTTPException(404, f"Unknown calculator '{req.calculator_id}'")
    title = physics.CALCULATORS[req.calculator_id]["title"]
    case.calculations.append(
        Calculation(calculator_id=req.calculator_id, title=title, inputs=req.inputs, result=result)
    )
    return store.save_case(case)


@app.post("/cases/{case_id}/evidence/upload", response_model=Case)
async def upload_evidence(
    case_id: str,
    label: str = Form(...),
    classification: str = Form("Physical"),
    description: str = Form(""),
    file: UploadFile | None = File(None),
) -> Case:
    case = store.get_case(case_id)
    if not case:
        raise HTTPException(404, "Case not found")
    file_url = None
    file_path = None
    if file is not None:
        content = await file.read()
        if not storage.configured():
            raise HTTPException(503, "File storage not configured (set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).")
        res = storage.upload(case_id, file.filename or "evidence", content, file.content_type or "application/octet-stream")
        if res:
            file_url = res["url"]
            file_path = res["path"]
    case.evidence.append(
        EvidenceItem(label=label, classification=classification, description=description, file_url=file_url, file_path=file_path)
    )
    return store.save_case(case)


@app.get("/storage/sign")
def sign_object(path: str, expires_in: int = 3600) -> dict:
    if not storage.configured():
        raise HTTPException(503, "File storage not configured.")
    url = storage.signed_url(path, expires_in)
    if not url:
        raise HTTPException(404, "Could not create a signed URL for that path.")
    return {"url": url}


@app.get("/cases/{case_id}/report.pdf")
def case_report_pdf(case_id: str):
    case = store.get_case(case_id)
    if not case:
        raise HTTPException(404, "Case not found")
    from .report_pdf import build_pdf

    pdf = build_pdf(case)
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="report-{case_id}.pdf"'},
    )


@app.post("/cases/{case_id}/analyze", response_model=Case)
def analyze_case(case_id: str, body: AnalyzeRequest | None = None) -> Case:
    case = store.get_case(case_id)
    if not case:
        raise HTTPException(404, "Case not found")
    out = run_agent(case, body.question if body else None)
    case.analysis = out["analysis"]
    return store.save_case(case)
