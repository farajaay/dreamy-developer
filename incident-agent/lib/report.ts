/**
 * Builds a downloadable investigation report from a saved Case — bundling the
 * intake, evidence register, physics calculations and the AI analysis into a
 * single document. Produces Markdown and a self-contained, printable HTML
 * (browser Print → "Save as PDF").
 */

import type { Case, CaseIntake } from "@/lib/api";
import { EVIDENCE_CHECKLIST } from "@/lib/intake";

function missingCategories(c: Case) {
  const have = new Set(c.evidence_available || []);
  return EVIDENCE_CHECKLIST.filter((e) => !have.has(e.key));
}

const INTAKE_ROWS: { key: keyof CaseIntake; label: string }[] = [
  { key: "datetime", label: "Date / time" },
  { key: "location", label: "Location" },
  { key: "activity", label: "Activity" },
  { key: "people_involved", label: "People involved" },
  { key: "severity", label: "Actual severity" },
  { key: "potential_severity", label: "Potential severity" },
  { key: "energy_sources", label: "Energy sources" },
  { key: "equipment", label: "Equipment / materials" },
  { key: "environment", label: "Environment" },
  { key: "immediate_actions", label: "Immediate actions" },
  { key: "operational_status", label: "Operational status" },
];

type ResultRow = { label: string; value: string; unit: string };

function val(s: string | undefined): string {
  return s && s.trim() ? s.trim() : "—";
}

// --------------------------------------------------------------------------- //
// Markdown
// --------------------------------------------------------------------------- //

export function reportMarkdown(c: Case): string {
  const date = new Date().toISOString().slice(0, 10);
  const title = c.intake.title || c.title;
  const out: string[] = [
    `# Investigation Report — ${title}`,
    "",
    `> **Decision-support material.** Generated ${date}. Must be reviewed by qualified human investigators, engineers and site leadership before any formal use. No blame is assigned.`,
    "",
    `**Case ID:** ${c.id}  ·  **Created:** ${c.created_at?.slice(0, 10) || "—"}  ·  **Updated:** ${c.updated_at?.slice(0, 10) || "—"}`,
    "",
    "## 1. Incident overview",
    ...INTAKE_ROWS.map((r) => `- **${r.label}:** ${val(c.intake[r.key])}`),
    "",
    "## 2. Narrative",
    val(c.intake.narrative),
    "",
    "## 3. Timeline (event & causal factor sequence)",
  ];

  if (c.timeline?.length) {
    out.push("| Time | Type | Confidence | Event | Actor | Source |", "|---|---|---|---|---|---|");
    for (const e of c.timeline) {
      out.push(`| ${e.time || "?"} | ${e.type} | ${e.confidence} | ${e.title} | ${e.actor || "—"} | ${e.source || "—"} |`);
    }
  } else {
    out.push("_No timeline built._");
  }
  out.push("", "## 4. Evidence register");

  if (c.evidence.length) {
    out.push("| Classification | Item | Description | File |", "|---|---|---|---|");
    for (const e of c.evidence) {
      const file = e.file_url ? `[link](${e.file_url})` : "—";
      out.push(`| ${e.classification} | ${e.label} | ${e.description || "—"} | ${file} |`);
    }
  } else {
    out.push("_No evidence recorded._");
  }
  out.push("");

  out.push("## 5. Physics calculations");
  if (c.calculations.length) {
    for (const calc of c.calculations) {
      const r = calc.result as {
        objective?: string;
        result?: ResultRow[];
        interpretation?: string;
        uncertainty?: string;
        specialistValidation?: string;
      };
      out.push(`### ${calc.title || calc.calculator_id}`);
      if (r.objective) out.push(`*${r.objective}*`, "");
      const ins = Object.entries(calc.inputs).map(([k, v]) => `${k} = ${v}`).join(", ");
      if (ins) out.push(`- **Inputs:** ${ins}`);
      for (const res of r.result || []) {
        out.push(`- **${res.label}:** ${res.value} ${res.unit}`.trimEnd());
      }
      if (r.interpretation) out.push(`- **Interpretation:** ${r.interpretation}`);
      if (r.uncertainty) out.push(`- **Uncertainty:** ${r.uncertainty}`);
      if (r.specialistValidation) out.push(`- ⚠ **Specialist validation:** ${r.specialistValidation}`);
      out.push("");
    }
  } else {
    out.push("_No calculations performed._", "");
  }

  out.push("## 6. AI investigation analysis");
  out.push(c.analysis?.trim() || "_No analysis run yet._");
  out.push("");

  out.push("## 7. Findings & causal factors");
  if (c.findings?.length) {
    out.push("| Level | Category | Finding |", "|---|---|---|");
    for (const f of c.findings) out.push(`| ${f.level} | ${f.category || "—"} | ${f.description} |`);
  } else {
    out.push("_No findings recorded._");
  }
  out.push("");

  out.push("## 8. Root-cause analysis");
  if (c.five_whys?.length) {
    for (const w of c.five_whys) out.push(`- **5-Why — ${w.problem}:** ${w.whys?.length ? w.whys.join(" → ") : "_(no chain)_"}`);
  }
  if (c.barriers?.length) {
    out.push("", "| Hazard | Barrier | Type | Status | Notes |", "|---|---|---|---|---|");
    for (const b of c.barriers) out.push(`| ${b.hazard} | ${b.barrier} | ${b.type} | ${b.status} | ${b.notes || "—"} |`);
  }
  if (!c.five_whys?.length && !c.barriers?.length) out.push("_No structured RCA recorded._");
  out.push("");

  out.push("## 9. Corrective & preventive action plan");
  if (c.corrective_actions?.length) {
    out.push("| Action | Type | Control | Owner | Due | Verification | Status |", "|---|---|---|---|---|---|---|");
    for (const a of c.corrective_actions) {
      out.push(`| ${a.action} | ${a.type} | ${a.control} | ${a.owner || "—"} | ${a.due_date || "—"} | ${a.verification || "—"} | ${a.status} |`);
    }
  } else {
    out.push("_No corrective actions recorded._");
  }
  out.push("");
  out.push("## 10. Competency-gap matrix");
  if (c.competency?.length) {
    out.push("| Role | Competency | Status | Record | Notes |", "|---|---|---|---|---|");
    for (const cp of c.competency) out.push(`| ${cp.role} | ${cp.competency} | ${cp.status} | ${cp.evidence || "—"} | ${cp.notes || "—"} |`);
  } else {
    out.push("_No competency assessment recorded._");
  }

  out.push("");
  out.push("## 11. Candidate scenarios tested");
  if (c.scenarios?.length) {
    for (const s of c.scenarios) {
      out.push(`### [${s.plausibility}] ${s.name}`);
      if (s.description) out.push(s.description);
      if (s.supports) out.push(`- **Supports:** ${s.supports}`);
      if (s.contradicts) out.push(`- **Contradicts:** ${s.contradicts}`);
      out.push("");
    }
  } else {
    out.push("_No candidate scenarios recorded._");
  }

  out.push("");
  out.push("## 12. Missing-evidence register");
  const missing = missingCategories(c);
  if (missing.length) {
    out.push("| Missing category | Action to collect |", "|---|---|");
    for (const m of missing) out.push(`| ${m.label} | ${m.collectIfMissing} |`);
  } else {
    out.push("_All standard evidence categories marked available._");
  }

  out.push("", "---", "_Generated by the Incident Investigation Agent. Decision-support only — not a certified forensic determination._");
  return out.join("\n");
}

// --------------------------------------------------------------------------- //
// HTML (self-contained, printable)
// --------------------------------------------------------------------------- //

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function reportHtml(c: Case): string {
  const date = new Date().toISOString().slice(0, 10);
  const title = c.intake.title || c.title;

  const intakeRows = INTAKE_ROWS.map(
    (r) => `<tr><th>${r.label}</th><td>${esc(val(c.intake[r.key]))}</td></tr>`
  ).join("");

  const timelineRows = c.timeline?.length
    ? c.timeline
        .map((e) => `<tr><td class="mono">${esc(e.time || "?")}</td><td><span class="tag">${esc(e.type)}</span></td><td>${esc(e.confidence)}</td><td>${esc(e.title)}</td><td>${esc(e.actor || "—")}</td><td>${esc(e.source || "—")}</td></tr>`)
        .join("")
    : `<tr><td colspan="6" class="muted">No timeline built.</td></tr>`;

  const evidenceRows = c.evidence.length
    ? c.evidence
        .map((e) => {
          const file = e.file_url
            ? (/\.(png|jpe?g|gif|webp|avif)$/i.test(e.file_url)
                ? `<a href="${e.file_url}"><img src="${e.file_url}" alt="" /></a>`
                : `<a href="${e.file_url}">file</a>`)
            : "—";
          return `<tr><td><span class="tag">${esc(e.classification)}</span></td><td>${esc(e.label)}</td><td>${esc(e.description || "—")}</td><td>${file}</td></tr>`;
        })
        .join("")
    : `<tr><td colspan="4" class="muted">No evidence recorded.</td></tr>`;

  const calcsHtml = c.calculations.length
    ? c.calculations
        .map((calc) => {
          const r = calc.result as {
            objective?: string;
            result?: ResultRow[];
            interpretation?: string;
            specialistValidation?: string;
          };
          const results = (r.result || [])
            .map((res) => `<span class="metric"><b>${esc(res.value)} ${esc(res.unit)}</b> ${esc(res.label)}</span>`)
            .join("");
          const ins = Object.entries(calc.inputs).map(([k, v]) => `${esc(k)} = ${v}`).join(", ");
          return `<div class="calc">
            <h3>${esc(calc.title || calc.calculator_id)}</h3>
            ${r.objective ? `<p class="muted">${esc(r.objective)}</p>` : ""}
            ${ins ? `<p class="inputs"><b>Inputs:</b> ${ins}</p>` : ""}
            <div class="metrics">${results}</div>
            ${r.interpretation ? `<p>${esc(r.interpretation)}</p>` : ""}
            ${r.specialistValidation ? `<p class="warn">⚠ Specialist validation: ${esc(r.specialistValidation)}</p>` : ""}
          </div>`;
        })
        .join("")
    : `<p class="muted">No calculations performed.</p>`;

  const findingsRows = c.findings?.length
    ? c.findings.map((f) => `<tr><td><span class="tag">${esc(f.level)}</span></td><td>${esc(f.category || "—")}</td><td>${esc(f.description)}</td></tr>`).join("")
    : `<tr><td colspan="3" class="muted">No findings recorded.</td></tr>`;

  const whyList = c.five_whys?.length
    ? `<ul>${c.five_whys.map((w) => `<li><b>${esc(w.problem)}:</b> ${w.whys?.length ? esc(w.whys.join(" → ")) : "<span class='muted'>(no chain)</span>"}</li>`).join("")}</ul>`
    : "";
  const barrierRows = c.barriers?.length
    ? c.barriers.map((b) => `<tr><td>${esc(b.hazard)}</td><td>${esc(b.barrier)}</td><td>${esc(b.type)}</td><td><span class="tag">${esc(b.status)}</span></td><td>${esc(b.notes || "—")}</td></tr>`).join("")
    : "";
  const rcaHtml =
    (whyList || barrierRows)
      ? `${whyList}${barrierRows ? `<table class="reg"><tr><th>Hazard</th><th>Barrier</th><th>Type</th><th>Status</th><th>Notes</th></tr>${barrierRows}</table>` : ""}`
      : `<p class="muted">No structured RCA recorded.</p>`;

  const scenarioHtml = c.scenarios?.length
    ? c.scenarios
        .map((s) => `<div class="calc"><h3><span class="tag">${esc(s.plausibility)}</span> ${esc(s.name)}</h3>${s.description ? `<p>${esc(s.description)}</p>` : ""}${s.supports ? `<p><b>Supports:</b> ${esc(s.supports)}</p>` : ""}${s.contradicts ? `<p class="warn"><b>Contradicts:</b> ${esc(s.contradicts)}</p>` : ""}</div>`)
        .join("")
    : `<p class="muted">No candidate scenarios recorded.</p>`;

  const competencyRows = c.competency?.length
    ? c.competency.map((cp) => `<tr><td>${esc(cp.role)}</td><td>${esc(cp.competency)}</td><td><span class="tag">${esc(cp.status)}</span></td><td>${esc(cp.evidence || "—")}</td><td>${esc(cp.notes || "—")}</td></tr>`).join("")
    : `<tr><td colspan="5" class="muted">No competency assessment recorded.</td></tr>`;

  const actionRows = c.corrective_actions?.length
    ? c.corrective_actions
        .map((a) => `<tr><td>${esc(a.action)}</td><td>${esc(a.type)}</td><td>${esc(a.control)}</td><td>${esc(a.owner || "—")}</td><td>${esc(a.due_date || "—")}</td><td>${esc(a.verification || "—")}</td><td><span class="tag">${esc(a.status)}</span></td></tr>`)
        .join("")
    : `<tr><td colspan="7" class="muted">No corrective actions recorded.</td></tr>`;

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Investigation Report — ${esc(title)}</title>
<style>
  :root { --ink:#0f172a; --amber:#b45309; --line:#e2e8f0; --muted:#64748b; }
  * { box-sizing: border-box; }
  body { font: 15px/1.6 -apple-system, system-ui, "Segoe UI", sans-serif; color: var(--ink); max-width: 900px; margin: 0 auto; padding: 40px 24px; }
  h1 { font-size: 28px; margin: 0 0 4px; }
  h2 { font-size: 19px; margin: 32px 0 10px; border-bottom: 2px solid var(--amber); padding-bottom: 4px; }
  h3 { font-size: 16px; margin: 0 0 4px; }
  .disclaimer { background: #fff7ed; border: 1px solid #fed7aa; border-radius: 8px; padding: 10px 14px; font-size: 13px; color: #7c2d12; }
  .meta { color: var(--muted); font-size: 13px; margin: 8px 0 0; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 14px; }
  th, td { text-align: left; padding: 6px 10px; border: 1px solid var(--line); vertical-align: top; }
  th { background: #f8fafc; width: 180px; font-weight: 600; }
  .reg th { width: auto; }
  .tag { background: #ecfeff; color: #0e7490; border-radius: 4px; padding: 1px 6px; font-size: 12px; font-weight: 600; }
  .calc { border: 1px solid var(--line); border-radius: 8px; padding: 12px 14px; margin: 10px 0; }
  .metrics { display: flex; flex-wrap: wrap; gap: 8px; margin: 6px 0; }
  .metric { background: #fff7ed; border: 1px solid #fed7aa; border-radius: 6px; padding: 4px 10px; font-size: 13px; }
  .inputs { font-size: 13px; color: var(--muted); }
  .muted { color: var(--muted); }
  .warn { color: #b91c1c; font-size: 13px; }
  .analysis { white-space: pre-wrap; background: #f8fafc; border: 1px solid var(--line); border-radius: 8px; padding: 14px; font-size: 14px; }
  img { max-width: 140px; max-height: 100px; border: 1px solid var(--line); border-radius: 4px; }
  footer { margin-top: 40px; color: var(--muted); font-size: 12px; border-top: 1px solid var(--line); padding-top: 12px; }
  @media print { body { padding: 0; } .calc, .analysis { break-inside: avoid; } }
</style></head>
<body>
  <h1>Investigation Report — ${esc(title)}</h1>
  <p class="meta">Case ${esc(c.id)} · created ${esc(c.created_at?.slice(0, 10) || "—")} · updated ${esc(c.updated_at?.slice(0, 10) || "—")} · generated ${date}</p>
  <p class="disclaimer"><b>Decision-support material.</b> Must be reviewed by qualified human investigators, engineers and site leadership before any formal use. No blame is assigned; no legal/disciplinary determination is made.</p>

  <h2>1. Incident overview</h2>
  <table>${intakeRows}</table>

  <h2>2. Narrative</h2>
  <p>${esc(val(c.intake.narrative)).replace(/\n/g, "<br/>")}</p>

  <h2>3. Timeline (event &amp; causal factor sequence)</h2>
  <table class="reg"><tr><th>Time</th><th>Type</th><th>Confidence</th><th>Event</th><th>Actor</th><th>Source</th></tr>${timelineRows}</table>

  <h2>4. Evidence register</h2>
  <table class="reg"><tr><th>Classification</th><th>Item</th><th>Description</th><th>File</th></tr>${evidenceRows}</table>

  <h2>5. Physics calculations</h2>
  ${calcsHtml}

  <h2>6. AI investigation analysis</h2>
  <div class="analysis">${esc(c.analysis?.trim() || "No analysis run yet.")}</div>

  <h2>7. Findings &amp; causal factors</h2>
  <table class="reg"><tr><th>Level</th><th>Category</th><th>Finding</th></tr>${findingsRows}</table>

  <h2>8. Root-cause analysis</h2>
  ${rcaHtml}

  <h2>9. Corrective &amp; preventive action plan</h2>
  <table class="reg"><tr><th>Action</th><th>Type</th><th>Control</th><th>Owner</th><th>Due</th><th>Verification</th><th>Status</th></tr>${actionRows}</table>

  <h2>10. Competency-gap matrix</h2>
  <table class="reg"><tr><th>Role</th><th>Competency</th><th>Status</th><th>Record</th><th>Notes</th></tr>${competencyRows}</table>

  <h2>11. Candidate scenarios tested</h2>
  ${scenarioHtml}

  <h2>12. Missing-evidence register</h2>
  <table class="reg"><tr><th>Missing category</th><th>Action to collect</th></tr>${
    missingCategories(c).length
      ? missingCategories(c).map((m) => `<tr><td>${esc(m.label)}</td><td>${esc(m.collectIfMissing)}</td></tr>`).join("")
      : `<tr><td colspan="2" class="muted">All standard evidence categories marked available.</td></tr>`
  }</table>

  <footer>Generated by the Incident Investigation Agent. Decision-support only — not a certified forensic determination. Use your browser's Print dialog to save as PDF.</footer>
</body></html>`;
}
