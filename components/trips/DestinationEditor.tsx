"use client";

import { useEffect, useRef, useState } from "react";
import {
  CHECK_KEYS, isCurrent, money, num, totals,
  type CheckKey, type CostKey, type Option, type TextKey, type Trip,
} from "@/lib/trips/model";
import { Area, External, Field, Select } from "./fields";

const flightSearch = (o: Option, t: Trip, from: string) =>
  "https://www.google.com/travel/flights?q=" +
  encodeURIComponent(
    `Flights from ${from} to ${o.code} ${t.start} returning ${t.end} ${t.adults} adults ${t.children} children`,
  );

export function DestinationEditor({ option, trip, reason, onSave, onRemove, onClose }: {
  option: Option;
  trip: Trip;
  reason: string;
  onSave: (o: Option, reason: string) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [why, setWhy] = useState(reason);
  const [error, setError] = useState("");
  // Confirmations made for other dates, travelers or routes start again as unknown.
  const [d, setD] = useState<Option>(() =>
    isCurrent(option, trip)
      ? option
      : { ...option, ...Object.fromEntries(CHECK_KEYS.map((k) => [k, "Unverified"])) },
  );
  useEffect(() => { dialog.current?.showModal(); }, []);

  const event = trip.kind === "event";
  const c = totals(d, trip);
  const text = (label: string, key: TextKey, type: "text" | "url" | "date" = "text", className = "") => (
    <Field label={label} type={type} className={className} value={d[key]} onCommit={(v) => setD((o) => ({ ...o, [key]: v }))} />
  );
  const cost = (label: string, key: CostKey) => (
    <Field label={label} type="number" value={d[key]} onCommit={(v) => setD((o) => ({ ...o, [key]: num(v) }))} />
  );
  const area = (label: string, key: TextKey, wide = false, rows = 3) => (
    <Area label={label} rows={rows} className={wide ? "span2" : ""} value={d[key]} onCommit={(v) => setD((o) => ({ ...o, [key]: v }))} />
  );
  const check = (label: string, key: CheckKey) => (
    <Select label={label} value={d[key]} onCommit={(v) => setD((o) => ({ ...o, [key]: v }))}
      options={[["Unverified", "Unknown / not confirmed"], ["Confirmed", "Confirmed by me"]]} />
  );
  const choose = (label: string, key: TextKey, values: string[]) => (
    <Select label={label} value={d[key]} onCommit={(v) => setD((o) => ({ ...o, [key]: v }))}
      options={[...new Set([...values, d[key]])].map((v) => [v, v])} />
  );

  function submit() {
    if (!d.city.trim() || !d.hotel.trim()) return setError("Destination and hotel are required.");
    if (d.rooms < 1) return setError("Enter at least one room.");
    if (CHECK_KEYS.some((k) => d[k] === "Confirmed") && (!d.proof.trim() || !d.quoteDate))
      return setError("Add an evidence reference and the “Quote checked on” date before confirming anything.");
    onSave(d, why.trim());
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-label={`Details for ${option.city}`}>
      <div className="dialoghead">
        <div><h2>{d.city}</h2><p className="tiny">{d.country}{d.country && " · "}{trip.title}</p></div>
        <button className="secondary" onClick={onClose}>Close</button>
      </div>
      <div className="dialogbody">
        <h3>Destination &amp; booking research</h3>
        <div className="dialoggrid">
          {text("Destination", "city")}{text("Country", "country")}{text("Arrival airport code", "code")}
          {text("Hotel candidate", "hotel", "text", "span2")}{text("Hotel link", "hotelUrl", "url")}
        </div>
        <div className="linkrow">
          {d.travelMode !== "Road" && (
            <>
              <External label="Search DMM flights" url={d.flightDUrl || flightSearch(d, trip, "DMM")} />
              <External label="Search BAH flights" url={d.flightBUrl || flightSearch(d, trip, "BAH")} />
            </>
          )}
          <External label="Hotel website" url={d.hotelUrl} />
          <External label="Visa authority" url={d.visaUrl} />
          <External label={event ? "Event website" : "Destination guide"} url={d.eventUrl} />
          <External label="Event announcement" url={d.eventSource} />
          <External label="Additional link" url={d.extraUrl} />
        </div>
        <div className="dialoggrid two">
          {text("DMM quote / booking link", "flightDUrl", "url")}
          {text("BAH quote / booking link", "flightBUrl", "url")}
          <Area label="Why it’s on the list" rows={2} className="span2" value={why} onCommit={setWhy} />
        </div>

        <h3>Cost estimate · SAR</h3>
        <div className="dialoggrid">
          {cost("DMM round trip / person", "flightD")}{cost("BAH round trip / person", "flightB")}
          {choose("Transport basis", "travelMode", ["Flight", "Road", "Other"])}
          {cost("Room / night", "hotelRate")}{cost("Rooms", "rooms")}{cost("Meals / group / night", "meal")}
          {cost(event ? "Event / trip" : "Activities / trip", "eventCost")}
          {cost("DMM transfer or road cost / group", "transferD")}{cost("BAH transfer / group", "transferB")}
          {cost("Childcare / trip", "childcare")}{cost("Visa & insurance / trip", "visains")}
          {cost("Optional extras / trip", "extras")}{cost("Contingency (%)", "buffer")}
        </div>
        <h3>Live cost breakdown</h3>
        <div className="breakdown">
          {([
            ["Flights", c.flight], ["Hotel", c.hotel], ["Meals", c.meals], ["Event / activities", c.event],
            ["Transfers", c.transfer], ["Childcare", c.care], ["Visa & insurance", c.visa],
            ["Optional extras", c.extras], ["Contingency", c.buffer],
          ] as const).map(([label, v]) => <div key={label}>{label}<b>{money(v)}</b></div>)}
        </div>

        <h3>Evidence and remaining unknowns</h3>
        <div className="infobox">
          Confirm each item for the dates, travelers and route shown. If those change later, the
          confirmations reset. A listing or advert alone is not confirmation.
        </div>
        <div className="dialoggrid two">
          {check("Complete all-in quote (selected route)", "costCheck")}
          {check("Hotel, dates and occupancy", "hotelCheck")}
          {check("Entry / visa for every traveler", "visaCheck")}
          {check(event ? "Event access, ages, price and availability" : "Activities, price and availability", "eventCheck")}
          {check(`Childcare${trip.careWindow ? ` ${trip.careWindow}` : ""}, or a family-together plan`, "careCheck")}
          {text("Quote checked on", "quoteDate", "date")}
          {area("Evidence: references, inclusions, expiry", "proof", true)}
        </div>

        <h3>Children, plans &amp; entry</h3>
        <div className="dialoggrid two">
          {area("Kids club · ages, hours, rules", "club")}
          {area("In-room sitter · coverage and verification", "sitter")}
          {choose("Childcare evidence", "care", ["Needs verification", "Club listed", "Babysitting listed", "Written quote received", "Verified by me"])}
          {text("Additional booking / provider link", "extraUrl", "url")}
          {area(event ? "Event plan & restrictions" : "Activities and plan", "event", true)}
          {text("Event / activity link", "eventUrl", "url")}
          {text("Visa authority link", "visaUrl", "url")}
          {area("Visa requirements (verify every traveler)", "visa", true)}
          {area("Flight or transfer details", "route", true)}
          {choose("Quote / decision status", "status", ["Estimate", "Quote requested", "Quote received", "Not viable"])}
          {area("Notes: quote references, occupancy, cancellation policy", "notes", true, 4)}
        </div>
      </div>
      <div className="dialogfoot">
        <div>
          <div className="tiny">Estimated total</div>
          <div className="bigcost">{money(c.total)} · {c.choice}</div>
          {error && <p className="fielderror" role="alert">{error}</p>}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="secondary danger" onClick={() => confirm("Remove this destination from this trip only?") && onRemove()}>Remove</button>
          <button className="primary" onClick={submit}>Save changes</button>
        </div>
      </div>
    </dialog>
  );
}
