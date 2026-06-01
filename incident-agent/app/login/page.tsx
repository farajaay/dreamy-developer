"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BASE_PATH } from "@/lib/api";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const from = params.get("from") || "/";
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${BASE_PATH}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error((b as { error?: string }).error || "Sign-in failed.");
      }
      router.replace(from);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-sm flex-col justify-center px-4">
      <div className="grid-bg panel p-8">
        <p className="eyebrow">Incident investigation agent</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Restricted access</h1>
        <p className="mt-2 text-sm text-[color:var(--color-muted)]">
          Enter the password to continue. This uses the same credentials as the main site.
        </p>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            placeholder="Password"
            className="w-full rounded-lg border border-[color:var(--color-line-strong)] bg-[color:var(--color-bg)] px-3 py-2.5 text-sm focus:border-[color:var(--color-amber)] focus:outline-none"
          />
          {error && <p className="text-xs text-[color:var(--color-red)]">{error}</p>}
          <button
            type="submit"
            disabled={busy || !password}
            className="w-full rounded-lg bg-[color:var(--color-amber)] px-4 py-2.5 text-sm font-medium text-[color:var(--color-bg)] hover:bg-[color:var(--color-amber-soft)] disabled:opacity-50"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
