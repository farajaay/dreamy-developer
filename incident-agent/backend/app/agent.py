"""The AI investigation agent — grounded in a saved case.

Assembles the case (intake + evidence register + physics calculations) into a
context block and asks Claude to produce the standard 11-section analysis.
Degrades gracefully to a structured, case-aware template when no API key is
configured, so the flow is testable without credentials.
"""

from __future__ import annotations

import os
from typing import Optional

from .methodology import AGENT_SYSTEM_PROMPT, STANDARD_RESPONSE_STRUCTURE
from .models import Case

MODEL = os.getenv("ANTHROPIC_MODEL", "claude-sonnet-4-6")

# Standard perishable/important evidence categories. Mirrors the frontend
# EVIDENCE_CHECKLIST so the auto missing-evidence register is consistent.
EVIDENCE_CATEGORIES: list[tuple[str, str, str]] = [
    ("photos", "Photographs / video of scene", "Photograph as-found from multiple angles with scale references before anything is moved."),
    ("cctv", "CCTV / dashcam / bodycam footage", "Secure and export footage immediately — many systems overwrite within days."),
    ("drawings", "Drawings / P&IDs / layouts", "Obtain current as-built drawings and the relevant P&ID/GA."),
    ("alarms", "Alarm logs", "Export the alarm log around the event window before it rolls over."),
    ("trends", "PLC / DCS / historian trends", "Pull historian trends and sequence-of-events at high resolution."),
    ("maintenance", "Maintenance & inspection records", "Retrieve maintenance, inspection and defect history for the assets involved."),
    ("permits", "Permit-to-work / LOTO / isolation", "Recover the permit, isolation certificate and LOTO records for the task."),
    ("procedures", "SOP / JSA / method statement / MOC", "Collect the controlling procedure, risk assessment and any MOC."),
    ("training", "Training & competency records", "Verify training, competency and authorisation for everyone involved."),
    ("witnesses", "Witness statements", "Identify and interview witnesses individually, as soon as practicable."),
    ("physical", "Physical evidence / failed parts", "Quarantine failed components with chain-of-custody for later analysis."),
    ("weather", "Weather / environmental data", "Record weather, lighting, temperature and ground conditions at the time."),
]


def build_context(case: Case) -> str:
    i = case.intake
    lines: list[str] = [f"# CASE: {case.title}", "", "## Intake"]
    fields = [
        ("Title", i.title), ("Date/time", i.datetime), ("Location", i.location),
        ("Activity", i.activity), ("People involved", i.people_involved),
        ("Actual severity", i.severity), ("Potential severity", i.potential_severity),
        ("Energy sources", i.energy_sources), ("Equipment", i.equipment),
        ("Environment", i.environment), ("Immediate actions", i.immediate_actions),
        ("Operational status", i.operational_status),
    ]
    for label, val in fields:
        lines.append(f"- {label}: {val.strip() if val and val.strip() else '(not provided)'}")
    lines += ["", "## Narrative", i.narrative.strip() or "(no narrative provided)", ""]

    lines.append("## Timeline (event & causal factor sequence)")
    if case.timeline:
        for e in case.timeline:
            who = f" — {e.actor}" if e.actor else ""
            src = f" [source: {e.source}]" if e.source else ""
            lines.append(f"- {e.time or '?'} · [{e.type}/{e.confidence}] {e.title}{who}{src}")
    else:
        lines.append("- (no timeline built yet — reconstruct the sequence and flag gaps)")
    lines.append("")

    have = set(case.evidence_available or [])
    missing = [(label, collect) for key, label, collect in EVIDENCE_CATEGORIES if key not in have]
    lines.append("## Missing-evidence register (auto)")
    if missing:
        for label, collect in missing:
            lines.append(f"- MISSING — {label}: {collect}")
    else:
        lines.append("- (all standard evidence categories marked available)")
    lines.append("")

    lines.append("## Evidence register")
    if case.evidence:
        for e in case.evidence:
            extra = f" — {e.description}" if e.description else ""
            f = f" [file: {e.file_url}]" if e.file_url else ""
            lines.append(f"- [{e.classification}] {e.label}{extra}{f}")
    else:
        lines.append("- (no evidence recorded yet)")
    lines.append("")

    lines.append("## Physics calculations performed")
    if case.calculations:
        for c in case.calculations:
            lines.append(f"### {c.title or c.calculator_id}")
            res = c.result or {}
            if res.get("inputs"):
                ins = ", ".join(f"{q.get('label')}={q.get('value')} {q.get('unit','')}".strip() for q in res["inputs"])
                lines.append(f"- Inputs: {ins}")
            for r in res.get("result", []):
                lines.append(f"- Result — {r.get('label')}: {r.get('value')} {r.get('unit','')}".rstrip())
            if res.get("interpretation"):
                lines.append(f"- Interpretation: {res['interpretation']}")
            if res.get("specialistValidation"):
                lines.append(f"- ⚠ Specialist validation: {res['specialistValidation']}")
            lines.append("")
    else:
        lines.append("- (no calculations performed yet)")
    lines.append("")

    lines.append("## Findings / causal factors recorded")
    if case.findings:
        for f in case.findings:
            cat = f" ({f.category})" if f.category else ""
            lines.append(f"- [{f.level}]{cat} {f.description}")
    else:
        lines.append("- (none recorded yet — propose candidate causal factors to test)")
    lines.append("")

    lines.append("## Root-cause analysis")
    if case.five_whys:
        for w in case.five_whys:
            chain = " → ".join(w.whys) if w.whys else "(no why-chain yet)"
            lines.append(f"- 5-Why — Problem: {w.problem}; {chain}")
    if case.barriers:
        for b in case.barriers:
            note = f" — {b.notes}" if b.notes else ""
            lines.append(f"- Barrier [{b.type}/{b.status}] for hazard '{b.hazard}': {b.barrier}{note}")
    if not case.five_whys and not case.barriers:
        lines.append("- (no structured RCA yet — build 5-Why chains and a barrier analysis)")
    lines.append("")

    lines.append("## Candidate scenarios tested against evidence")
    if case.scenarios:
        for s in case.scenarios:
            sup = f" Supports: {s.supports}." if s.supports else ""
            con = f" Contradicts: {s.contradicts}." if s.contradicts else ""
            lines.append(f"- [{s.plausibility}] {s.name} — {s.description}.{sup}{con}")
    else:
        lines.append("- (no scenarios proposed yet — list candidate scenarios and test each against ALL evidence)")
    lines.append("")

    lines.append("## Competency-gap matrix")
    if case.competency:
        for cp in case.competency:
            ev = f" [record: {cp.evidence}]" if cp.evidence else ""
            note = f" — {cp.notes}" if cp.notes else ""
            lines.append(f"- {cp.role}: {cp.competency} → {cp.status}{ev}{note}")
    else:
        lines.append("- (no competency assessment yet — verify training/competence/authorisation for those involved)")
    lines.append("")

    lines.append("## Corrective / preventive actions recorded")
    if case.corrective_actions:
        for a in case.corrective_actions:
            owner = f" — owner: {a.owner}" if a.owner else ""
            due = f", due {a.due_date}" if a.due_date else ""
            lines.append(f"- [{a.type}/{a.control}] {a.action} (status: {a.status}{owner}{due})")
    else:
        lines.append("- (none recorded yet — recommend actions addressing each root cause, favouring higher-order controls)")
    return "\n".join(lines)


def _template(case: Case, context: str) -> str:
    sections = "\n".join(f"{n+1}. **{s}**\n   _…_" for n, s in enumerate(STANDARD_RESPONSE_STRUCTURE))
    return (
        "> **Live AI agent not configured** (no `ANTHROPIC_API_KEY`). Below is the "
        "case-grounded template the agent fills in. The structured case data the "
        "agent would reason over is included so you can verify grounding.\n\n"
        f"{sections}\n\n---\n\n### Case data the agent reads\n\n```\n{context}\n```\n"
    )


def analyze(case: Case, question: Optional[str] = None) -> dict:
    context = build_context(case)
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        return {"analysis": _template(case, context), "configured": False, "model": None}

    import anthropic

    client = anthropic.Anthropic(api_key=api_key)
    user_msg = (
        "Analyse the following incident case using the standard 11-section structure. "
        "Ground every statement in the case data; cite specific calculation results and "
        "evidence items; separate fact from assumption; flag any contradictions and any "
        "missing evidence that limits confidence.\n\n"
        + context
    )
    if question:
        user_msg += f"\n\nThe investigator also asks: {question}"

    resp = client.messages.create(
        model=MODEL,
        max_tokens=4096,
        system=AGENT_SYSTEM_PROMPT,
        messages=[{"role": "user", "content": user_msg}],
    )
    text = "".join(b.text for b in resp.content if getattr(b, "type", None) == "text")
    return {"analysis": text, "configured": True, "model": MODEL}
