"""Server-side PDF report generation (reportlab — pure Python, no system libs).

Builds a structured, paginated investigation report PDF from a stored Case,
mirroring the 12-section client report. Returns PDF bytes.
"""

from __future__ import annotations

from io import BytesIO
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    HRFlowable,
)

from .models import Case

ACCENT = colors.HexColor("#b45309")
LINE = colors.HexColor("#e2e8f0")
MUTED = colors.HexColor("#64748b")


def _styles():
    s = getSampleStyleSheet()
    s.add(ParagraphStyle("H1x", parent=s["Title"], fontSize=20, spaceAfter=4, textColor=colors.HexColor("#0f172a")))
    s.add(ParagraphStyle("H2x", parent=s["Heading2"], fontSize=13, spaceBefore=14, spaceAfter=4, textColor=ACCENT))
    s.add(ParagraphStyle("Body", parent=s["BodyText"], fontSize=9.5, leading=13))
    s.add(ParagraphStyle("Muted", parent=s["BodyText"], fontSize=8, textColor=MUTED))
    s.add(ParagraphStyle("Cell", parent=s["BodyText"], fontSize=8.5, leading=11))
    return s


def _p(text: str, style) -> Paragraph:
    safe = (text or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    return Paragraph(safe or "—", style)


def _table(headers: list[str], rows: list[list[str]], st) -> Table:
    data = [[_p(h, st["Cell"]) for h in headers]] + [[_p(c, st["Cell"]) for c in r] for r in rows]
    t = Table(data, repeatRows=1, hAlign="LEFT", colWidths=None)
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#f1f5f9")),
                ("GRID", (0, 0), (-1, -1), 0.4, LINE),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]
        )
    )
    return t


def build_pdf(case: Case) -> bytes:
    st = _styles()
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, topMargin=18 * mm, bottomMargin=16 * mm, leftMargin=16 * mm, rightMargin=16 * mm,
                            title=f"Investigation Report — {case.title}")
    flow: list[Any] = []
    i = case.intake

    flow.append(_p(f"Investigation Report — {i.title or case.title}", st["H1x"]))
    flow.append(_p(f"Case {case.id} · created {(case.created_at or '')[:10]} · updated {(case.updated_at or '')[:10]}", st["Muted"]))
    flow.append(Spacer(1, 4))
    flow.append(_p("Decision-support material. Must be reviewed by qualified human investigators, engineers and site "
                   "leadership before any formal use. No blame is assigned; no legal/disciplinary determination is made.", st["Muted"]))
    flow.append(HRFlowable(width="100%", color=LINE, spaceBefore=6, spaceAfter=2))

    def section(title: str):
        flow.append(_p(title, st["H2x"]))

    # 1 overview
    section("1. Incident overview")
    overview = [
        ["Date / time", i.datetime], ["Location", i.location], ["Activity", i.activity],
        ["People involved", i.people_involved], ["Actual severity", i.severity],
        ["Potential severity", i.potential_severity], ["Energy sources", i.energy_sources],
        ["Equipment / materials", i.equipment], ["Environment", i.environment],
        ["Immediate actions", i.immediate_actions], ["Operational status", i.operational_status],
    ]
    flow.append(_table(["Field", "Value"], [[k, v or "—"] for k, v in overview], st))

    # 2 narrative
    section("2. Narrative")
    flow.append(_p(i.narrative or "—", st["Body"]))

    # 3 timeline
    section("3. Timeline (event & causal factor sequence)")
    if case.timeline:
        flow.append(_table(["Time", "Type", "Conf.", "Event", "Actor", "Source"],
                           [[e.time or "?", e.type, e.confidence, e.title, e.actor or "—", e.source or "—"] for e in case.timeline], st))
    else:
        flow.append(_p("No timeline built.", st["Muted"]))

    # 4 evidence
    section("4. Evidence register")
    if case.evidence:
        flow.append(_table(["Classification", "Item", "Description", "File"],
                           [[e.classification, e.label, e.description or "—", (e.file_url or e.file_path or "—")] for e in case.evidence], st))
    else:
        flow.append(_p("No evidence recorded.", st["Muted"]))

    # 5 physics
    section("5. Physics calculations")
    if case.calculations:
        for calc in case.calculations:
            flow.append(_p(f"<b>{calc.title or calc.calculator_id}</b>", st["Body"]))
            res = calc.result or {}
            for r in res.get("result", []):
                flow.append(_p(f"• {r.get('label')}: {r.get('value')} {r.get('unit','')}".rstrip(), st["Cell"]))
            if res.get("interpretation"):
                flow.append(_p(res["interpretation"], st["Muted"]))
            flow.append(Spacer(1, 4))
    else:
        flow.append(_p("No calculations performed.", st["Muted"]))

    # 6 AI analysis
    section("6. AI investigation analysis")
    for para in (case.analysis or "No analysis run yet.").split("\n"):
        if para.strip():
            flow.append(_p(para, st["Cell"]))

    # 7 findings
    section("7. Findings & causal factors")
    if case.findings:
        flow.append(_table(["Level", "Category", "Finding"], [[f.level, f.category or "—", f.description] for f in case.findings], st))
    else:
        flow.append(_p("No findings recorded.", st["Muted"]))

    # 8 RCA
    section("8. Root-cause analysis")
    if case.five_whys:
        for w in case.five_whys:
            flow.append(_p(f"<b>5-Why — {w.problem}:</b> {' → '.join(w.whys) if w.whys else '(no chain)'}", st["Cell"]))
    if case.barriers:
        flow.append(_table(["Hazard", "Barrier", "Type", "Status", "Notes"],
                           [[b.hazard, b.barrier, b.type, b.status, b.notes or "—"] for b in case.barriers], st))
    if not case.five_whys and not case.barriers:
        flow.append(_p("No structured RCA recorded.", st["Muted"]))

    # 9 CAPA
    section("9. Corrective & preventive action plan")
    if case.corrective_actions:
        flow.append(_table(["Action", "Type", "Control", "Owner", "Due", "Verification", "Status"],
                           [[a.action, a.type, a.control, a.owner or "—", a.due_date or "—", a.verification or "—", a.status] for a in case.corrective_actions], st))
    else:
        flow.append(_p("No corrective actions recorded.", st["Muted"]))

    # 10 competency
    section("10. Competency-gap matrix")
    if case.competency:
        flow.append(_table(["Role", "Competency", "Status", "Record", "Notes"],
                           [[cp.role, cp.competency, cp.status, cp.evidence or "—", cp.notes or "—"] for cp in case.competency], st))
    else:
        flow.append(_p("No competency assessment recorded.", st["Muted"]))

    # 11 scenarios
    section("11. Candidate scenarios tested")
    if case.scenarios:
        for s in case.scenarios:
            flow.append(_p(f"<b>[{s.plausibility}] {s.name}</b> — {s.description}", st["Cell"]))
            if s.supports:
                flow.append(_p(f"Supports: {s.supports}", st["Muted"]))
            if s.contradicts:
                flow.append(_p(f"Contradicts: {s.contradicts}", st["Muted"]))
    else:
        flow.append(_p("No candidate scenarios recorded.", st["Muted"]))

    # 12 missing-evidence
    from .agent import EVIDENCE_CATEGORIES

    have = set(case.evidence_available or [])
    missing = [(label, collect) for key, label, collect in EVIDENCE_CATEGORIES if key not in have]
    section("12. Missing-evidence register")
    if missing:
        flow.append(_table(["Missing category", "Action to collect"], [[label, collect] for label, collect in missing], st))
    else:
        flow.append(_p("All standard evidence categories marked available.", st["Muted"]))

    flow.append(HRFlowable(width="100%", color=LINE, spaceBefore=10, spaceAfter=4))
    flow.append(_p("Generated by the Incident Investigation Agent. Decision-support only — not a certified forensic determination.", st["Muted"]))

    doc.build(flow)
    return buf.getvalue()
