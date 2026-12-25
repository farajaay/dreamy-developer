"use client";

import { useId, useState } from "react";
import { safeUrl } from "@/lib/trips/model";

type Props = {
  label: string;
  value: string | number;
  /** Return an error message to reject the value. */
  onCommit: (value: string) => string | void;
  type?: "text" | "number" | "date" | "url";
  max?: number;
  min?: number | string;
  className?: string;
};

/** Commits as you type; shows the raw text while focused so "" and "1." are typeable. */
export function Field({ label, value, onCommit, type = "text", className = "", ...rest }: Props) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id} type={type} value={draft ?? String(value)}
        inputMode={type === "number" ? "decimal" : undefined}
        min={type === "number" ? 0 : rest.min} max={rest.max} step={type === "number" ? "any" : undefined}
        aria-invalid={error ? true : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          setError(onCommit(e.target.value) || "");
        }}
        onBlur={() => { setDraft(null); setError(""); }}
      />
      {error && <span className="fielderror" role="alert">{error}</span>}
    </div>
  );
}

export function Area({ label, value, onCommit, rows = 3, className = "" }: {
  label: string; value: string; onCommit: (v: string) => void; rows?: number; className?: string;
}) {
  const id = useId();
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={rows} value={value} onChange={(e) => onCommit(e.target.value)} />
    </div>
  );
}

export function Select({ label, value, options, onCommit }: {
  label: string; value: string; options: [string, string][]; onCommit: (v: string) => void;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onCommit(e.target.value)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </div>
  );
}

export function External({ label, url }: { label: string; url: string }) {
  const href = safeUrl(url);
  return href ? <a href={href} target="_blank" rel="noopener noreferrer">{label}</a> : null;
}

/** JSON request to the trips API; throws an Error with `status` on failure. */
export async function send(method: string, url: string, body: unknown) {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  } catch {
    throw Object.assign(new Error("You seem to be offline."), { status: 0 });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? "Something went wrong."), { status: res.status });
  return data;
}

export function download(name: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
