"use client";

import { useMemo, useState } from "react";
import { CALCULATORS, type Calculator } from "@/lib/physics";
import { PhysicsCard } from "@/components/PhysicsCard";
import { SceneViewer } from "@/components/SceneViewer";
import { AttachToCase } from "@/components/AttachToCase";
import { downloadText } from "@/lib/download";

function defaults(calc: Calculator): Record<string, number> {
  return Object.fromEntries(calc.fields.map((f) => [f.key, f.default]));
}

function toMarkdown(calc: Calculator, values: Record<string, number>): string {
  const r = calc.compute(values);
  const lines: string[] = [
    `# Physics calculation — ${calc.title}`,
    "",
    `**Objective:** ${r.objective}`,
    "",
    "## Inputs",
    ...r.inputs.map((q) => `- ${q.label}${q.symbol ? ` (${q.symbol})` : ""}: ${q.value} ${q.unit}`),
    "",
    "## Assumptions",
    ...r.assumptions.map((a) => `- ${a}`),
    "",
    "## Formula",
    ...r.formula.map((f) => `- \`${f}\``),
    "",
    "## Steps",
    ...r.steps.map((s) => `- ${s.label}: \`${s.expression}\` = **${s.value}**`),
    "",
    "## Result",
    ...r.result.map((q) => `- **${q.label}: ${q.value} ${q.unit}**`),
    "",
    `## Uncertainty\n${r.uncertainty}`,
    "",
    `## Interpretation\n${r.interpretation}`,
  ];
  if (r.specialistValidation) lines.push("", `## Specialist validation\n${r.specialistValidation}`);
  return lines.join("\n");
}

export default function PhysicsPage() {
  const [activeId, setActiveId] = useState(CALCULATORS[0].id);
  const calc = useMemo(() => CALCULATORS.find((c) => c.id === activeId)!, [activeId]);
  const [values, setValues] = useState<Record<string, number>>(() => defaults(calc));

  function selectCalc(id: string) {
    setActiveId(id);
    const next = CALCULATORS.find((c) => c.id === id)!;
    setValues(defaults(next));
  }

  const result = useMemo(() => {
    try {
      return calc.compute(values);
    } catch {
      return null;
    }
  }, [calc, values]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p className="eyebrow">Physics calculation engine</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Reconstruct the motion, show the working</h1>
      <p className="mt-3 max-w-2xl text-sm text-[color:var(--color-muted)]">
        Pick a calculator, adjust the evidence-derived inputs, and read the fully-traceable result. Trajectory
        calculators also render a live, real-scale 3D animation. These are screening calculations — validate
        anything load-bearing with a qualified engineer.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-1">
          {CALCULATORS.map((c) => (
            <button
              key={c.id}
              onClick={() => selectCalc(c.id)}
              className={`block w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                c.id === activeId
                  ? "bg-[color:var(--color-panel-2)] text-[color:var(--color-fg)]"
                  : "text-[color:var(--color-muted)] hover:bg-[color:var(--color-panel)]"
              }`}
            >
              <div>{c.title}</div>
              <div className="mono text-[10px] text-[color:var(--color-dim)]">{c.category}</div>
            </button>
          ))}
        </aside>

        <div className="space-y-6">
          <div className="panel p-5">
            <h3 className="text-lg font-medium">{calc.title}</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {calc.fields.map((f) => (
                <label key={f.key} className="block">
                  <span className="mb-1 block text-xs text-[color:var(--color-muted)]">
                    {f.label} <span className="mono text-[color:var(--color-dim)]">[{f.unit}]</span>
                  </span>
                  <input
                    type="number"
                    value={Number.isFinite(values[f.key]) ? values[f.key] : ""}
                    min={f.min}
                    max={f.max}
                    step={f.step ?? "any"}
                    onChange={(e) =>
                      setValues((v) => ({ ...v, [f.key]: e.target.value === "" ? NaN : Number(e.target.value) }))
                    }
                    className="w-full rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-3 py-2 text-sm focus:border-[color:var(--color-amber)] focus:outline-none"
                  />
                </label>
              ))}
            </div>
          </div>

          {result?.trajectory && (
            <div className="panel p-5">
              <h4 className="eyebrow mb-3">Live 3D reconstruction — {result.trajectory.label}</h4>
              <SceneViewer trajectory={result.trajectory} />
            </div>
          )}

          {result && (
            <div className="panel p-5">
              <div className="mb-4 flex items-center justify-between">
                <h4 className="eyebrow">Calculation sheet</h4>
                <button
                  onClick={() => downloadText(`physics-${calc.id}.md`, toMarkdown(calc, values), "text/markdown")}
                  className="rounded-md border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)]"
                >
                  ↓ Export calc sheet (.md)
                </button>
              </div>
              <PhysicsCard result={result} />
              <div className="mt-5 border-t border-[color:var(--color-line)] pt-4">
                <AttachToCase calculatorId={calc.id} inputs={values} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
