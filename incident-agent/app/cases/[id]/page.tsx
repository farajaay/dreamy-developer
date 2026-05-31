"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  api,
  API_BASE,
  uploadEvidenceWithProgress,
  type Case,
  type EvidenceItem,
  type TimelineEvent,
  type Finding,
  type FiveWhy,
  type Barrier,
  type Scenario,
  type CompetencyItem,
  type CorrectiveAction,
  type Health,
} from "@/lib/api";
import { reportMarkdown, reportHtml } from "@/lib/report";
import { downloadText, openHtmlInNewTab } from "@/lib/download";
import { PhysicsCard } from "@/components/PhysicsCard";
import { SceneViewer } from "@/components/SceneViewer";
import type { CalcResult, Trajectory } from "@/lib/physics";
import { EVIDENCE_CHECKLIST } from "@/lib/intake";

const IMAGE_RE = /\.(png|jpe?g|gif|webp|avif|bmp)$/i;

interface CalcField { key: string; label: string; unit: string; default: number }
interface CalcDef { id: string; title: string; category: string; fields: CalcField[] }

const CLASSES = ["Direct", "Indirect", "Witness", "Digital", "Physical", "Procedural", "Missing/weak"];

const INTAKE_FIELDS: { key: keyof Case["intake"]; label: string; long?: boolean }[] = [
  { key: "datetime", label: "Date & time" },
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
  { key: "narrative", label: "Narrative", long: true },
];

export default function CaseWorkspace() {
  const { id } = useParams<{ id: string }>();
  const [c, setC] = useState<Case | null>(null);
  const [calcs, setCalcs] = useState<CalcDef[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [question, setQuestion] = useState("");

  const load = useCallback(async () => {
    try {
      setC(await api.getCase(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load case.");
    }
  }, [id]);

  useEffect(() => {
    load();
    fetch(`${API_BASE}/physics/calculators`)
      .then((r) => r.json())
      .then(setCalcs)
      .catch(() => setCalcs([]));
    api.health().then(setHealth).catch(() => setHealth(null));
  }, [load]);

  function setIntake<K extends keyof Case["intake"]>(key: K, value: string) {
    setC((prev) => (prev ? { ...prev, intake: { ...prev.intake, [key]: value } } : prev));
  }

  async function saveIntake() {
    if (!c) return;
    setSaving(true);
    try {
      const updated = await api.updateCase(c.id, { title: c.intake.title || c.title, intake: c.intake });
      setC(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function analyze() {
    if (!c) return;
    setAnalyzing(true);
    try {
      setC(await api.analyze(c.id, question));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analyze failed.");
    } finally {
      setAnalyzing(false);
    }
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <p className="rounded-lg border border-[color:var(--color-red)]/40 bg-[color:var(--color-red)]/10 px-4 py-3 text-sm text-[color:var(--color-red)]">{error}</p>
        <Link href="/cases" className="mono mt-4 inline-block text-sm text-[color:var(--color-amber)]">← back to cases</Link>
      </div>
    );
  }
  if (!c) return <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-[color:var(--color-dim)]">Loading…</div>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link href="/cases" className="mono text-xs text-[color:var(--color-amber)]">← cases</Link>
      <input
        value={c.intake.title || c.title}
        onChange={(e) => setIntake("title", e.target.value)}
        onBlur={saveIntake}
        className="mt-2 w-full bg-transparent text-3xl font-semibold tracking-tight focus:outline-none"
      />
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="mono text-[11px] text-[color:var(--color-dim)]">{c.id} · updated {new Date(c.updated_at).toLocaleString()}</p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow">Export report</span>
          <button onClick={() => window.open(`${API_BASE}/cases/${c.id}/report.pdf`, "_blank")}
            className="rounded-md bg-[color:var(--color-amber)] px-3 py-1 text-xs font-medium text-[color:var(--color-bg)] hover:bg-[color:var(--color-amber-soft)]"
            title="Server-generated PDF of the saved case">
            PDF
          </button>
          <button onClick={() => openHtmlInNewTab(reportHtml(c))}
            className="rounded-md border border-[color:var(--color-line-strong)] px-3 py-1 text-xs hover:border-[color:var(--color-amber)]"
            title="Print-to-PDF from the live (unsaved) view">
            Printable HTML
          </button>
          <button onClick={() => downloadText(`report-${c.id}.html`, reportHtml(c), "text/html")}
            className="rounded-md border border-[color:var(--color-line-strong)] px-3 py-1 text-xs hover:border-[color:var(--color-amber)]">
            .html
          </button>
          <button onClick={() => downloadText(`report-${c.id}.md`, reportMarkdown(c), "text/markdown")}
            className="rounded-md border border-[color:var(--color-line-strong)] px-3 py-1 text-xs hover:border-[color:var(--color-amber)]">
            .md
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* left column: intake + analysis */}
        <div className="space-y-6">
          <section className="panel p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="eyebrow">Intake</h2>
              <button onClick={saveIntake} disabled={saving} className="rounded-md border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)] disabled:opacity-50">
                {saving ? "Saving…" : "Save intake"}
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {INTAKE_FIELDS.map((f) => (
                <label key={f.key} className={f.long ? "sm:col-span-2" : ""}>
                  <span className="mb-1 block text-xs text-[color:var(--color-muted)]">{f.label}</span>
                  {f.long ? (
                    <textarea rows={4} value={c.intake[f.key]} onChange={(e) => setIntake(f.key, e.target.value)}
                      className="w-full resize-y rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-3 py-2 text-sm focus:border-[color:var(--color-amber)] focus:outline-none" />
                  ) : (
                    <input value={c.intake[f.key]} onChange={(e) => setIntake(f.key, e.target.value)}
                      className="w-full rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-3 py-2 text-sm focus:border-[color:var(--color-amber)] focus:outline-none" />
                  )}
                </label>
              ))}
            </div>
          </section>

          <TimelinePanel caseData={c} onUpdated={setC} />

          <section className="panel p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="eyebrow">AI agent analysis</h2>
              <button onClick={analyze} disabled={analyzing}
                className="rounded-lg bg-[color:var(--color-amber)] px-4 py-1.5 text-sm font-medium text-[color:var(--color-bg)] hover:bg-[color:var(--color-amber-soft)] disabled:opacity-50">
                {analyzing ? "Analysing…" : c.analysis ? "Re-run analysis" : "Run analysis"}
              </button>
            </div>
            <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Optional question for the agent…"
              className="mb-3 w-full rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-3 py-2 text-sm focus:border-[color:var(--color-amber)] focus:outline-none" />
            {c.analysis ? (
              <div className="whitespace-pre-wrap rounded-lg border border-[color:var(--color-line)] bg-[color:var(--color-bg)] p-4 text-sm leading-relaxed text-[color:var(--color-fg)]">
                {c.analysis}
              </div>
            ) : (
              <p className="text-sm text-[color:var(--color-muted)]">
                Fill in intake, attach calculations and evidence, then run the agent. It reads the saved case and
                responds in the standard 11-section structure.
              </p>
            )}
          </section>
        </div>

        {/* right column: calculations + evidence */}
        <div className="space-y-6">
          <CalculationsPanel caseData={c} calcs={calcs} onAdded={setC} />
          <EvidencePanel caseData={c} storageConfigured={!!health?.storage_configured} onUpdated={setC} />
          <EvidenceChecklistPanel caseData={c} onUpdated={setC} />
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <FindingsPanel caseData={c} onUpdated={setC} />
        <ActionsPanel caseData={c} onUpdated={setC} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <FiveWhyPanel caseData={c} onUpdated={setC} />
        <BarrierPanel caseData={c} onUpdated={setC} />
      </div>

      <div className="mt-6">
        <ScenarioPanel caseData={c} onUpdated={setC} />
      </div>

      <div className="mt-6">
        <CompetencyPanel caseData={c} onUpdated={setC} />
      </div>
    </div>
  );
}

function CalculationsPanel({ caseData, calcs, onAdded }: { caseData: Case; calcs: CalcDef[]; onAdded: (c: Case) => void }) {
  const [activeId, setActiveId] = useState("");
  const active = useMemo(() => calcs.find((c) => c.id === activeId) || calcs[0], [calcs, activeId]);
  const [inputs, setInputs] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);

  useEffect(() => {
    if (active) setInputs(Object.fromEntries(active.fields.map((f) => [f.key, f.default])));
  }, [active]);

  async function attach() {
    if (!active) return;
    setBusy(true);
    try {
      onAdded(await api.addCalculation(caseData.id, active.id, inputs));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel p-5">
      <h2 className="eyebrow mb-3">Calculations ({caseData.calculations.length})</h2>
      <div className="space-y-2">
        {caseData.calculations.map((calc, i) => {
          const result = calc.result as unknown as CalcResult;
          const top = result?.result?.[0];
          const traj = result?.trajectory as Trajectory | undefined;
          const open = expanded === i;
          return (
            <div key={i} className="rounded-lg border border-[color:var(--color-line)] text-xs">
              <button
                onClick={() => setExpanded(open ? null : i)}
                className="flex w-full items-center justify-between gap-2 p-2 text-left"
              >
                <span>
                  <span className="font-medium">{calc.title}</span>
                  {top && <span className="mono ml-2 text-[color:var(--color-amber-soft)]">{top.value} {top.unit}</span>}
                </span>
                <span className="text-[color:var(--color-dim)]">{open ? "▾" : "▸"}</span>
              </button>
              {open && result && (
                <div className="border-t border-[color:var(--color-line)] p-3">
                  {traj && traj.points?.length > 1 && (
                    <div className="mb-3">
                      <div className="eyebrow mb-1.5">3D reconstruction — {traj.label}</div>
                      <SceneViewer trajectory={traj} />
                    </div>
                  )}
                  <PhysicsCard result={result} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {calcs.length > 0 && active && (
        <div className="mt-4 border-t border-[color:var(--color-line)] pt-4">
          <select value={active.id} onChange={(e) => setActiveId(e.target.value)}
            className="mb-3 w-full rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none">
            {calcs.map((c) => <option key={c.id} value={c.id} className="bg-[color:var(--color-panel)]">{c.title}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            {active.fields.map((f) => (
              <label key={f.key} className="text-[11px] text-[color:var(--color-muted)]">
                {f.label} [{f.unit}]
                <input type="number" value={inputs[f.key] ?? f.default}
                  onChange={(e) => setInputs((v) => ({ ...v, [f.key]: Number(e.target.value) }))}
                  className="mt-0.5 w-full rounded border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1 text-xs focus:border-[color:var(--color-amber)] focus:outline-none" />
              </label>
            ))}
          </div>
          <button onClick={attach} disabled={busy}
            className="mt-3 w-full rounded-lg border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)] disabled:opacity-50">
            {busy ? "Computing…" : "+ Compute & attach"}
          </button>
        </div>
      )}
    </section>
  );
}

interface UploadJob {
  name: string;
  progress: number; // 0..1
  status: "queued" | "uploading" | "done" | "error";
  error?: string;
}

function EvidencePanel({
  caseData,
  storageConfigured,
  onUpdated,
}: {
  caseData: Case;
  storageConfigured: boolean;
  onUpdated: (c: Case) => void;
}) {
  const evidence = caseData.evidence;
  const [label, setLabel] = useState("");
  const [classification, setClassification] = useState("Physical");
  const [description, setDescription] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function addNote() {
    if (!note.trim()) return;
    setErr(null);
    try {
      const item: EvidenceItem = { label: note.trim(), classification, description: description.trim() };
      onUpdated(await api.updateCase(caseData.id, { evidence: [...evidence, item] }));
      setNote("");
      setDescription("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Add failed.");
    }
  }

  async function uploadFiles(files: File[]) {
    if (files.length === 0 || uploading) return;
    setErr(null);
    setUploading(true);
    setJobs(files.map((f) => ({ name: f.name, progress: 0, status: "queued" })));

    // Sequential — each upload reads-appends-saves the case server-side.
    for (let i = 0; i < files.length; i++) {
      setJobs((js) => js.map((j, idx) => (idx === i ? { ...j, status: "uploading" } : j)));
      try {
        const updated = await uploadEvidenceWithProgress(
          caseData.id,
          { label: label.trim() ? `${label.trim()} — ${files[i].name}` : files[i].name, classification, description: description.trim(), file: files[i] },
          (frac) => setJobs((js) => js.map((j, idx) => (idx === i ? { ...j, progress: frac } : j))),
        );
        onUpdated(updated);
        setJobs((js) => js.map((j, idx) => (idx === i ? { ...j, status: "done", progress: 1 } : j)));
      } catch (e) {
        setJobs((js) => js.map((j, idx) => (idx === i ? { ...j, status: "error", error: e instanceof Error ? e.message : "failed" } : j)));
      }
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    uploadFiles(Array.from(e.dataTransfer.files));
  }

  async function remove(idx: number) {
    onUpdated(await api.updateCase(caseData.id, { evidence: evidence.filter((_, i) => i !== idx) }));
  }

  return (
    <section className="panel p-5">
      <h2 className="eyebrow mb-3">Evidence register ({evidence.length})</h2>
      <div className="space-y-2">
        {evidence.map((e, i) => (
          <div key={i} className="flex items-start justify-between gap-2 rounded-lg border border-[color:var(--color-line)] p-2 text-xs">
            <div className="min-w-0">
              <span className="mono rounded bg-[color:var(--color-panel-2)] px-1.5 py-0.5 text-[10px] text-[color:var(--color-cyan)]">{e.classification}</span>{" "}
              <span className="font-medium break-words">{e.label}</span>
              {e.description && <div className="text-[color:var(--color-muted)]">{e.description}</div>}
              <EvidenceFile item={e} />
            </div>
            <button onClick={() => remove(i)} className="shrink-0 text-[color:var(--color-dim)] hover:text-[color:var(--color-red)]">✕</button>
          </div>
        ))}
      </div>

      <div className="mt-4 space-y-3 border-t border-[color:var(--color-line)] pt-4">
        <div className="flex gap-2">
          <select value={classification} onChange={(e) => setClassification(e.target.value)}
            className="rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none">
            {CLASSES.map((c) => <option key={c} value={c} className="bg-[color:var(--color-panel)]">{c}</option>)}
          </select>
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (applies to additions)"
            className="flex-1 rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none" />
        </div>

        {/* metadata-only note */}
        <div className="flex gap-2">
          <input value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addNote()}
            placeholder="Add a non-file item (e.g. witness account)…"
            className="flex-1 rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none" />
          <button onClick={addNote} className="shrink-0 rounded-lg border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)]">+ note</button>
        </div>

        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Optional label prefix for uploaded files"
          className="w-full rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none" />

        {/* drag-and-drop zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`cursor-pointer rounded-lg border border-dashed px-3 py-5 text-center text-xs transition-colors ${
            dragging ? "border-[color:var(--color-amber)] bg-[color:var(--color-amber)]/10" : "border-[color:var(--color-line-strong)] hover:border-[color:var(--color-amber)]"
          }`}
        >
          <span className="text-[color:var(--color-muted)]">
            {uploading ? "Uploading…" : <>Drag &amp; drop evidence files here, or <span className="text-[color:var(--color-amber)]">browse</span> — multiple allowed</>}
          </span>
          <input ref={fileInputRef} type="file" multiple hidden
            onChange={(e) => uploadFiles(Array.from(e.target.files ?? []))} />
        </div>

        {!storageConfigured && (
          <p className="text-[10px] text-[color:var(--color-yellow)]">
            File storage isn&apos;t configured — set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (and an &quot;evidence&quot; bucket) on the backend. Uploads will return an error until then.
          </p>
        )}
        {err && <p className="text-[10px] text-[color:var(--color-red)]">{err}</p>}

        {jobs.length > 0 && (
          <ul className="space-y-1.5">
            {jobs.map((j, i) => (
              <li key={i} className="text-[10px]">
                <div className="flex justify-between">
                  <span className="truncate text-[color:var(--color-muted)]">{j.name}</span>
                  <span className={
                    j.status === "done" ? "text-[color:var(--color-green)]" :
                    j.status === "error" ? "text-[color:var(--color-red)]" : "text-[color:var(--color-dim)]"
                  }>
                    {j.status === "error" ? j.error : j.status === "done" ? "done" : `${Math.round(j.progress * 100)}%`}
                  </span>
                </div>
                <div className="mt-0.5 h-1 overflow-hidden rounded bg-[color:var(--color-panel-2)]">
                  <div
                    className={`h-full ${j.status === "error" ? "bg-[color:var(--color-red)]" : "bg-[color:var(--color-amber)]"}`}
                    style={{ width: `${j.status === "error" ? 100 : Math.round(j.progress * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

const LEVELS = ["Immediate", "Underlying", "Root"];
const ATYPES = ["Corrective", "Preventive"];
const CONTROLS = ["Eliminate", "Substitute", "Engineering", "Administrative", "PPE"];
const STATUSES = ["Open", "In progress", "Done", "Verified"];

function FindingsPanel({ caseData, onUpdated }: { caseData: Case; onUpdated: (c: Case) => void }) {
  const findings = caseData.findings || [];
  const [description, setDescription] = useState("");
  const [level, setLevel] = useState("Root");
  const [category, setCategory] = useState("");

  async function add() {
    if (!description.trim()) return;
    const item: Finding = { description: description.trim(), level, category: category.trim() };
    onUpdated(await api.updateCase(caseData.id, { findings: [...findings, item] }));
    setDescription("");
    setCategory("");
  }
  async function remove(i: number) {
    onUpdated(await api.updateCase(caseData.id, { findings: findings.filter((_, idx) => idx !== i) }));
  }

  return (
    <section className="panel p-5">
      <h2 className="eyebrow mb-3">Findings &amp; causal factors ({findings.length})</h2>
      <div className="space-y-2">
        {findings.map((f, i) => (
          <div key={i} className="flex items-start justify-between gap-2 rounded-lg border border-[color:var(--color-line)] p-2 text-xs">
            <div>
              <span className="mono rounded bg-[color:var(--color-panel-2)] px-1.5 py-0.5 text-[10px] text-[color:var(--color-cyan)]">{f.level}</span>{" "}
              {f.category && <span className="text-[color:var(--color-dim)]">{f.category} · </span>}
              <span>{f.description}</span>
            </div>
            <button onClick={() => remove(i)} className="shrink-0 text-[color:var(--color-dim)] hover:text-[color:var(--color-red)]">✕</button>
          </div>
        ))}
      </div>
      <div className="mt-3 space-y-2 border-t border-[color:var(--color-line)] pt-3">
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Finding / causal factor…"
          className="w-full resize-y rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none" />
        <div className="flex gap-2">
          <select value={level} onChange={(e) => setLevel(e.target.value)} className="rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none">
            {LEVELS.map((l) => <option key={l} value={l} className="bg-[color:var(--color-panel)]">{l}</option>)}
          </select>
          <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category (e.g. Procedure, Competency)"
            className="flex-1 rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none" />
        </div>
        <button onClick={add} className="w-full rounded-lg border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)]">+ Add finding</button>
      </div>
    </section>
  );
}

function ActionsPanel({ caseData, onUpdated }: { caseData: Case; onUpdated: (c: Case) => void }) {
  const actions = caseData.corrective_actions || [];
  const [action, setAction] = useState("");
  const [type, setType] = useState("Corrective");
  const [control, setControl] = useState("Administrative");
  const [owner, setOwner] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [verification, setVerification] = useState("");

  async function add() {
    if (!action.trim()) return;
    const item: CorrectiveAction = {
      action: action.trim(), type, control, owner: owner.trim(), due_date: dueDate, verification: verification.trim(), status: "Open",
    };
    onUpdated(await api.updateCase(caseData.id, { corrective_actions: [...actions, item] }));
    setAction(""); setOwner(""); setDueDate(""); setVerification("");
  }
  async function setStatus(i: number, status: string) {
    const next = actions.map((a, idx) => (idx === i ? { ...a, status } : a));
    onUpdated(await api.updateCase(caseData.id, { corrective_actions: next }));
  }
  async function remove(i: number) {
    onUpdated(await api.updateCase(caseData.id, { corrective_actions: actions.filter((_, idx) => idx !== i) }));
  }

  const field = "rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none";

  return (
    <section className="panel p-5">
      <h2 className="eyebrow mb-3">Corrective &amp; preventive actions ({actions.length})</h2>
      <div className="space-y-2">
        {actions.map((a, i) => (
          <div key={i} className="rounded-lg border border-[color:var(--color-line)] p-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <span className="font-medium">{a.action}</span>
              <button onClick={() => remove(i)} className="shrink-0 text-[color:var(--color-dim)] hover:text-[color:var(--color-red)]">✕</button>
            </div>
            <div className="mt-1 text-[10px] text-[color:var(--color-dim)]">
              {a.type} · {a.control}{a.owner && ` · ${a.owner}`}{a.due_date && ` · due ${a.due_date}`}
              {a.verification && <div>verify: {a.verification}</div>}
            </div>
            <select value={a.status} onChange={(e) => setStatus(i, e.target.value)} className={`mt-1.5 ${field}`}>
              {STATUSES.map((s) => <option key={s} value={s} className="bg-[color:var(--color-panel)]">{s}</option>)}
            </select>
          </div>
        ))}
      </div>
      <div className="mt-3 space-y-2 border-t border-[color:var(--color-line)] pt-3">
        <textarea rows={2} value={action} onChange={(e) => setAction(e.target.value)} placeholder="Action to prevent recurrence…"
          className={`w-full resize-y ${field}`} />
        <div className="grid grid-cols-2 gap-2">
          <select value={type} onChange={(e) => setType(e.target.value)} className={field}>
            {ATYPES.map((t) => <option key={t} value={t} className="bg-[color:var(--color-panel)]">{t}</option>)}
          </select>
          <select value={control} onChange={(e) => setControl(e.target.value)} className={field} title="Hierarchy of control">
            {CONTROLS.map((c) => <option key={c} value={c} className="bg-[color:var(--color-panel)]">{c}</option>)}
          </select>
          <input value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Owner" className={field} />
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={field} />
        </div>
        <input value={verification} onChange={(e) => setVerification(e.target.value)} placeholder="Verification method"
          className={`w-full ${field}`} />
        <button onClick={add} className="w-full rounded-lg border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)]">+ Add action</button>
      </div>
    </section>
  );
}

const TL_TYPES = ["Action", "Condition", "Event", "Barrier failure", "Cause", "Observation"];
const TL_CONF = ["Confirmed", "Probable", "Assumed"];
const TYPE_COLOR: Record<string, string> = {
  Action: "var(--color-cyan)",
  Condition: "var(--color-muted)",
  Event: "var(--color-amber)",
  "Barrier failure": "var(--color-red)",
  Cause: "#a78bfa",
  Observation: "var(--color-green)",
};

function TimelinePanel({ caseData, onUpdated }: { caseData: Case; onUpdated: (c: Case) => void }) {
  const timeline = caseData.timeline || [];
  const [time, setTime] = useState("");
  const [title, setTitle] = useState("");
  const [type, setType] = useState("Event");
  const [actor, setActor] = useState("");
  const [source, setSource] = useState("");
  const [confidence, setConfidence] = useState("Probable");

  async function save(next: TimelineEvent[]) {
    onUpdated(await api.updateCase(caseData.id, { timeline: next }));
  }
  async function add() {
    if (!title.trim()) return;
    const item: TimelineEvent = { time: time.trim(), title: title.trim(), type, actor: actor.trim(), source: source.trim(), confidence };
    await save([...timeline, item]);
    setTime(""); setTitle(""); setActor(""); setSource("");
  }
  async function remove(i: number) {
    await save(timeline.filter((_, idx) => idx !== i));
  }
  async function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= timeline.length) return;
    const next = [...timeline];
    [next[i], next[j]] = [next[j], next[i]];
    await save(next);
  }
  async function sortByTime() {
    await save([...timeline].sort((a, b) => (a.time || "").localeCompare(b.time || "", undefined, { numeric: true })));
  }

  const field = "rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none";

  return (
    <section className="panel p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="eyebrow">Timeline / event &amp; causal factors ({timeline.length})</h2>
        {timeline.length > 1 && (
          <button onClick={sortByTime} className="rounded-md border border-[color:var(--color-line-strong)] px-2 py-1 text-[10px] hover:border-[color:var(--color-amber)]">
            sort by time
          </button>
        )}
      </div>

      <ol className="relative space-y-2 border-l border-[color:var(--color-line)] pl-4">
        {timeline.map((e, i) => (
          <li key={i} className="relative">
            <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full" style={{ background: TYPE_COLOR[e.type] || "var(--color-amber)" }} />
            <div className="rounded-lg border border-[color:var(--color-line)] p-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="mono text-[color:var(--color-amber-soft)]">{e.time || "?"}</span>{" "}
                  <span className="mono rounded px-1.5 py-0.5 text-[10px]" style={{ color: TYPE_COLOR[e.type] || "var(--color-amber)", background: "var(--color-panel-2)" }}>{e.type}</span>{" "}
                  <span className="text-[10px] text-[color:var(--color-dim)]">{e.confidence}</span>
                  <div className="mt-0.5">{e.title}</div>
                  {(e.actor || e.source) && (
                    <div className="text-[10px] text-[color:var(--color-dim)]">
                      {e.actor && <>actor: {e.actor}</>}{e.actor && e.source && " · "}{e.source && <>source: {e.source}</>}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-center gap-0.5 text-[color:var(--color-dim)]">
                  <button onClick={() => move(i, -1)} className="hover:text-[color:var(--color-amber)]">▲</button>
                  <button onClick={() => move(i, 1)} className="hover:text-[color:var(--color-amber)]">▼</button>
                  <button onClick={() => remove(i)} className="hover:text-[color:var(--color-red)]">✕</button>
                </div>
              </div>
            </div>
          </li>
        ))}
        {timeline.length === 0 && <li className="text-xs text-[color:var(--color-muted)]">No events yet — reconstruct the sequence below.</li>}
      </ol>

      <div className="mt-3 space-y-2 border-t border-[color:var(--color-line)] pt-3">
        <div className="flex gap-2">
          <input value={time} onChange={(e) => setTime(e.target.value)} placeholder="Time (14:20 / ISO / T-2h)" className={`w-40 ${field}`} />
          <input value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="What happened" className={`flex-1 ${field}`} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select value={type} onChange={(e) => setType(e.target.value)} className={field}>
            {TL_TYPES.map((t) => <option key={t} value={t} className="bg-[color:var(--color-panel)]">{t}</option>)}
          </select>
          <select value={confidence} onChange={(e) => setConfidence(e.target.value)} className={field}>
            {TL_CONF.map((t) => <option key={t} value={t} className="bg-[color:var(--color-panel)]">{t}</option>)}
          </select>
          <input value={actor} onChange={(e) => setActor(e.target.value)} placeholder="Actor (optional)" className={field} />
          <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source (optional)" className={field} />
        </div>
        <button onClick={add} className="w-full rounded-lg border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)]">+ Add event</button>
      </div>
    </section>
  );
}

const BARRIER_TYPES = ["Prevention", "Mitigation"];
const BARRIER_STATUS = ["Intact", "Degraded", "Failed", "Missing"];

function FiveWhyPanel({ caseData, onUpdated }: { caseData: Case; onUpdated: (c: Case) => void }) {
  const chains = caseData.five_whys || [];
  const [problem, setProblem] = useState("");

  async function save(next: FiveWhy[]) {
    onUpdated(await api.updateCase(caseData.id, { five_whys: next }));
  }
  async function addChain() {
    if (!problem.trim()) return;
    await save([...chains, { problem: problem.trim(), whys: [] }]);
    setProblem("");
  }
  async function addWhy(i: number, why: string) {
    if (!why.trim()) return;
    await save(chains.map((c, idx) => (idx === i ? { ...c, whys: [...c.whys, why.trim()] } : c)));
  }
  async function removeWhy(ci: number, wi: number) {
    await save(chains.map((c, idx) => (idx === ci ? { ...c, whys: c.whys.filter((_, j) => j !== wi) } : c)));
  }
  async function removeChain(i: number) {
    await save(chains.filter((_, idx) => idx !== i));
  }

  const field = "rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none";

  return (
    <section className="panel p-5">
      <h2 className="eyebrow mb-3">5-Why chains ({chains.length})</h2>
      <div className="space-y-3">
        {chains.map((chain, ci) => (
          <div key={ci} className="rounded-lg border border-[color:var(--color-line)] p-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <span className="font-medium">{chain.problem}</span>
              <button onClick={() => removeChain(ci)} className="shrink-0 text-[color:var(--color-dim)] hover:text-[color:var(--color-red)]">✕</button>
            </div>
            <ol className="mt-1 space-y-0.5 pl-4">
              {chain.whys.map((w, wi) => (
                <li key={wi} className="flex items-start justify-between gap-2">
                  <span><span className="mono text-[color:var(--color-dim)]">why {wi + 1} →</span> {w}{wi === chain.whys.length - 1 && <span className="ml-1 mono text-[10px] text-[#a78bfa]">(candidate root)</span>}</span>
                  <button onClick={() => removeWhy(ci, wi)} className="shrink-0 text-[color:var(--color-dim)] hover:text-[color:var(--color-red)]">✕</button>
                </li>
              ))}
            </ol>
            <WhyAdder onAdd={(w) => addWhy(ci, w)} field={field} />
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2 border-t border-[color:var(--color-line)] pt-3">
        <input value={problem} onChange={(e) => setProblem(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addChain()} placeholder="Problem statement to drill into…" className={`flex-1 ${field}`} />
        <button onClick={addChain} className="shrink-0 rounded-lg border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)]">+ Chain</button>
      </div>
    </section>
  );
}

function WhyAdder({ onAdd, field }: { onAdd: (w: string) => void; field: string }) {
  const [v, setV] = useState("");
  return (
    <div className="mt-1.5 flex gap-2">
      <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { onAdd(v); setV(""); } }} placeholder="…why? (Enter)" className={`flex-1 ${field}`} />
      <button onClick={() => { onAdd(v); setV(""); }} className="shrink-0 rounded-lg border border-[color:var(--color-line-strong)] px-2 py-1 text-[11px] hover:border-[color:var(--color-amber)]">+ why</button>
    </div>
  );
}

function BarrierPanel({ caseData, onUpdated }: { caseData: Case; onUpdated: (c: Case) => void }) {
  const barriers = caseData.barriers || [];
  const [hazard, setHazard] = useState("");
  const [barrier, setBarrier] = useState("");
  const [type, setType] = useState("Prevention");
  const [status, setStatus] = useState("Failed");
  const [notes, setNotes] = useState("");

  async function save(next: Barrier[]) {
    onUpdated(await api.updateCase(caseData.id, { barriers: next }));
  }
  async function add() {
    if (!barrier.trim()) return;
    await save([...barriers, { hazard: hazard.trim(), barrier: barrier.trim(), type, status, notes: notes.trim() }]);
    setHazard(""); setBarrier(""); setNotes("");
  }
  async function setStatusAt(i: number, s: string) {
    await save(barriers.map((b, idx) => (idx === i ? { ...b, status: s } : b)));
  }
  async function remove(i: number) {
    await save(barriers.filter((_, idx) => idx !== i));
  }

  const STATUS_COLOR: Record<string, string> = { Intact: "var(--color-green)", Degraded: "var(--color-yellow)", Failed: "var(--color-red)", Missing: "var(--color-red)" };
  const field = "rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none";

  return (
    <section className="panel p-5">
      <h2 className="eyebrow mb-3">Barrier / bowtie analysis ({barriers.length})</h2>
      <div className="space-y-2">
        {barriers.map((b, i) => (
          <div key={i} className="rounded-lg border border-[color:var(--color-line)] p-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <span><span className="font-medium">{b.barrier}</span> <span className="text-[10px] text-[color:var(--color-dim)]">for {b.hazard || "hazard"}</span></span>
              <button onClick={() => remove(i)} className="shrink-0 text-[color:var(--color-dim)] hover:text-[color:var(--color-red)]">✕</button>
            </div>
            {b.notes && <div className="text-[10px] text-[color:var(--color-dim)]">{b.notes}</div>}
            <div className="mt-1 flex items-center gap-2">
              <span className="text-[10px] text-[color:var(--color-dim)]">{b.type}</span>
              <select value={b.status} onChange={(e) => setStatusAt(i, e.target.value)} className={field} style={{ color: STATUS_COLOR[b.status] }}>
                {BARRIER_STATUS.map((s) => <option key={s} value={s} className="bg-[color:var(--color-panel)] text-[color:var(--color-fg)]">{s}</option>)}
              </select>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 space-y-2 border-t border-[color:var(--color-line)] pt-3">
        <input value={hazard} onChange={(e) => setHazard(e.target.value)} placeholder="Hazard / energy controlled" className={`w-full ${field}`} />
        <input value={barrier} onChange={(e) => setBarrier(e.target.value)} placeholder="Barrier / control" className={`w-full ${field}`} />
        <div className="grid grid-cols-2 gap-2">
          <select value={type} onChange={(e) => setType(e.target.value)} className={field}>
            {BARRIER_TYPES.map((t) => <option key={t} value={t} className="bg-[color:var(--color-panel)]">{t}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={field}>
            {BARRIER_STATUS.map((s) => <option key={s} value={s} className="bg-[color:var(--color-panel)]">{s}</option>)}
          </select>
        </div>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (why it failed)" className={`w-full ${field}`} />
        <button onClick={add} className="w-full rounded-lg border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)]">+ Add barrier</button>
      </div>
    </section>
  );
}

const COMPETENCY_STATUS = ["Competent", "Gap", "Expired", "Not assessed"];

function CompetencyPanel({ caseData, onUpdated }: { caseData: Case; onUpdated: (c: Case) => void }) {
  const rows = caseData.competency || [];
  const [role, setRole] = useState("");
  const [competency, setCompetency] = useState("");
  const [status, setStatus] = useState("Not assessed");
  const [evidence, setEvidence] = useState("");
  const [notes, setNotes] = useState("");

  async function save(next: CompetencyItem[]) {
    onUpdated(await api.updateCase(caseData.id, { competency: next }));
  }
  async function add() {
    if (!role.trim() || !competency.trim()) return;
    await save([...rows, { role: role.trim(), competency: competency.trim(), status, evidence: evidence.trim(), notes: notes.trim() }]);
    setRole(""); setCompetency(""); setEvidence(""); setNotes("");
  }
  async function setStatusAt(i: number, s: string) {
    await save(rows.map((r, idx) => (idx === i ? { ...r, status: s } : r)));
  }
  async function remove(i: number) {
    await save(rows.filter((_, idx) => idx !== i));
  }

  const STATUS_COLOR: Record<string, string> = { Competent: "var(--color-green)", Gap: "var(--color-red)", Expired: "var(--color-yellow)", "Not assessed": "var(--color-dim)" };
  const field = "rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none";

  return (
    <section className="panel p-5">
      <h2 className="eyebrow mb-3">Competency-gap matrix ({rows.length})</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[color:var(--color-muted)]">
              <th className="py-1 pr-3 font-medium">Role</th>
              <th className="py-1 pr-3 font-medium">Required competency</th>
              <th className="py-1 pr-3 font-medium">Status</th>
              <th className="py-1 pr-3 font-medium">Record</th>
              <th className="py-1 pr-3 font-medium">Notes</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-[color:var(--color-line)]">
                <td className="py-1.5 pr-3">{r.role}</td>
                <td className="py-1.5 pr-3">{r.competency}</td>
                <td className="py-1.5 pr-3">
                  <select value={r.status} onChange={(e) => setStatusAt(i, e.target.value)} className={field} style={{ color: STATUS_COLOR[r.status] }}>
                    {COMPETENCY_STATUS.map((s) => <option key={s} value={s} className="bg-[color:var(--color-panel)] text-[color:var(--color-fg)]">{s}</option>)}
                  </select>
                </td>
                <td className="py-1.5 pr-3 text-[color:var(--color-dim)]">{r.evidence || "—"}</td>
                <td className="py-1.5 pr-3 text-[color:var(--color-dim)]">{r.notes || "—"}</td>
                <td className="py-1.5"><button onClick={() => remove(i)} className="text-[color:var(--color-dim)] hover:text-[color:var(--color-red)]">✕</button></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="py-2 text-[color:var(--color-muted)]">No competency rows yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-3 grid gap-2 border-t border-[color:var(--color-line)] pt-3 sm:grid-cols-2 lg:grid-cols-5">
        <input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Role" className={field} />
        <input value={competency} onChange={(e) => setCompetency(e.target.value)} placeholder="Required competency" className={field} />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={field}>
          {COMPETENCY_STATUS.map((s) => <option key={s} value={s} className="bg-[color:var(--color-panel)]">{s}</option>)}
        </select>
        <input value={evidence} onChange={(e) => setEvidence(e.target.value)} placeholder="Training record" className={field} />
        <div className="flex gap-2">
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes" className={`flex-1 ${field}`} />
          <button onClick={add} className="shrink-0 rounded-lg border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)]">+</button>
        </div>
      </div>
    </section>
  );
}

const PLAUSIBILITY = ["Most probable", "Plausible", "Unlikely", "Rejected"];
const PLAUS_COLOR: Record<string, string> = { "Most probable": "var(--color-green)", Plausible: "var(--color-amber)", Unlikely: "var(--color-dim)", Rejected: "var(--color-red)" };

function ScenarioPanel({ caseData, onUpdated }: { caseData: Case; onUpdated: (c: Case) => void }) {
  const scenarios = caseData.scenarios || [];
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [plausibility, setPlausibility] = useState("Plausible");
  const [supports, setSupports] = useState("");
  const [contradicts, setContradicts] = useState("");

  async function save(next: Scenario[]) {
    onUpdated(await api.updateCase(caseData.id, { scenarios: next }));
  }
  async function add() {
    if (!name.trim()) return;
    await save([...scenarios, { name: name.trim(), description: description.trim(), plausibility, supports: supports.trim(), contradicts: contradicts.trim() }]);
    setName(""); setDescription(""); setSupports(""); setContradicts("");
  }
  async function setPlausAt(i: number, p: string) {
    await save(scenarios.map((s, idx) => (idx === i ? { ...s, plausibility: p } : s)));
  }
  async function remove(i: number) {
    await save(scenarios.filter((_, idx) => idx !== i));
  }

  const field = "rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none";

  return (
    <section className="panel p-5">
      <h2 className="eyebrow mb-3">Candidate scenarios ({scenarios.length})</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {scenarios.map((s, i) => (
          <div key={i} className="rounded-lg border border-[color:var(--color-line)] p-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <span className="font-medium">{s.name}</span>
              <button onClick={() => remove(i)} className="shrink-0 text-[color:var(--color-dim)] hover:text-[color:var(--color-red)]">✕</button>
            </div>
            {s.description && <p className="mt-1 text-[color:var(--color-muted)]">{s.description}</p>}
            {s.supports && <p className="mt-1 text-[color:var(--color-green)]">+ {s.supports}</p>}
            {s.contradicts && <p className="mt-0.5 text-[color:var(--color-red)]">− {s.contradicts}</p>}
            <select value={s.plausibility} onChange={(e) => setPlausAt(i, e.target.value)} className={`mt-2 ${field}`} style={{ color: PLAUS_COLOR[s.plausibility] }}>
              {PLAUSIBILITY.map((p) => <option key={p} value={p} className="bg-[color:var(--color-panel)] text-[color:var(--color-fg)]">{p}</option>)}
            </select>
          </div>
        ))}
        {scenarios.length === 0 && <p className="text-xs text-[color:var(--color-muted)]">No scenarios yet — propose candidates and test each against ALL evidence.</p>}
      </div>
      <div className="mt-3 grid gap-2 border-t border-[color:var(--color-line)] pt-3 md:grid-cols-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Scenario name" className={field} />
        <select value={plausibility} onChange={(e) => setPlausibility(e.target.value)} className={field}>
          {PLAUSIBILITY.map((p) => <option key={p} value={p} className="bg-[color:var(--color-panel)]">{p}</option>)}
        </select>
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className={`md:col-span-2 resize-y ${field}`} />
        <input value={supports} onChange={(e) => setSupports(e.target.value)} placeholder="Evidence that supports" className={field} />
        <input value={contradicts} onChange={(e) => setContradicts(e.target.value)} placeholder="Evidence that contradicts" className={field} />
        <button onClick={add} className="md:col-span-2 rounded-lg border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)]">+ Add scenario</button>
      </div>
    </section>
  );
}

function EvidenceChecklistPanel({ caseData, onUpdated }: { caseData: Case; onUpdated: (c: Case) => void }) {
  const have = caseData.evidence_available || [];
  const missing = EVIDENCE_CHECKLIST.filter((e) => !have.includes(e.key));

  async function toggle(key: string) {
    const next = have.includes(key) ? have.filter((k) => k !== key) : [...have, key];
    onUpdated(await api.updateCase(caseData.id, { evidence_available: next }));
  }

  return (
    <section className="panel p-5">
      <h2 className="eyebrow mb-1">
        Evidence checklist{" "}
        <span className="rounded-full bg-[color:var(--color-red)]/15 px-2 py-0.5 text-[color:var(--color-red)]">{missing.length} missing</span>
      </h2>
      <p className="mb-3 text-[11px] text-[color:var(--color-dim)]">Tick what you actually hold; the missing-evidence register and the agent update automatically.</p>
      <div className="space-y-1.5">
        {EVIDENCE_CHECKLIST.map((e) => {
          const present = have.includes(e.key);
          return (
            <label key={e.key} className="flex cursor-pointer items-start gap-2 text-xs">
              <input type="checkbox" checked={present} onChange={() => toggle(e.key)} className="mt-0.5 accent-[color:var(--color-amber)]" />
              <span className={present ? "" : "text-[color:var(--color-muted)]"}>
                {e.label}
                {!present && <span className="block text-[10px] text-[color:var(--color-dim)]">{e.collectIfMissing}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </section>
  );
}

function EvidenceFile({ item }: { item: EvidenceItem }) {
  const [url, setUrl] = useState<string | null>(item.file_url ?? null);

  useEffect(() => {
    if (item.file_url) {
      setUrl(item.file_url);
      return;
    }
    if (item.file_path) {
      // private bucket — mint a short-lived signed URL on demand
      api.signedUrl(item.file_path).then(setUrl).catch(() => setUrl(null));
    }
  }, [item.file_url, item.file_path]);

  if (!item.file_url && !item.file_path) return null;
  if (!url) return <div className="mono mt-1 text-[10px] text-[color:var(--color-dim)]">resolving file…</div>;

  const isImage = IMAGE_RE.test(item.file_path || item.file_url || "");
  return isImage ? (
    // eslint-disable-next-line @next/next/no-img-element
    <a href={url} target="_blank" rel="noopener noreferrer">
      <img src={url} alt={item.label} className="mt-1.5 max-h-24 rounded border border-[color:var(--color-line)]" />
    </a>
  ) : (
    <a href={url} target="_blank" rel="noopener noreferrer" className="mono mt-1 inline-block text-[10px] text-[color:var(--color-amber)] hover:underline">
      ↗ view attached file
    </a>
  );
}
