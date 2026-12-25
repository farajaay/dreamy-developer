"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { addDays, money, nights, num, type Trip } from "@/lib/trips/model";
import { Field, Select, send } from "./fields";

type Card = {
  trip: Trip;
  version: string;
  preferred: { city: string; total: number } | null;
  lowest: number | null;
};

const EMPTY = { title: "", start: "", end: "", adults: 2, children: 0, budget: 0, kind: "holiday", keyDate: "" };

export function TripList({ cards }: { cards: Card[] }) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ text: "", bad: false });
  const active = cards.filter((c) => !c.trip.archived);
  const archived = cards.filter((c) => c.trip.archived);

  async function run(task: () => Promise<string | void>) {
    setBusy(true);
    setMessage({ text: "", bad: false });
    try {
      setMessage({ text: (await task()) || "", bad: false });
      router.refresh();
    } catch (e) {
      setMessage({ text: (e as Error).message, bad: true });
    } finally {
      setBusy(false);
    }
  }

  const open = async (body: unknown) => {
    const { id } = await send("POST", "/api/trips", body);
    location.assign(`/trips/${id}`);
  };

  function copy(trip: Trip) {
    const title = prompt("Name for the copy", `${trip.title} (copy)`)?.trim();
    if (title) run(() => open({ title, copyOf: trip.id }));
  }

  async function restore(input: File) {
    const text = await input.text();
    if (confirm("Import this backup? Trips it matches will be replaced; earlier versions stay in the file history."))
      run(async () => (await send("POST", "/api/trips/import", text)).message);
  }

  const card = ({ trip, version, preferred, lowest }: Card) => (
    <article className="panel tripcard" key={trip.id}>
      <h2><a href={`/trips/${trip.id}`}>{trip.icon} {trip.title}</a></h2>
      <p>
        {trip.start} → {trip.end} · {nights(trip)} nights<br />
        {trip.adults} adults · {trip.children} children · {money(trip.budget)}
      </p>
      <p>
        {preferred
          ? <>Preferred: <b>{preferred.city}</b> · {money(preferred.total)}</>
          : lowest !== null
            ? <>{trip.short.length} shortlisted · from <b>{money(lowest)}</b></>
            : "No shortlist yet"}
      </p>
      <div className="cardactions">
        <a className="open" href={`/trips/${trip.id}`}>Open</a>
        <button className="secondary" disabled={busy} onClick={() => copy(trip)}>Copy</button>
        <button
          className="secondary" disabled={busy}
          onClick={() => run(async () => {
            await send("PUT", `/api/trips/${trip.id}`, { trip: { ...trip, archived: !trip.archived }, version });
          })}
        >
          {trip.archived ? "Restore" : "Archive"}
        </button>
      </div>
    </article>
  );

  return (
    <>
      {message.text && <p className={message.bad ? "alert" : "notice"} role="status">{message.text}</p>}
      <div className="tripgrid">
        {active.map(card)}
        {!active.length && <p className="panel empty">No trips yet. Create one below, or import a backup.</p>}
      </div>

      <details className="panel setup" open={!active.length}>
        <summary>+ New trip</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.start || form.end <= form.start)
              return setMessage({ text: "Choose a departure date and a later return date.", bad: true });
            run(() => open(form));
          }}
        >
          <div className="dialoggrid">
            <Field label="Trip name" value={form.title} onCommit={(title) => setForm({ ...form, title })} />
            <Field label="Departure" type="date" value={form.start}
              onCommit={(start) => setForm({ ...form, start, end: form.end > start || !/^20/.test(start) ? form.end : addDays(start, 4) })} />
            <Field label="Return" type="date" value={form.end} onCommit={(end) => setForm({ ...form, end })} />
            <Field label="Adults" type="number" value={form.adults} onCommit={(v) => setForm({ ...form, adults: num(v) })} />
            <Field label="Children" type="number" value={form.children} onCommit={(v) => setForm({ ...form, children: num(v) })} />
            <Field label="Budget (SAR)" type="number" value={form.budget} onCommit={(v) => setForm({ ...form, budget: num(v) })} />
            <Select label="Trip type" value={form.kind} onCommit={(kind) => setForm({ ...form, kind })}
              options={[["holiday", "Holiday break"], ["event", "Built around one date"]]} />
            {form.kind === "event" && (
              <Field label="Key date" type="date" value={form.keyDate} onCommit={(keyDate) => setForm({ ...form, keyDate })} />
            )}
          </div>
          <button className="primary" style={{ marginTop: 14 }} disabled={busy || !form.title.trim()}>
            {busy ? "Working…" : "Create trip"}
          </button>
        </form>
      </details>

      {archived.length > 0 && (
        <details className="panel setup">
          <summary>Archived · {archived.length}</summary>
          <div className="tripgrid" style={{ margin: "14px 0 0" }}>{archived.map(card)}</div>
        </details>
      )}

      <button className="plain" disabled={busy} onClick={() => file.current?.click()}>Import a backup</button>
      <input
        ref={file} type="file" accept="application/json,.json" hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) restore(f);
        }}
      />
    </>
  );
}
