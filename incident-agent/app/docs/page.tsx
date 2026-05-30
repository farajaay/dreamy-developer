import Link from "next/link";
import { WorkflowDiagram } from "@/components/WorkflowDiagram";
import { COMPONENTS, API_ENDPOINTS, MANUAL, CHANGELOG } from "@/lib/docs";

export const metadata = { title: "Documentation" };

const METHOD_COLOR: Record<string, string> = {
  GET: "var(--color-green)",
  POST: "var(--color-amber)",
  PATCH: "var(--color-cyan)",
  DELETE: "var(--color-red)",
};

export default function DocsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p className="eyebrow">Documentation</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">How the system is built &amp; used</h1>
      <p className="mt-3 max-w-2xl text-sm text-[color:var(--color-muted)]">
        The mission and initial instructions, the end-to-end workflow, the architecture, a component &amp; I/O
        reference, the API, the user manual, and a changelog of everything developed. Full markdown lives in{" "}
        <span className="mono">incident-agent/docs/</span>.
      </p>

      {/* nav */}
      <nav className="mt-6 flex flex-wrap gap-2 text-xs">
        {["workflow", "architecture", "components", "api", "manual", "changelog", "mission"].map((id) => (
          <a key={id} href={`#${id}`} className="rounded-md border border-[color:var(--color-line)] px-3 py-1.5 text-[color:var(--color-muted)] hover:border-[color:var(--color-amber)] hover:text-[color:var(--color-fg)]">
            {id}
          </a>
        ))}
      </nav>

      {/* workflow */}
      <section id="workflow" className="mt-12 scroll-mt-20">
        <h2 className="eyebrow mb-4">End-to-end workflow</h2>
        <div className="panel p-5">
          <WorkflowDiagram />
        </div>
      </section>

      {/* architecture */}
      <section id="architecture" className="mt-12 scroll-mt-20">
        <h2 className="eyebrow mb-4">Architecture</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="panel p-5">
            <h3 className="font-medium">Layers</h3>
            <ul className="mt-2 space-y-2 text-sm text-[color:var(--color-muted)]">
              <li><b className="text-[color:var(--color-amber)]">Frontend</b> — Next.js 16 + React 19 + Tailwind v4. Pages, the live Three.js viewer, instant client-side physics, report/artifact generation.</li>
              <li><b className="text-[color:var(--color-cyan)]">Backend</b> — FastAPI (Python). Authoritative physics engine, case API, evidence upload, the case-grounded agent.</li>
              <li><b className="text-[color:var(--color-green)]">Data</b> — Supabase Postgres (cases as JSONB) + Supabase Storage (evidence files). In-memory fallback when unconfigured.</li>
              <li><b style={{ color: "#a78bfa" }}>AI</b> — Claude via the Anthropic SDK, grounded in the saved case; degrades to a case-aware template without a key.</li>
            </ul>
          </div>
          <div className="panel p-5">
            <h3 className="font-medium">Request flow</h3>
            <pre className="mono mt-2 overflow-auto rounded-lg bg-[color:var(--color-bg)] p-3 text-[11px] leading-relaxed text-[color:var(--color-muted)]">{`Browser (Next.js)
  │  lib/api.ts  (fetch / XHR)
  ▼
FastAPI  /cases  /physics  /analyze
  │            │              │
  ▼            ▼              ▼
Supabase    physics.py     agent.py ──► Claude
(Postgres                  (+ case
 + Storage)                 context)`}</pre>
          </div>
        </div>
      </section>

      {/* components */}
      <section id="components" className="mt-12 scroll-mt-20">
        <h2 className="eyebrow mb-4">Components &amp; I/O</h2>
        <div className="overflow-x-auto rounded-lg border border-[color:var(--color-line)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[color:var(--color-line)] text-left text-[color:var(--color-muted)]">
                <th className="px-3 py-2 font-medium">Component</th>
                <th className="px-3 py-2 font-medium">Area</th>
                <th className="px-3 py-2 font-medium">Role</th>
                <th className="px-3 py-2 font-medium">Inputs</th>
                <th className="px-3 py-2 font-medium">Outputs</th>
              </tr>
            </thead>
            <tbody>
              {COMPONENTS.map((c) => (
                <tr key={c.name} className="border-b border-[color:var(--color-line)] align-top last:border-0">
                  <td className="mono px-3 py-2 text-xs text-[color:var(--color-amber-soft)]">{c.name}</td>
                  <td className="px-3 py-2 text-[color:var(--color-muted)]">{c.area}</td>
                  <td className="px-3 py-2 text-[color:var(--color-muted)]">{c.role}</td>
                  <td className="px-3 py-2 text-[color:var(--color-muted)]">{c.inputs}</td>
                  <td className="px-3 py-2 text-[color:var(--color-muted)]">{c.outputs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* api */}
      <section id="api" className="mt-12 scroll-mt-20">
        <h2 className="eyebrow mb-4">Backend API reference</h2>
        <div className="overflow-hidden rounded-lg border border-[color:var(--color-line)]">
          <table className="w-full text-sm">
            <tbody>
              {API_ENDPOINTS.map((e) => (
                <tr key={`${e.method}${e.path}`} className="border-b border-[color:var(--color-line)] last:border-0">
                  <td className="px-3 py-2">
                    <span className="mono text-xs font-bold" style={{ color: METHOD_COLOR[e.method] }}>{e.method}</span>
                  </td>
                  <td className="mono px-3 py-2 text-xs">{e.path}</td>
                  <td className="px-3 py-2 text-[color:var(--color-muted)]">{e.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mono mt-2 text-[11px] text-[color:var(--color-dim)]">Interactive Swagger docs: http://localhost:8000/docs</p>
      </section>

      {/* manual */}
      <section id="manual" className="mt-12 scroll-mt-20">
        <h2 className="eyebrow mb-4">User manual</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {MANUAL.map((m) => (
            <div key={m.title} className="panel p-5">
              <h3 className="font-medium">{m.title}</h3>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs text-[color:var(--color-muted)]">
                {m.steps.map((s, i) => <li key={i}>{s}</li>)}
              </ol>
            </div>
          ))}
        </div>
      </section>

      {/* changelog */}
      <section id="changelog" className="mt-12 scroll-mt-20">
        <h2 className="eyebrow mb-4">Work developed (changelog)</h2>
        <div className="space-y-4">
          {CHANGELOG.map((p) => (
            <div key={p.phase} className="panel p-5">
              <div className="flex items-baseline gap-3">
                <span className="mono text-xs text-[color:var(--color-amber)]">{p.phase}</span>
                <h3 className="font-medium">{p.title}</h3>
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[color:var(--color-muted)]">
                {p.items.map((it, i) => <li key={i}>{it}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* mission */}
      <section id="mission" className="mt-12 scroll-mt-20">
        <h2 className="eyebrow mb-4">Mission &amp; initial instructions</h2>
        <div className="panel p-5 text-sm text-[color:var(--color-muted)]">
          <p>
            The system implements an expert <b className="text-[color:var(--color-fg)]">Major Incident Investigation,
            Physics Reconstruction &amp; 3D Evidence Agent</b> — supporting the full loop from evidence intake through
            event reconstruction, physics analysis, 3D visualization, root-cause analysis, competency-gap
            identification, corrective actions and final reporting.
          </p>
          <p className="mt-3">
            The complete operating prompt and ten operating principles are on the{" "}
            <Link href="/methodology" className="text-[color:var(--color-amber)]">Methodology page</Link>. The full
            original brief and per-phase write-ups are in <span className="mono">incident-agent/docs/</span>
            (<span className="mono">00-initial-instructions.md</span> … <span className="mono">04-changelog.md</span>).
          </p>
        </div>
      </section>
    </div>
  );
}
