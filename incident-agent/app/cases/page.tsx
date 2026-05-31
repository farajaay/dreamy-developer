"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type CaseSummary, type Health } from "@/lib/api";

export default function CasesPage() {
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    try {
      const [c, h] = await Promise.all([api.listCases(), api.health().catch(() => null)]);
      setCases(c);
      setHealth(h);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to reach the backend.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function create() {
    if (!title.trim()) return;
    try {
      await api.createCase(title.trim());
      setTitle("");
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create failed.");
    }
  }

  async function remove(id: string) {
    await api.deleteCase(id);
    refresh();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Investigation cases</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Your cases</h1>
        </div>
        {health && (
          <div className="mono text-[11px] text-[color:var(--color-dim)]">
            backend: <span className="text-[color:var(--color-green)]">online</span> · store {health.persistence} · storage{" "}
            {health.storage_configured ? "on" : "off"} · agent {health.agent_configured ? "live" : "template"}
          </div>
        )}
      </div>

      <div className="mt-6 panel flex flex-wrap items-center gap-3 p-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && create()}
          placeholder="New case title — e.g. Dropped scaffold board, Unit 4"
          className="flex-1 rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-3 py-2 text-sm focus:border-[color:var(--color-amber)] focus:outline-none"
        />
        <button
          onClick={create}
          className="rounded-lg bg-[color:var(--color-amber)] px-5 py-2 text-sm font-medium text-[color:var(--color-bg)] hover:bg-[color:var(--color-amber-soft)]"
        >
          + Create case
        </button>
      </div>

      {error && (
        <p className="mt-4 rounded-lg border border-[color:var(--color-red)]/40 bg-[color:var(--color-red)]/10 px-4 py-3 text-sm text-[color:var(--color-red)]">
          {error} — is the FastAPI backend running and reachable at{" "}
          <span className="mono">BACKEND_INTERNAL_URL</span> (default{" "}
          <span className="mono">http://localhost:8000</span>)?
        </p>
      )}

      <div className="mt-6 space-y-2">
        {loading && <p className="text-sm text-[color:var(--color-dim)]">Loading…</p>}
        {!loading && cases.length === 0 && !error && (
          <p className="text-sm text-[color:var(--color-muted)]">No cases yet. Create one above to start testing.</p>
        )}
        {cases.map((c) => (
          <div key={c.id} className="panel flex items-center justify-between gap-4 p-4">
            <Link href={`/cases/${c.id}`} className="min-w-0 flex-1">
              <div className="truncate font-medium hover:text-[color:var(--color-amber-soft)]">{c.title}</div>
              <div className="mono mt-1 text-[11px] text-[color:var(--color-dim)]">
                {c.id} · {c.calculation_count} calc · {c.evidence_count} evidence ·{" "}
                {c.has_analysis ? <span className="text-[color:var(--color-green)]">analysed</span> : "not analysed"}
              </div>
            </Link>
            <Link href={`/cases/${c.id}`} className="rounded-md border border-[color:var(--color-line-strong)] px-3 py-1.5 text-xs hover:border-[color:var(--color-amber)]">
              Open
            </Link>
            <button onClick={() => remove(c.id)} className="text-xs text-[color:var(--color-dim)] hover:text-[color:var(--color-red)]">
              delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
