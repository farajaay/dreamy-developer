import Link from "next/link";
import { STANDARD_RESPONSE_STRUCTURE, ARTIFACTS } from "@/lib/methodology";

const CAPABILITIES = [
  { href: "/cases", title: "Investigation cases", body: "Create and persist cases (Python + Supabase backend): intake, evidence register and physics calculations, then run the AI agent grounded in the saved case." },
  { href: "/intake", title: "Evidence intake", body: "Structure the incident, build the evidence register and auto-generate a missing-evidence register and initial brief." },
  { href: "/physics", title: "Physics calculation engine", body: "Dropped objects, projectiles, braking, lifting tension, tipping, impact force, rotation and blast screening — every step shown with units and uncertainty." },
  { href: "/reconstruct", title: "3D reconstruction", body: "Real-scale, physics-driven 3D scenes you can orbit, plus exportable Three.js and Blender scripts traceable to the calculations." },
  { href: "/methodology", title: "Methodology & expertise", body: "16-step workflow, RCA methods, the team you need, evidence classes, witness guide and all 20 output artifacts." },
  { href: "/agent", title: "AI investigation agent", body: "Chat with the senior-investigator agent that works to the standard response structure and never invents evidence." },
  { href: "/docs", title: "Documentation", body: "Workflow diagram, architecture, component & I/O reference, API reference, user manual, changelog and the mission." },
];

export default function Home() {
  return (
    <div>
      <section className="grid-bg border-b border-[color:var(--color-line)]">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <p className="eyebrow">Major incident investigation · physics reconstruction · 3D evidence</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            Reconstruct accurately. Calculate rigorously.{" "}
            <span className="text-[color:var(--color-amber)]">Prevent recurrence.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-[color:var(--color-muted)]">
            An end-to-end workspace for investigating industrial accidents, dropped objects, lifting and
            structural failures, collisions, fires and explosions — from evidence intake through physics,
            3D reconstruction, root-cause analysis and reporting. It separates fact from assumption, shows
            every formula, declares uncertainty, and assigns no blame.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/intake" className="rounded-lg bg-[color:var(--color-amber)] px-5 py-2.5 text-sm font-medium text-[color:var(--color-bg)] hover:bg-[color:var(--color-amber-soft)]">
              Start an intake →
            </Link>
            <Link href="/physics" className="rounded-lg border border-[color:var(--color-line-strong)] px-5 py-2.5 text-sm hover:border-[color:var(--color-amber)]">
              Open the physics engine
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((c) => (
            <Link key={c.href} href={c.href} className="panel group p-6 transition-colors hover:border-[color:var(--color-amber)]/50">
              <h3 className="text-lg font-medium group-hover:text-[color:var(--color-amber-soft)]">{c.title}</h3>
              <p className="mt-2 text-sm text-[color:var(--color-muted)]">{c.body}</p>
              <span className="mono mt-4 inline-block text-xs text-[color:var(--color-amber)]">{c.href} →</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-t border-[color:var(--color-line)] bg-[color:var(--color-panel)]/40">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-2">
          <div>
            <h2 className="eyebrow mb-3">Standard response structure</h2>
            <p className="mb-4 text-sm text-[color:var(--color-muted)]">
              Every analysis — manual or AI-assisted — is organised the same way, so nothing is skipped.
            </p>
            <ol className="space-y-1.5 text-sm">
              {STANDARD_RESPONSE_STRUCTURE.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="mono text-[color:var(--color-amber)]">{String(i + 1).padStart(2, "0")}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <h2 className="eyebrow mb-3">Output artifacts</h2>
            <p className="mb-4 text-sm text-[color:var(--color-muted)]">
              {ARTIFACTS.length} deliverables the workspace can produce across the investigation lifecycle.
            </p>
            <ul className="flex flex-wrap gap-2">
              {ARTIFACTS.map((a) => (
                <li key={a} className="rounded-full border border-[color:var(--color-line)] px-3 py-1 text-xs text-[color:var(--color-muted)]">
                  {a}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
