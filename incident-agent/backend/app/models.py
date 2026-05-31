"""Pydantic models for cases, evidence and calculations."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from pydantic import BaseModel, Field


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _id() -> str:
    return uuid.uuid4().hex[:12]


class EvidenceItem(BaseModel):
    id: str = Field(default_factory=_id)
    label: str
    # Direct | Indirect | Witness | Digital | Physical | Procedural | Missing/weak
    classification: str = "Physical"
    description: str = ""
    # public URL (public bucket) — None for private buckets
    file_url: Optional[str] = None
    # object path within the bucket (used to mint signed URLs for private buckets)
    file_path: Optional[str] = None


class Calculation(BaseModel):
    id: str = Field(default_factory=_id)
    calculator_id: str
    title: str = ""
    inputs: dict[str, float] = Field(default_factory=dict)
    # cached compute result (so the agent and report can read it without recompute)
    result: dict[str, Any] = Field(default_factory=dict)
    created_at: str = Field(default_factory=_now)


class TimelineEvent(BaseModel):
    id: str = Field(default_factory=_id)
    # free-text time anchor: "14:20", an ISO timestamp, or "T-3 days"
    time: str = ""
    title: str
    # Action | Condition | Event | Barrier failure | Cause | Observation
    type: str = "Event"
    actor: str = ""
    # where this fact comes from (evidence item, witness, CCTV, sensor…)
    source: str = ""
    # Confirmed | Probable | Assumed
    confidence: str = "Probable"


class Finding(BaseModel):
    id: str = Field(default_factory=_id)
    description: str
    # Immediate | Underlying | Root
    level: str = "Root"
    # free-text system category, e.g. Procedure, Competency, Design, Supervision
    category: str = ""


class FiveWhy(BaseModel):
    id: str = Field(default_factory=_id)
    problem: str
    # ordered chain of "why?" answers; the last is the candidate root cause
    whys: list[str] = Field(default_factory=list)
    finding_id: Optional[str] = None


class Barrier(BaseModel):
    id: str = Field(default_factory=_id)
    # the hazard / energy the barrier was meant to control
    hazard: str
    barrier: str
    # Prevention | Mitigation
    type: str = "Prevention"
    # Intact | Degraded | Failed | Missing
    status: str = "Failed"
    notes: str = ""
    finding_id: Optional[str] = None


class Scenario(BaseModel):
    id: str = Field(default_factory=_id)
    name: str
    description: str = ""
    # Most probable | Plausible | Unlikely | Rejected
    plausibility: str = "Plausible"
    # evidence/facts that support and that contradict this scenario (free text)
    supports: str = ""
    contradicts: str = ""


class CompetencyItem(BaseModel):
    id: str = Field(default_factory=_id)
    role: str
    competency: str
    # Competent | Gap | Expired | Not assessed
    status: str = "Not assessed"
    # training/assessment record reference
    evidence: str = ""
    notes: str = ""


class CorrectiveAction(BaseModel):
    id: str = Field(default_factory=_id)
    action: str
    # Corrective | Preventive
    type: str = "Corrective"
    # hierarchy of control: Eliminate | Substitute | Engineering | Administrative | PPE
    control: str = "Administrative"
    owner: str = ""
    due_date: str = ""
    verification: str = ""
    # Open | In progress | Done | Verified
    status: str = "Open"
    # optional link to the finding this addresses
    finding_id: Optional[str] = None


class Intake(BaseModel):
    title: str = ""
    datetime: str = ""
    location: str = ""
    activity: str = ""
    people_involved: str = ""
    severity: str = ""
    potential_severity: str = ""
    energy_sources: str = ""
    equipment: str = ""
    environment: str = ""
    immediate_actions: str = ""
    operational_status: str = ""
    narrative: str = ""


class Case(BaseModel):
    id: str = Field(default_factory=_id)
    title: str = "Untitled incident"
    intake: Intake = Field(default_factory=Intake)
    # keys of standard evidence categories marked AVAILABLE (drives the
    # auto missing-evidence register); see EVIDENCE_CATEGORIES in agent.py
    evidence_available: list[str] = Field(default_factory=list)
    timeline: list[TimelineEvent] = Field(default_factory=list)
    evidence: list[EvidenceItem] = Field(default_factory=list)
    calculations: list[Calculation] = Field(default_factory=list)
    findings: list[Finding] = Field(default_factory=list)
    five_whys: list[FiveWhy] = Field(default_factory=list)
    barriers: list[Barrier] = Field(default_factory=list)
    scenarios: list[Scenario] = Field(default_factory=list)
    competency: list[CompetencyItem] = Field(default_factory=list)
    corrective_actions: list[CorrectiveAction] = Field(default_factory=list)
    # most recent AI analysis (markdown)
    analysis: Optional[str] = None
    created_at: str = Field(default_factory=_now)
    updated_at: str = Field(default_factory=_now)


class CaseSummary(BaseModel):
    id: str
    title: str
    created_at: str
    updated_at: str
    evidence_count: int
    calculation_count: int
    has_analysis: bool


# ---- request bodies ----

class CaseCreate(BaseModel):
    title: str = "Untitled incident"
    intake: Optional[Intake] = None


class CaseUpdate(BaseModel):
    title: Optional[str] = None
    intake: Optional[Intake] = None
    evidence_available: Optional[list[str]] = None
    timeline: Optional[list[TimelineEvent]] = None
    evidence: Optional[list[EvidenceItem]] = None
    calculations: Optional[list[Calculation]] = None
    findings: Optional[list[Finding]] = None
    five_whys: Optional[list[FiveWhy]] = None
    barriers: Optional[list[Barrier]] = None
    scenarios: Optional[list[Scenario]] = None
    competency: Optional[list[CompetencyItem]] = None
    corrective_actions: Optional[list[CorrectiveAction]] = None


class ComputeRequest(BaseModel):
    calculator_id: str
    inputs: dict[str, float] = Field(default_factory=dict)


class AnalyzeRequest(BaseModel):
    # optional extra question/instruction for the agent
    question: Optional[str] = None
