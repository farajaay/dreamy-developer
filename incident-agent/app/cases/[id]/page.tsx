"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api, API_BASE, type Case, type EvidenceItem } from "@/lib/api";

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

  async function addEvidence(item: EvidenceItem) {
    if (!c) return;
    const updated = await api.updateCase(c.id, { evidence: [...c.evidence, item] });
    setC(updated);
  }

  async function removeEvidence(idx: number) {
    if (!c) return;
    const updated = await api.updateCase(c.id, { evidence: c.evidence.filter((_, i) => i !== idx) });
    setC(updated);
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
      <p className="mono text-[11px] text-[color:var(--color-dim)]">{c.id} · updated {new Date(c.updated_at).toLocaleString()}</p>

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
          <EvidencePanel evidence={c.evidence} onAdd={addEvidence} onRemove={removeEvidence} />
        </div>
      </div>
    </div>
  );
}

function CalculationsPanel({ caseData, calcs, onAdded }: { caseData: Case; calcs: CalcDef[]; onAdded: (c: Case) => void }) {
  const [activeId, setActiveId] = useState("");
  const active = useMemo(() => calcs.find((c) => c.id === activeId) || calcs[0], [calcs, activeId]);
  const [inputs, setInputs] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);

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
          const top = (calc.result?.result as { label: string; value: string; unit: string }[] | undefined)?.[0];
          return (
            <div key={i} className="rounded-lg border border-[color:var(--color-line)] p-2 text-xs">
              <div className="font-medium">{calc.title}</div>
              {top && <div className="mono text-[color:var(--color-amber-soft)]">{top.label}: {top.value} {top.unit}</div>}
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

function EvidencePanel({
  evidence,
  onAdd,
  onRemove,
}: {
  evidence: EvidenceItem[];
  onAdd: (e: EvidenceItem) => void;
  onRemove: (i: number) => void;
}) {
  const [label, setLabel] = useState("");
  const [classification, setClassification] = useState("Physical");
  const [description, setDescription] = useState("");

  function add() {
    if (!label.trim()) return;
    onAdd({ label: label.trim(), classification, description: description.trim() });
    setLabel("");
    setDescription("");
  }

  return (
    <section className="panel p-5">
      <h2 className="eyebrow mb-3">Evidence register ({evidence.length})</h2>
      <div className="space-y-2">
        {evidence.map((e, i) => (
          <div key={i} className="flex items-start justify-between gap-2 rounded-lg border border-[color:var(--color-line)] p-2 text-xs">
            <div>
              <span className="mono rounded bg-[color:var(--color-panel-2)] px-1.5 py-0.5 text-[10px] text-[color:var(--color-cyan)]">{e.classification}</span>{" "}
              <span className="font-medium">{e.label}</span>
              {e.description && <div className="text-[color:var(--color-muted)]">{e.description}</div>}
            </div>
            <button onClick={() => onRemove(i)} className="text-[color:var(--color-dim)] hover:text-[color:var(--color-red)]">✕</button>
          </div>
        ))}
      </div>
      <div className="mt-4 space-y-2 border-t border-[color:var(--color-line)] pt-4">
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Evidence label"
          className="w-full rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none" />
        <div className="flex gap-2">
          <select value={classification} onChange={(e) => setClassification(e.target.value)}
            className="rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none">
            {CLASSES.map((c) => <option key={c} value={c} className="bg-[color:var(--color-panel)]">{c}</option>)}
          </select>
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)"
            className="flex-1 rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 text-xs focus:border-[color:var(--color-amber)] focus:outline-none" />
        </div>
        <button onClick={add} className="w-full rounded-lg border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)]">
          + Add evidence
        </button>
      </div>
    </section>
  );
}
