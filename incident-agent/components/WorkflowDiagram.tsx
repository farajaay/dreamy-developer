import { WORKFLOW } from "@/lib/docs";

const LAYER_COLOR: Record<string, string> = {
  Frontend: "var(--color-amber)",
  Backend: "var(--color-cyan)",
  Data: "var(--color-green)",
  AI: "#a78bfa",
};

/**
 * Dependency-free end-to-end workflow diagram: the six investigation stages as
 * a connected pipeline, colour-coded by the layer that owns each stage. Wraps
 * responsively; arrows show the flow of a case through the system.
 */
export function WorkflowDiagram() {
  return (
    <div>
      <div className="flex flex-wrap items-stretch gap-2">
        {WORKFLOW.map((s, i) => (
          <div key={s.n} className="flex items-stretch gap-2">
            <div
              className="flex w-[150px] flex-col rounded-lg border bg-[color:var(--color-panel)] p-3"
              style={{ borderColor: LAYER_COLOR[s.layer] }}
            >
              <div className="flex items-center justify-between">
                <span className="mono text-[10px] text-[color:var(--color-dim)]">{String(s.n).padStart(2, "0")}</span>
                <span className="mono text-[9px] uppercase tracking-wider" style={{ color: LAYER_COLOR[s.layer] }}>
                  {s.layer}
                </span>
              </div>
              <div className="mt-1 text-sm font-medium">{s.title}</div>
              <div className="mt-1 text-[11px] leading-snug text-[color:var(--color-muted)]">{s.blurb}</div>
            </div>
            {i < WORKFLOW.length - 1 && (
              <div className="flex items-center text-[color:var(--color-dim)]" aria-hidden>
                →
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-4 text-[11px] text-[color:var(--color-muted)]">
        {Object.entries(LAYER_COLOR).map(([layer, color]) => (
          <span key={layer} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
            {layer}
          </span>
        ))}
      </div>
    </div>
  );
}
