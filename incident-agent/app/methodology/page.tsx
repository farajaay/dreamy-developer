import {
  WORKFLOW,
  RCA_METHODS,
  EXPERTISE,
  EVIDENCE_CLASSES,
  WITNESS_GUIDE,
  AGENT_SYSTEM_PROMPT,
} from "@/lib/methodology";

export const metadata = { title: "Methodology" };

export default function MethodologyPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p className="eyebrow">Investigation methodology</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">How the agent investigates</h1>
      <p className="mt-3 max-w-2xl text-sm text-[color:var(--color-muted)]">
        The structured method, the team you need, the evidence framework and the witness guide — the same
        single source of truth the AI agent works from.
      </p>

      <section className="mt-10">
        <h2 className="eyebrow mb-4">16-step workflow</h2>
        <ol className="grid gap-3 md:grid-cols-2">
          {WORKFLOW.map((w) => (
            <li key={w.step} className="panel flex gap-3 p-4">
              <span className="mono shrink-0 text-[color:var(--color-amber)]">{String(w.step).padStart(2, "0")}</span>
              <div>
                <div className="text-sm font-medium">{w.title}</div>
                <div className="text-xs text-[color:var(--color-muted)]">{w.detail}</div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-12 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="eyebrow mb-4">Analysis methods</h2>
          <ul className="space-y-2">
            {RCA_METHODS.map((m) => (
              <li key={m.name} className="panel p-3">
                <div className="text-sm font-medium">{m.name}</div>
                <div className="text-xs text-[color:var(--color-muted)]">{m.whenToUse}</div>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="eyebrow mb-4">Evidence classes</h2>
          <ul className="space-y-2">
            {EVIDENCE_CLASSES.map((e) => (
              <li key={e.name} className="panel p-3">
                <div className="text-sm font-medium">{e.name}</div>
                <div className="text-xs text-[color:var(--color-muted)]">{e.description}</div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="eyebrow mb-4">Required investigation team</h2>
        <div className="overflow-x-auto rounded-lg border border-[color:var(--color-line)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[color:var(--color-line)] text-left text-[color:var(--color-muted)]">
                <th className="px-3 py-2 font-medium">Role</th>
                <th className="px-3 py-2 font-medium">Why needed</th>
                <th className="px-3 py-2 font-medium">Reviews</th>
                <th className="px-3 py-2 font-medium">Must answer</th>
              </tr>
            </thead>
            <tbody>
              {EXPERTISE.map((e) => (
                <tr key={e.role} className="border-b border-[color:var(--color-line)] align-top last:border-0">
                  <td className="px-3 py-2 font-medium">{e.role}</td>
                  <td className="px-3 py-2 text-[color:var(--color-muted)]">{e.whyNeeded}</td>
                  <td className="px-3 py-2 text-[color:var(--color-muted)]">{e.reviews}</td>
                  <td className="px-3 py-2 text-[color:var(--color-muted)]">{e.answers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-12 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="eyebrow mb-4">Witness interview — principles</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-[color:var(--color-muted)]">
            {WITNESS_GUIDE.principles.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="eyebrow mb-4">Witness interview — opening questions</h2>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-[color:var(--color-muted)]">
            {WITNESS_GUIDE.questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="eyebrow mb-4">Agent operating prompt</h2>
        <pre className="mono max-h-96 overflow-auto rounded-lg border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-4 text-xs leading-relaxed text-[color:var(--color-muted)] whitespace-pre-wrap">
{AGENT_SYSTEM_PROMPT}
        </pre>
      </section>
    </div>
  );
}
