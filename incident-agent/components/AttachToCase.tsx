"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type CaseSummary } from "@/lib/api";

const ACTIVE_KEY = "iia.activeCaseId";

/**
 * Reusable control that lets the standalone /physics and /reconstruct pages
 * write the current calculation into a saved case. Tracks an "active case" in
 * localStorage so the choice persists across pages, and degrades quietly when
 * the backend is unreachable.
 */
export function AttachToCase({
  calculatorId,
  inputs,
  what = "calculation",
}: {
  calculatorId: string;
  inputs: Record<string, number>;
  what?: string;
}) {
  const [cases, setCases] = useState<CaseSummary[] | null>(null);
  const [activeId, setActiveId] = useState<string>("");
  const [newTitle, setNewTitle] = useState("");
  const [status, setStatus] = useState<{ kind: "idle" | "ok" | "err"; msg?: string }>({ kind: "idle" });
  const [busy, setBusy] = useState(false);

  async function refresh() {
    try {
      const list = await api.listCases();
      setCases(list);
      const saved = typeof window !== "undefined" ? localStorage.getItem(ACTIVE_KEY) : null;
      if (saved && list.some((c) => c.id === saved)) setActiveId(saved);
      else if (list.length && !activeId) setActiveId(list[0].id);
    } catch {
      setCases([]); // backend offline -> render the "offline" hint
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function choose(id: string) {
    setActiveId(id);
    setStatus({ kind: "idle" });
    if (typeof window !== "undefined") localStorage.setItem(ACTIVE_KEY, id);
  }

  async function createAndChoose() {
    if (!newTitle.trim()) return;
    setBusy(true);
    try {
      const created = await api.createCase(newTitle.trim());
      setNewTitle("");
      await refresh();
      choose(created.id);
    } catch (e) {
      setStatus({ kind: "err", msg: e instanceof Error ? e.message : "Create failed." });
    } finally {
      setBusy(false);
    }
  }

  async function attach() {
    if (!activeId) return;
    setBusy(true);
    setStatus({ kind: "idle" });
    try {
      await api.addCalculation(activeId, calculatorId, inputs);
      await refresh();
      setStatus({ kind: "ok", msg: `Attached to case ${activeId}.` });
    } catch (e) {
      setStatus({ kind: "err", msg: e instanceof Error ? e.message : "Attach failed." });
    } finally {
      setBusy(false);
    }
  }

  if (cases === null) return null; // still loading
  if (cases.length === 0 && status.kind !== "err") {
    return (
      <div className="rounded-lg border border-[color:var(--color-line)] p-3 text-xs text-[color:var(--color-muted)]">
        No cases yet (or backend offline). Create one to attach this {what}:
        <div className="mt-2 flex gap-2">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="New case title"
            className="flex-1 rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 focus:border-[color:var(--color-amber)] focus:outline-none"
          />
          <button onClick={createAndChoose} disabled={busy} className="rounded-lg bg-[color:var(--color-amber)] px-3 py-1.5 font-medium text-[color:var(--color-bg)] disabled:opacity-50">
            Create
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[color:var(--color-line)] p-3 text-xs">
      <div className="mb-2 flex items-center justify-between">
        <span className="eyebrow">Attach this {what} to a case</span>
        {activeId && <Link href={`/cases/${activeId}`} className="mono text-[color:var(--color-amber)]">open case →</Link>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={activeId}
          onChange={(e) => choose(e.target.value)}
          className="rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 focus:border-[color:var(--color-amber)] focus:outline-none"
        >
          {cases.map((c) => (
            <option key={c.id} value={c.id} className="bg-[color:var(--color-panel)]">
              {c.title} ({c.calculation_count} calc)
            </option>
          ))}
        </select>
        <button onClick={attach} disabled={busy || !activeId} className="rounded-lg bg-[color:var(--color-amber)] px-4 py-1.5 font-medium text-[color:var(--color-bg)] hover:bg-[color:var(--color-amber-soft)] disabled:opacity-50">
          {busy ? "Attaching…" : "+ Attach"}
        </button>
        <span className="text-[color:var(--color-dim)]">or</span>
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && createAndChoose()}
          placeholder="new case…"
          className="w-32 rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-2 py-1.5 focus:border-[color:var(--color-amber)] focus:outline-none"
        />
        <button onClick={createAndChoose} disabled={busy || !newTitle.trim()} className="rounded-lg border border-[color:var(--color-line-strong)] px-3 py-1.5 hover:border-[color:var(--color-amber)] disabled:opacity-50">
          create
        </button>
      </div>
      {status.kind === "ok" && <p className="mt-2 text-[color:var(--color-green)]">✓ {status.msg}</p>}
      {status.kind === "err" && <p className="mt-2 text-[color:var(--color-red)]">{status.msg}</p>}
    </div>
  );
}
