"use client";

import { useState } from "react";
import {
  EMPTY_INTAKE,
  EVIDENCE_CHECKLIST,
  type IncidentIntake,
  initialBrief,
  evidenceRegister,
  missingEvidence,
} from "@/lib/intake";
import { downloadText } from "@/lib/download";

const TEXT_FIELDS: { key: keyof IncidentIntake; label: string; placeholder: string; long?: boolean }[] = [
  { key: "title", label: "Incident title", placeholder: "e.g. Dropped scaffold board struck worker at Unit 4" },
  { key: "datetime", label: "Date & time", placeholder: "2026-05-29 14:20" },
  { key: "location", label: "Location", placeholder: "Unit 4, north platform, +12 m level" },
  { key: "activity", label: "Activity being performed", placeholder: "Scaffold dismantling under permit" },
  { key: "peopleInvolved", label: "People involved", placeholder: "Roles only — scaffolder, banksman, supervisor" },
  { key: "severity", label: "Actual severity / injuries", placeholder: "Lost-time injury — fractured forearm" },
  { key: "potentialSeverity", label: "Potential severity", placeholder: "Fatality (object passed close to head height)" },
  { key: "energySources", label: "Energy sources", placeholder: "Gravity / potential energy of board at height" },
  { key: "equipment", label: "Equipment / tools / vehicles / materials", placeholder: "Tube-and-fit scaffold, hand tools" },
  { key: "environment", label: "Environmental conditions", placeholder: "Dry, 31°C, wind 18 km/h gusting" },
  { key: "immediateActions", label: "Immediate actions taken", placeholder: "First aid, area cordoned, work stopped" },
  { key: "operationalStatus", label: "Current operational status", placeholder: "Unit 4 scaffolding suspended pending investigation" },
  { key: "narrative", label: "Narrative (as currently understood)", placeholder: "Describe the sequence as reported. Mark anything unverified.", long: true },
];

export default function IntakePage() {
  const [data, setData] = useState<IncidentIntake>(EMPTY_INTAKE);

  function set<K extends keyof IncidentIntake>(key: K, value: IncidentIntake[K]) {
    setData((d) => ({ ...d, [key]: value }));
  }

  function toggleEvidence(key: string) {
    setData((d) => ({
      ...d,
      evidenceAvailable: d.evidenceAvailable.includes(key)
        ? d.evidenceAvailable.filter((k) => k !== key)
        : [...d.evidenceAvailable, key],
    }));
  }

  const missing = missingEvidence(data);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p className="eyebrow">Incident intake</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Structure the incident, expose the gaps</h1>
      <p className="mt-3 max-w-2xl text-sm text-[color:var(--color-muted)]">
        Capture what is known, tick the evidence you actually hold, and the workspace generates an initial
        brief plus an evidence / missing-evidence register. Everything stays in your browser — nothing is sent
        anywhere.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="panel space-y-4 p-5">
          {TEXT_FIELDS.map((f) => (
            <label key={f.key} className="block">
              <span className="mb-1 block text-xs text-[color:var(--color-muted)]">{f.label}</span>
              {f.long ? (
                <textarea
                  rows={5}
                  value={data[f.key] as string}
                  onChange={(e) => set(f.key, e.target.value as never)}
                  placeholder={f.placeholder}
                  className="w-full resize-y rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-3 py-2 text-sm focus:border-[color:var(--color-amber)] focus:outline-none"
                />
              ) : (
                <input
                  value={data[f.key] as string}
                  onChange={(e) => set(f.key, e.target.value as never)}
                  placeholder={f.placeholder}
                  className="w-full rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-3 py-2 text-sm focus:border-[color:var(--color-amber)] focus:outline-none"
                />
              )}
            </label>
          ))}
        </div>

        <div className="space-y-6">
          <div className="panel p-5">
            <h3 className="eyebrow mb-3">Evidence available</h3>
            <div className="space-y-2">
              {EVIDENCE_CHECKLIST.map((e) => (
                <label key={e.key} className="flex cursor-pointer items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={data.evidenceAvailable.includes(e.key)}
                    onChange={() => toggleEvidence(e.key)}
                    className="mt-0.5 accent-[color:var(--color-amber)]"
                  />
                  <span className={data.evidenceAvailable.includes(e.key) ? "" : "text-[color:var(--color-muted)]"}>
                    {e.label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="panel p-5">
            <h3 className="eyebrow mb-2">
              Missing evidence{" "}
              <span className="rounded-full bg-[color:var(--color-red)]/15 px-2 py-0.5 text-[color:var(--color-red)]">
                {missing.length}
              </span>
            </h3>
            {missing.length === 0 ? (
              <p className="text-sm text-[color:var(--color-green)]">All listed evidence categories marked available.</p>
            ) : (
              <ul className="list-disc space-y-1.5 pl-5 text-xs text-[color:var(--color-muted)]">
                {missing.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="panel space-y-2 p-5">
            <h3 className="eyebrow mb-1">Generate artifacts</h3>
            <button
              onClick={() => downloadText("initial-incident-brief.md", initialBrief(data), "text/markdown")}
              className="w-full rounded-lg bg-[color:var(--color-amber)] px-4 py-2 text-sm font-medium text-[color:var(--color-bg)] hover:bg-[color:var(--color-amber-soft)]"
            >
              ↓ Initial incident brief (.md)
            </button>
            <button
              onClick={() => downloadText("evidence-register.md", evidenceRegister(data), "text/markdown")}
              className="w-full rounded-lg border border-[color:var(--color-line-strong)] px-4 py-2 text-sm hover:border-[color:var(--color-amber)]"
            >
              ↓ Evidence & missing-evidence register (.md)
            </button>
            <button
              onClick={() => downloadText("incident-intake.json", JSON.stringify(data, null, 2), "application/json")}
              className="w-full rounded-lg border border-[color:var(--color-line-strong)] px-4 py-2 text-sm hover:border-[color:var(--color-amber)]"
            >
              ↓ Raw intake data (.json)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
