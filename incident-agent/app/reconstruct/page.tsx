"use client";

import { useMemo, useState } from "react";
import { CALCULATORS, type Calculator } from "@/lib/physics";
import { SceneViewer } from "@/components/SceneViewer";
import { AttachToCase } from "@/components/AttachToCase";
import { threeJsScene, blenderScript } from "@/lib/reconstruct";
import { downloadText } from "@/lib/download";

// only the calculators that produce a motion path can be reconstructed in 3D
const SCENES = CALCULATORS.filter((c) => c.has3D);

function defaults(calc: Calculator): Record<string, number> {
  return Object.fromEntries(calc.fields.map((f) => [f.key, f.default]));
}

export default function ReconstructPage() {
  const [activeId, setActiveId] = useState(SCENES[0].id);
  const calc = useMemo(() => SCENES.find((c) => c.id === activeId)!, [activeId]);
  const [values, setValues] = useState<Record<string, number>>(() => defaults(calc));

  function selectScene(id: string) {
    setActiveId(id);
    setValues(defaults(SCENES.find((c) => c.id === id)!));
  }

  const result = useMemo(() => {
    try {
      return calc.compute(values);
    } catch {
      return null;
    }
  }, [calc, values]);

  const traj = result?.trajectory;
  const meta = {
    title: calc.title,
    objectLabel: calc.title,
    gridSize: 1,
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p className="eyebrow">3D incident reconstruction</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Physics-driven, real-scale, exportable</h1>
      <p className="mt-3 max-w-2xl text-sm text-[color:var(--color-muted)]">
        The scene below is generated directly from the physics calculation — never hand-animated. Tune the
        inputs, orbit the result, then export a standalone Three.js scene or a Blender Python script that
        rebuilds the same keyframed motion. The visual is traceable to the numbers.
      </p>

      <div className="mt-8 flex flex-wrap gap-2">
        {SCENES.map((c) => (
          <button
            key={c.id}
            onClick={() => selectScene(c.id)}
            className={`rounded-lg px-4 py-2 text-sm transition-colors ${
              c.id === activeId
                ? "bg-[color:var(--color-amber)] text-[color:var(--color-bg)]"
                : "border border-[color:var(--color-line-strong)] text-[color:var(--color-muted)] hover:border-[color:var(--color-amber)]"
            }`}
          >
            {c.title}
          </button>
        ))}
      </div>

      <div className="mt-6 panel p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

      {traj && (
        <div className="mt-6 panel p-5">
          <SceneViewer trajectory={traj} />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="mono text-xs text-[color:var(--color-muted)]">
              {traj.points.length} keyframes · {traj.duration.toFixed(2)} s
            </span>
            <div className="flex-1" />
            <button
              onClick={() => downloadText(`reconstruction-${calc.id}.html`, threeJsScene(traj, meta), "text/html")}
              className="rounded-md border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)]"
            >
              ↓ Three.js scene (.html)
            </button>
            <button
              onClick={() => downloadText(`reconstruction-${calc.id}.py`, blenderScript(traj, meta), "text/x-python")}
              className="rounded-md border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)]"
            >
              ↓ Blender script (.py)
            </button>
          </div>
          <p className="mt-3 text-xs text-[color:var(--color-dim)]">
            The Three.js file opens directly in any browser. The Blender script runs in the Scripting tab or via{" "}
            <span className="mono">blender --python reconstruction-{calc.id}.py</span>. Both map physics &quot;up&quot;
            correctly for their coordinate systems.
          </p>
          <div className="mt-4 border-t border-[color:var(--color-line)] pt-4">
            <AttachToCase calculatorId={calc.id} inputs={values} what="reconstruction" />
          </div>
        </div>
      )}
    </div>
  );
}
