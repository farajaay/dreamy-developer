"use client";

import { useState, type MouseEvent } from "react";
import {
  addDays, assess, blankDestination, careNeeded, confirmed, isDate, money, nights, num, REGIONS,
  toOverride, tripOptions, visibleChecks,
  type CheckKey, type Destination, type Option, type Trip,
} from "@/lib/trips/model";
import { DestinationEditor } from "./DestinationEditor";
import { Area, download, External, Field, Select } from "./fields";
import { useTripFile, type SaveState } from "./useTripFile";

const SAVE_TEXT: Record<SaveState, string> = {
  saved: "All changes saved", unsaved: "Unsaved changes…", saving: "Saving…",
  conflict: "Not saved", error: "Not saved",
};
const CARE_LISTED = ["Babysitting listed", "Written quote received", "Verified by me"];

export function Planner({ initial, version, catalogue, tabs }: {
  initial: Trip;
  version: string;
  catalogue: Destination[];
  tabs: { id: string; title: string; icon: string; start: string }[];
}) {
  const { trip, change, save, state, error, dirty } = useTripFile(initial, version);
  const [editing, setEditing] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState("all");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("priority");
  const [newCheck, setNewCheck] = useState("");

  const event = trip.kind === "event";
  const care = careNeeded(trip);
  const options = tripOptions(catalogue, trip).map((o) => ({ o, a: assess(o, trip) }));
  const rank = (id: string) => (trip.short.includes(id) ? trip.short.indexOf(id) : 999);
  const short = options.filter(({ o }) => trip.short.includes(o.id)).sort((x, y) => rank(x.o.id) - rank(y.o.id));
  const byCost = [...short].sort((x, y) => x.a.c.total - y.a.c.total);
  const chosen = options.find(({ o }) => o.id === trip.choice);
  const edited = options.find(({ o }) => o.id === editing)?.o;

  const query = search.trim().toLowerCase();
  const rows = options
    .filter(({ o }) => region === "all" || o.region === region)
    .filter(({ o }) => `${o.city} ${o.country} ${o.hotel} ${o.tag}`.toLowerCase().includes(query))
    .filter(({ o, a }) =>
      filter === "short" ? trip.short.includes(o.id)
        : filter === "under" ? !a.over
          : filter === "care" ? CARE_LISTED.includes(o.care) : true)
    .sort((x, y) =>
      sort === "name" ? x.o.city.localeCompare(y.o.city)
        : (sort === "priority" ? rank(x.o.id) - rank(y.o.id) : 0) || x.a.c.total - y.a.c.total);

  const star = (id: string) =>
    change((t) => ({ short: t.short.includes(id) ? t.short.filter((x) => x !== id) : [...t.short, id] }));

  const setDate = (key: "start" | "end") => (v: string) => {
    if (!isDate(v)) return "Enter a full date.";
    if (key === "end" && v <= trip.start) return "Return must be after departure.";
    change(key === "start" ? { start: v, end: trip.end > v ? trip.end : addDays(v, nights(trip)) } : { end: v });
  };

  function addDestination() {
    const id = `custom-${Date.now()}`;
    change((t) => ({
      custom: [...t.custom, blankDestination(id)],
      overrides: { ...t.overrides, [id]: { transferB: 0, visains: 0, eventCost: 0 } },
    }));
    setEditing(id);
  }

  function saveDestination(o: Option, reason: string) {
    const d = [...catalogue, ...trip.custom].find((x) => x.id === o.id);
    if (!d) return;
    change((t) => ({
      overrides: { ...t.overrides, [o.id]: toOverride(o, d, t) },
      reasons: { ...t.reasons, [o.id]: reason },
    }));
    setEditing(null);
  }

  function removeDestination(id: string) {
    change((t) => ({
      removed: [...t.removed, id],
      short: t.short.filter((x) => x !== id),
      choice: t.choice === id ? "" : t.choice,
    }));
    setEditing(null);
  }

  // Full page loads between trips: a cached page would carry an outdated file version.
  async function leave(e: MouseEvent<HTMLAnchorElement>) {
    if (!dirty || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const href = e.currentTarget.href;
    await save();
    location.assign(href); // if the save failed, the browser asks before leaving
  }

  const backup = () => download(`${trip.id}.json`, trip);
  const gate = (o: Option, label: string, key: CheckKey) => (
    <span className={`badge ${confirmed(o, key, trip) ? "good" : "pending"}`}>
      {label}: {confirmed(o, key, trip) ? "confirmed" : "unknown"}
    </span>
  );
  const verdict = (o: Option, over: boolean) =>
    over ? "Over budget" : confirmed(o, "costCheck", trip) ? "Within budget · quote recorded" : "Within allowance · quote unverified";

  return (
    <>
      <header className="topbar">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- see leave() */}
        <a href="/trips" onClick={leave} className="brand" style={{ color: "inherit", textDecoration: "none" }}>
          <span className="logo" aria-hidden>✦</span>
          <span><b>Trip Atlas</b><small>ALL TRIPS</small></span>
        </a>
        <div className="topright">
          <span className={`savestate ${error ? "bad" : ""}`} role="status">{SAVE_TEXT[state]}</span>
          {dirty && state !== "conflict" && (
            <button className="plain" onClick={save} disabled={state === "saving"}>Save now</button>
          )}
          <button className="plain" onClick={backup}>Backup</button>
        </div>
      </header>

      <div className="page">
        {error && (
          <div className="alert" role="alert">
            {state === "conflict" ? (
              <>
                <span><b>{error}</b> Your edits here are not saved. Download them first if you want to keep a copy.</span>
                <button className="plain" onClick={backup}>Download my version</button>
                <button className="plain" onClick={() => {
                  if (confirm("Load the latest version? Your unsaved edits on this page will be lost.")) location.reload();
                }}>Load the latest</button>
              </>
            ) : (
              <span><b>Not saved.</b> {error} Your edits are still on this page.{" "}
                {error.includes("Sign in") && <a href="/trips/login" target="_blank">Sign in in a new tab</a>}
              </span>
            )}
          </div>
        )}

        <nav className="tabs" aria-label="Trips">
          {tabs.map((t) => (
            <a key={t.id} href={`/trips/${t.id}`} onClick={leave} className={`tab ${t.id === trip.id ? "active" : ""}`}
              aria-current={t.id === trip.id ? "page" : undefined}>
              <span className="tabicon" aria-hidden>{t.id === trip.id ? trip.icon : t.icon}</span>
              <span><b>{t.id === trip.id ? trip.title : t.title}</b><small>{t.id === trip.id ? trip.start : t.start}</small></span>
            </a>
          ))}
        </nav>

        <section className="panel settings" aria-label="Trip basics">
          <Field label="Departure" type="date" value={trip.start} onCommit={setDate("start")} />
          <Field label="Return" type="date" value={trip.end} onCommit={setDate("end")} />
          <Field label="Adults" type="number" max={20} value={trip.adults}
            onCommit={(v) => { const n = Math.round(num(v)); if (n < 1 || n > 20) return "1 to 20"; change({ adults: n }); }} />
          <Field label="Children" type="number" max={20} value={trip.children}
            onCommit={(v) => { const n = Math.round(num(v)); if (n > 20) return "0 to 20"; change({ children: n }); }} />
          <Field label="Budget (SAR)" type="number" value={trip.budget} onCommit={(v) => change({ budget: num(v) })} />
          <Select label="Departure airport" value={trip.origin}
            onCommit={(v) => change({ origin: v as Trip["origin"] })}
            options={[["best", "Cheaper total"], ["DMM", "Dammam (DMM)"], ["BAH", "Bahrain (BAH)"]]} />
          {trip.children > 0 && (
            <Field label="Children’s ages" value={trip.childAges} onCommit={(v) => change({ childAges: v })} />
          )}
          <div className="field"><label>Trip length</label><b style={{ padding: "10px 0" }}>{nights(trip)} nights</b></div>
        </section>

        {(event || trip.notice) && (
          <div className="notice prewrap">
            {event && trip.keyDate && <><b>{trip.keyDateLabel || "Key date"}: {trip.keyDate}.</b> </>}
            {care && trip.careWindow && <>Childcare goal: all children{trip.childAges && `, ages ${trip.childAges}`}, {trip.careWindow}. Written confirmation required. </>}
            {trip.notice}
          </div>
        )}

        <details className="panel setup">
          <summary>Trip settings</summary>
          <div className="dialoggrid">
            <Field label="Trip name" value={trip.title} onCommit={(v) => { if (!v.trim()) return "Give the trip a name."; change({ title: v }); }} />
            <Field label="Icon" value={trip.icon} onCommit={(v) => change({ icon: v.slice(0, 8) })} />
            <Select label="Trip type" value={trip.kind} onCommit={(v) => change({ kind: v as Trip["kind"] })}
              options={[["holiday", "Holiday break"], ["event", "Built around one date"]]} />
            {event && (
              <>
                <Field label="Key date" type="date" value={trip.keyDate}
                  onCommit={(v) => { if (v && !isDate(v)) return "Enter a full date."; change({ keyDate: v }); }} />
                <Field label="Key date name" value={trip.keyDateLabel} onCommit={(v) => change({ keyDateLabel: v })} />
                <Field label="Childcare hours needed" value={trip.careWindow} onCommit={(v) => change({ careWindow: v })} />
              </>
            )}
            <Area label="Reminder shown above" className="span3" rows={2} value={trip.notice} onCommit={(v) => change({ notice: v })} />
            <Area label="Reference notes" className="span3" value={trip.reference} onCommit={(v) => change({ reference: v })} />
          </div>
        </details>

        <section className="metrics" aria-label="Summary">
          <div className="metric highlight"><span className="label">Trip budget</span><strong>{money(trip.budget)}</strong>
            <small>{nights(trip)} nights · {trip.adults + trip.children} travelers</small></div>
          <div className="metric"><span className="label">Lowest shortlist estimate</span>
            <strong>{byCost[0] ? money(byCost[0].a.c.total) : "—"}</strong>
            <small>{byCost[0] ? `${byCost[0].o.city} · ${byCost[0].a.c.choice}` : "Add shortlisted options"}</small></div>
          <div className="metric"><span className="label">Budget fit · provisional</span>
            <strong>{short.filter((x) => !x.a.over).length} / {short.length}</strong><small>Estimates, not confirmed totals</small></div>
          <div className="metric"><span className="label">Decision ready</span>
            <strong>{short.filter((x) => x.a.ready).length} / {short.length}</strong>
            <small>{chosen ? `Preferred: ${chosen.o.city} · ${money(chosen.a.c.total)}` : "Needs every check and budget fit"}</small></div>
        </section>

        <section className="panel focus">
          <div className="focushead"><h2>Shortlist</h2><span className="badge">{short.length} active options</span></div>
          <div className="focusgrid">
            {short.map(({ o, a }) => {
              const room = trip.budget - a.c.total;
              return (
                <article className="focuscard" key={o.id}>
                  <div className="focuscardtop">
                    <div><h3>{o.city}</h3><p>{o.hotel}</p></div>
                    <button className="star on" onClick={() => star(o.id)} aria-label={`Remove ${o.city} from shortlist`}>★</button>
                  </div>
                  {trip.reasons[o.id] && <p className="reason">{trip.reasons[o.id]}</p>}
                  <div className="comparecost">
                    <strong>{money(a.c.total)}</strong>
                    <span className={`badge ${a.over ? "bad" : confirmed(o, "costCheck", trip) ? "good" : "pending"}`}>
                      {a.over ? "Over" : "Headroom"} {money(Math.abs(room))}
                    </span>
                  </div>
                  <div className="budgetbar" aria-hidden>
                    <i style={{
                      width: `${trip.budget ? Math.min(100, (a.c.total / trip.budget) * 100) : 100}%`,
                      background: a.over ? "#ad5835" : "#007d80",
                    }} />
                  </div>
                  <div className="routecost">
                    {o.travelMode === "Road" ? "Road estimate · no flights" : `DMM ${money(a.c.allD)} · BAH ${money(a.c.allB)}`}
                  </div>
                  <p className="costbasis">{verdict(o, a.over)} · {a.c.choice}</p>
                  <div className="gatechips">
                    {gate(o, "Hotel", "hotelCheck")}{gate(o, "Visa", "visaCheck")}
                    {gate(o, event ? "Event" : "Activities", "eventCheck")}{care && gate(o, "Care", "careCheck")}
                  </div>
                  {care && o.sitter && <p className="carehint">{o.sitter}</p>}
                  <div className="focusfoot">
                    <span className={`badge ${a.ready ? "good" : "pending"}`} title={a.gaps.join(", ")}>
                      {a.ready ? "Ready for decision" : a.gaps.length ? `${a.gaps.length} open checks` : "Budget exception"}
                    </span>
                    <button className="open" onClick={() => setEditing(o.id)}>Review &amp; verify</button>
                  </div>
                </article>
              );
            })}
            {!short.length && <p className="empty">No shortlist yet. Star a destination in the explorer below.</p>}
          </div>
        </section>

        {trip.reference && <div className="notice benchmark prewrap">{trip.reference}</div>}

        <div className="work">
          <details className="panel comparison" open={!short.length}>
            <summary className="explorer-summary">Explore all destinations · {options.length}</summary>
            <div className="sectionhead">
              <p>Star any option to shortlist it.</p>
              <button className="primary" onClick={addDestination}>+ Add destination</button>
            </div>
            <div className="filters">
              <input type="search" placeholder="Search" aria-label="Search destinations" value={search} onChange={(e) => setSearch(e.target.value)} />
              <select aria-label="Region" value={region} onChange={(e) => setRegion(e.target.value)}>
                <option value="all">All regions</option>
                {REGIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <select aria-label="Filter" value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="all">All destinations</option><option value="short">Shortlisted</option>
                <option value="under">Within budget</option><option value="care">Hotel lists childcare</option>
              </select>
              <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="priority">Shortlist first</option><option value="cost">Lowest total first</option>
                <option value="name">Destination A–Z</option>
              </select>
            </div>
            {rows.length ? (
              <div className="tablewrap"><table>
                <thead><tr><th>Save</th><th>Destination / hotel</th><th>DMM total</th><th>BAH total</th><th>Trip estimate</th><th>Budget</th><th>Evidence</th><th><span className="sr-only">Details</span></th></tr></thead>
                <tbody>{rows.map(({ o, a }) => {
                  const on = trip.short.includes(o.id);
                  const road = o.travelMode === "Road";
                  return (
                    <tr key={o.id}>
                      <td><button className={`star ${on ? "on" : ""}`} aria-pressed={on} aria-label={`Shortlist ${o.city}`} onClick={() => star(o.id)}>{on ? "★" : "☆"}</button></td>
                      <td><div className="citycell">
                        <span className={`cityicon ${o.theme === "city" || o.theme === "mountain" ? o.theme : ""}`} aria-hidden>{o.theme === "sea" ? "☀" : o.theme === "mountain" ? "▲" : "▥"}</span>
                        <div><span className="cityname">{o.city}</span><span className="hotelname">{o.hotel}</span><span className="sub">{o.country}</span></div>
                      </div></td>
                      <td>{road ? "Road only" : money(a.c.allD)}</td>
                      <td>{road ? "No flight" : money(a.c.allB)}</td>
                      <td><span className="cost">{money(a.c.total)}</span><span className="sub">{a.c.choice} · {o.status}</span></td>
                      <td><span className={`badge ${a.over ? "bad" : confirmed(o, "costCheck", trip) ? "good" : "pending"}`}>{a.over ? "Over" : "Under"} {money(Math.abs(trip.budget - a.c.total))}</span></td>
                      <td><span className={`badge ${a.ready ? "good" : "pending"}`}>{a.ready ? "Ready" : `${a.gaps.length} open checks`}</span></td>
                      <td><button className="open" onClick={() => setEditing(o.id)}>Details</button></td>
                    </tr>
                  );
                })}</tbody>
              </table></div>
            ) : <div className="empty">No destinations match this filter.</div>}
            {trip.removed.length > 0 && (
              <p className="tablefoot">{trip.removed.length} removed from this trip.{" "}
                <button className="secondary" onClick={() => change({ removed: [] })}>Bring them back</button></p>
            )}
          </details>

          <aside>
            <section className="panel decision">
              <div className="sectionhead"><div><h2>Decision board</h2><p>Record a preference without making reservations.</p></div></div>
              <label htmlFor="choice">Preferred option (not booked)</label>
              <select id="choice" value={trip.choice} onChange={(e) => change({ choice: e.target.value })}>
                <option value="">Still deciding</option>
                {options.map(({ o }) => <option key={o.id} value={o.id}>{o.city}</option>)}
              </select>
              <label htmlFor="notes">Decision notes</label>
              <textarea id="notes" rows={4} placeholder="Why this option? What is still missing?" value={trip.notes} onChange={(e) => change({ notes: e.target.value })} />
              {byCost.map(({ o, a }) => <div className="shortitem" key={o.id}><span>{o.city}</span><b>{money(a.c.total)}</b></div>)}
            </section>
            <section className="panel checklist">
              <h2>Before committing</h2>
              {visibleChecks(trip).map((c) => (
                <div className="checkrow" key={c.id}>
                  <label>
                    <input type="checkbox" checked={c.done}
                      onChange={(e) => { const done = e.target.checked; change((t) => ({ checks: t.checks.map((x) => (x.id === c.id ? { ...x, done } : x)) })); }} />
                    <span>{c.text}</span>
                  </label>
                  <button className="iconbtn" aria-label={`Delete: ${c.text}`}
                    onClick={() => confirm("Delete this checklist item?") && change((t) => ({ checks: t.checks.filter((x) => x.id !== c.id) }))}>×</button>
                </div>
              ))}
              <form className="addrow" onSubmit={(e) => {
                e.preventDefault();
                const text = newCheck.trim();
                if (!text) return;
                const id = `c${Date.now()}`;
                change((t) => ({ checks: [...t.checks, { id, text, done: false }] }));
                setNewCheck("");
              }}>
                <input aria-label="New checklist item" placeholder="Add an item" value={newCheck} onChange={(e) => setNewCheck(e.target.value)} />
                <button className="secondary">Add</button>
              </form>
            </section>
          </aside>
        </div>

        <details className="panel sources">
          <summary>Sources &amp; planning assumptions</summary>
          <p>
            Costs are editable budgeting assumptions, not live fares, quotes or reservations. Flights are per
            person round trip, rooms per night, meals per group per night, everything else per trip. Children
            are budgeted at the adult fare. Check visa, childcare and event details with the provider.
          </p>
          <ul>{trip.sources.map((s) => <li key={s.url + s.label}><External label={s.label} url={s.url} /></li>)}</ul>
        </details>
      </div>

      {edited && (
        <DestinationEditor key={edited.id} option={edited} trip={trip} reason={trip.reasons[edited.id] ?? ""}
          onSave={saveDestination} onRemove={() => removeDestination(edited.id)} onClose={() => setEditing(null)} />
      )}
    </>
  );
}
