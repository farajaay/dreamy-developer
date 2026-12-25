"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Trip } from "@/lib/trips/model";
import { send } from "./fields";

export type SaveState = "saved" | "unsaved" | "saving" | "conflict" | "error";

const AUTOSAVE_MS = 3000;

/**
 * Holds the open trip and writes it back to its file: edits are batched for a
 * few seconds, saves never overlap, and a conflict stops saving until resolved.
 */
export function useTripFile(initial: Trip, initialVersion: string) {
  const [trip, setTrip] = useState(initial);
  const [state, setState] = useState<SaveState>("saved");
  const [error, setError] = useState("");
  const latest = useRef(initial);
  const version = useRef(initialVersion);
  const saving = useRef(false);
  const blocked = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    if (saving.current || blocked.current) return;
    saving.current = true;
    let sent: Trip;
    try {
      do {
        sent = latest.current;
        setState("saving");
        const result = await send("PUT", `/api/trips/${sent.id}`, { trip: sent, version: version.current });
        version.current = result.version;
      } while (sent !== latest.current);
      setError("");
      setState("saved");
    } catch (e) {
      const { status, message } = e as Error & { status?: number };
      blocked.current = status === 409;
      setState(status === 409 ? "conflict" : "error");
      setError(message);
    } finally {
      saving.current = false;
    }
  }, []);

  const change = useCallback((patch: Partial<Trip> | ((t: Trip) => Partial<Trip>)) => {
    const now = latest.current;
    latest.current = { ...now, ...(typeof patch === "function" ? patch(now) : patch) };
    setTrip(latest.current);
    if (blocked.current) return;
    if (!saving.current) setState("unsaved");
    clearTimeout(timer.current);
    timer.current = setTimeout(save, AUTOSAVE_MS);
  }, [save]);

  const dirty = state !== "saved";
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    // Phones may never fire beforeunload, so save when the page is hidden too.
    const hide = () => { if (document.visibilityState === "hidden") save(); };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [dirty, save]);

  return { trip, change, save, state, error, dirty };
}
