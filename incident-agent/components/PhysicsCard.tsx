import type { CalcResult } from "@/lib/physics";

export function PhysicsCard({ result }: { result: CalcResult }) {
  return (
    <div className="space-y-5">
      <section>
        <h4 className="eyebrow mb-1">Objective</h4>
        <p className="text-sm text-[color:var(--color-muted)]">{result.objective}</p>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section>
          <h4 className="eyebrow mb-2">Inputs</h4>
          <ul className="space-y-1 text-sm">
            {result.inputs.map((q, i) => (
              <li key={i} className="flex justify-between gap-3 border-b border-[color:var(--color-line)] pb-1">
                <span className="text-[color:var(--color-muted)]">
                  {q.label} {q.symbol && <span className="mono text-[color:var(--color-dim)]">({q.symbol})</span>}
                </span>
                <span className="mono">
                  {q.value} {q.unit}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h4 className="eyebrow mb-2">Formula</h4>
          <ul className="space-y-1">
            {result.formula.map((f, i) => (
              <li key={i} className="mono rounded bg-[color:var(--color-panel-2)] px-2 py-1 text-xs text-[color:var(--color-amber-soft)]">
                {f}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section>
        <h4 className="eyebrow mb-2">Assumptions</h4>
        <ul className="list-disc space-y-1 pl-5 text-sm text-[color:var(--color-muted)]">
          {result.assumptions.map((a, i) => (
            <li key={i}>{a}</li>
          ))}
        </ul>
      </section>

      <section>
        <h4 className="eyebrow mb-2">Step-by-step</h4>
        <div className="overflow-hidden rounded-lg border border-[color:var(--color-line)]">
          <table className="w-full text-sm">
            <tbody>
              {result.steps.map((s, i) => (
                <tr key={i} className="border-b border-[color:var(--color-line)] last:border-0">
                  <td className="px-3 py-2 text-[color:var(--color-muted)]">{s.label}</td>
                  <td className="mono px-3 py-2 text-xs text-[color:var(--color-dim)]">{s.expression}</td>
                  <td className="mono px-3 py-2 text-right text-[color:var(--color-fg)]">{s.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h4 className="eyebrow mb-2">Result</h4>
        <div className="flex flex-wrap gap-3">
          {result.result.map((q, i) => (
            <div key={i} className="rounded-lg border border-[color:var(--color-amber)]/40 bg-[color:var(--color-amber)]/10 px-4 py-2">
              <div className="text-[11px] text-[color:var(--color-muted)]">{q.label}</div>
              <div className="mono text-lg text-[color:var(--color-amber-soft)]">
                {q.value} {q.unit}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div>
          <h4 className="eyebrow mb-1">Uncertainty & sensitivity</h4>
          <p className="text-sm text-[color:var(--color-muted)]">{result.uncertainty}</p>
        </div>
        <div>
          <h4 className="eyebrow mb-1">What it means for the investigation</h4>
          <p className="text-sm text-[color:var(--color-muted)]">{result.interpretation}</p>
        </div>
      </section>

      {result.specialistValidation && (
        <p className="rounded-lg border border-[color:var(--color-red)]/40 bg-[color:var(--color-red)]/10 px-4 py-3 text-sm text-[color:var(--color-red)]">
          ⚠ Specialist validation required: {result.specialistValidation}
        </p>
      )}
    </div>
  );
}
