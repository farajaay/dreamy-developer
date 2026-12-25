// Pure trip-planner logic: types, cost model, evidence checks and validation.
// Shared by the server (validation) and the browser (live totals). No I/O here.

export type Pair = [couple: number, family: number];

/** One catalogue entry (destinations.json) or a trip's own custom destination. */
export type Destination = {
  id: string;
  city: string;
  country: string;
  code: string;
  type: string;
  theme: string;
  region: string;
  tag: string;
  hotel: string;
  hotelUrl: string;
  club: string;
  sitter: string;
  care: string;
  visa: string;
  visaUrl: string;
  extraUrl: string;
  event: string;
  eventUrl: string;
  eventSource: string;
  holiday: string;
  holidayUrl: string;
  route: string;
  mode: string;
  /** Per person round trip: [Dammam, Bahrain]. */
  air: Pair;
  janAir: Pair;
  /** Remaining pairs are [couple, family]. */
  room: Pair;
  jan: Pair;
  food: Pair;
  eventCost: Pair;
  holidayEvent: Pair;
  local: Pair;
  visaCost: Pair;
  careCost: number;
};

export const COST_KEYS = [
  "flightD", "flightB", "hotelRate", "rooms", "meal", "eventCost",
  "transferD", "transferB", "childcare", "visains", "extras", "buffer",
] as const;
export const CHECK_KEYS = [
  "costCheck", "hotelCheck", "visaCheck", "eventCheck", "careCheck",
] as const;
export const TEXT_KEYS = [
  "city", "country", "code", "hotel", "hotelUrl", "flightDUrl", "flightBUrl",
  "travelMode", "proof", "club", "sitter", "care", "extraUrl", "event",
  "eventUrl", "visaUrl", "visa", "route", "status", "quoteDate", "notes",
] as const;

export type CostKey = (typeof COST_KEYS)[number];
export type CheckKey = (typeof CHECK_KEYS)[number];
export type TextKey = (typeof TEXT_KEYS)[number];
export type Option = Record<CostKey, number> &
  Record<CheckKey | TextKey, string> & {
    id: string;
    theme: string;
    region: string;
    tag: string;
    eventSource: string;
    gateStamp: string;
  };
export type Override = Partial<Record<CostKey, number>> &
  Partial<Record<CheckKey | TextKey | "gateStamp", string>>;

export type ChecklistItem = {
  id: string;
  text: string;
  done: boolean;
  /** Only shown when the trip has children / needs event-night childcare. */
  needs?: "children" | "care";
};

export type Trip = {
  version: 2;
  id: string;
  title: string;
  icon: string;
  /** "event" = built around one key date; "holiday" = ordinary break pricing. */
  kind: "event" | "holiday";
  keyDate: string;
  keyDateLabel: string;
  careWindow: string;
  start: string;
  end: string;
  adults: number;
  children: number;
  childAges: string;
  budget: number;
  origin: "best" | "DMM" | "BAH";
  notice: string;
  reference: string;
  sources: { label: string; url: string }[];
  reasons: Record<string, string>;
  notes: string;
  choice: string;
  checks: ChecklistItem[];
  short: string[];
  overrides: Record<string, Override>;
  custom: Destination[];
  removed: string[];
  archived: boolean;
  updatedAt: string;
  /** Scenario id in a version-1 Trip Atlas backup, used when importing one. */
  legacyId: string;
};

export const REGIONS: [string, string][] = [
  ["nearby", "Gulf & nearby"],
  ["caucasus", "Caucasus / Central Asia"],
  ["asia", "Asia & islands"],
  ["europe", "Europe"],
  ["other", "Other / custom"],
];

const DEFAULT_CHECKS: [string, ChecklistItem["needs"]?][] = [
  ["Confirm passport validity and visa eligibility for every traveler"],
  ["Get exact round-trip quotes including baggage, crossing and parking"],
  ["Get written room occupancy, taxes, meals and event policy"],
  ["Verify kids club ages, supervision and hours", "children"],
  ["Get written childcare coverage for the requested hours and total fee", "care"],
  ["Confirm event access, age restrictions and cancellation terms"],
  ["Confirm medical and travel insurance"],
  ["Check refund terms and record quote references"],
];

const DAY = 86_400_000;
export const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

export const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
};
export const money = (n: number) => "SAR " + Math.round(n).toLocaleString("en-US");
export const isDate = (v: unknown): v is string =>
  typeof v === "string" && /^20\d\d-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v));
export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
export const nights = (t: Pick<Trip, "start" | "end">) =>
  Math.max(1, Math.round((Date.parse(t.end) - Date.parse(t.start)) / DAY) || 1);
export const safeUrl = (s: string): string | null => {
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
};
export const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48).replace(/-+$/, "");

export const careNeeded = (t: Trip) => t.children > 0 && t.kind === "event";

/** Catalogue defaults for this trip's party size and season. */
export function baseOption(d: Destination, t: Trip): Option {
  const holiday = t.kind === "holiday";
  const family = t.children > 0;
  const i = family ? 1 : 0;
  const air = holiday ? d.janAir : d.air;
  return {
    id: d.id, theme: d.theme, region: d.region, tag: d.tag,
    eventSource: d.eventSource, gateStamp: "",
    city: d.city, country: d.country, code: d.code,
    hotel: d.hotel, hotelUrl: d.hotelUrl,
    club: d.club, sitter: d.sitter, care: d.care,
    visa: d.visa, visaUrl: d.visaUrl, extraUrl: d.extraUrl,
    event: holiday ? d.holiday : d.event,
    eventUrl: holiday ? d.holidayUrl || d.eventUrl : d.eventUrl,
    route: d.route, travelMode: d.mode,
    flightD: air[0], flightB: air[1],
    hotelRate: (holiday ? d.jan : d.room)[i], rooms: 1, meal: d.food[i],
    eventCost: (holiday ? d.holidayEvent : d.eventCost)[i],
    transferD: d.local[i], transferB: d.local[i] + 220,
    childcare: family && !holiday ? d.careCost : 0,
    visains: d.visaCost[i], extras: 0, buffer: 8,
    status: "Estimate", quoteDate: "", notes: "", proof: "",
    flightDUrl: "", flightBUrl: "",
    costCheck: "Unverified", hotelCheck: "Unverified", visaCheck: "Unverified",
    eventCheck: "Unverified", careCheck: "Unverified",
  };
}

export function tripOptions(catalogue: Destination[], t: Trip): Option[] {
  return [...catalogue, ...t.custom]
    .filter((d) => !t.removed.includes(d.id))
    .map((d) => ({ ...baseOption(d, t), ...t.overrides[d.id] }));
}

export function totals(o: Option, t: Trip) {
  const pax = t.adults + t.children;
  const D = o.flightD * pax + o.transferD;
  const B = o.flightB * pax + o.transferB;
  const choice =
    o.travelMode === "Road" ? "Road" : t.origin !== "best" ? t.origin : D <= B ? "DMM" : "BAH";
  const flight = choice === "Road" ? 0 : (choice === "DMM" ? o.flightD : o.flightB) * pax;
  const transfer = choice === "BAH" ? o.transferB : o.transferD;
  const hotel = o.hotelRate * o.rooms * nights(t);
  const meals = o.meal * nights(t);
  const rest = hotel + meals + o.eventCost + o.childcare + o.visains + o.extras;
  const factor = 1 + o.buffer / 100;
  const sub = flight + transfer + rest;
  return {
    choice, flight, hotel, meals, transfer,
    event: o.eventCost, care: o.childcare, visa: o.visains, extras: o.extras,
    buffer: sub * (o.buffer / 100),
    total: sub * factor,
    allD: (rest + D) * factor,
    allB: (rest + B) * factor,
  };
}

/** Confirmations hold only for the dates, party and route they were made for. */
export const stamp = (t: Trip) =>
  JSON.stringify([t.start, t.end, t.adults, t.children, t.childAges, t.origin]);
export const isCurrent = (o: Option, t: Trip) =>
  o.gateStamp === stamp(t) && !!o.quoteDate && !!o.proof.trim();
export const confirmed = (o: Option, key: CheckKey, t: Trip) =>
  isCurrent(o, t) && o[key] === "Confirmed";

export function assess(o: Option, t: Trip) {
  const c = totals(o, t);
  const gaps: string[] = [];
  if (!confirmed(o, "costCheck", t)) gaps.push("All-in quote");
  if (!confirmed(o, "hotelCheck", t)) gaps.push("Hotel");
  if (!confirmed(o, "visaCheck", t)) gaps.push("Entry / visa");
  if (t.kind === "event" && t.keyDate && (t.start > t.keyDate || t.end <= t.keyDate))
    gaps.push("Trip misses the key date");
  if (!confirmed(o, "eventCheck", t)) gaps.push(t.kind === "event" ? "Event access" : "Activities");
  if (careNeeded(t) && !confirmed(o, "careCheck", t)) gaps.push("Childcare");
  const over = c.total > t.budget;
  return { c, gaps, over, ready: !over && gaps.length === 0 };
}

/**
 * What to store after editing: only what differs from the catalogue, so later
 * changes to party size still flow through. Once anything is confirmed, every
 * cost is pinned to the figures that were confirmed.
 */
export function toOverride(edited: Option, d: Destination, t: Trip): Override {
  const base = baseOption(d, t);
  const pinned = CHECK_KEYS.some((k) => edited[k] === "Confirmed");
  const out: Record<string, string | number> = { gateStamp: stamp(t) };
  for (const k of COST_KEYS) if (pinned || edited[k] !== base[k]) out[k] = edited[k];
  for (const k of [...CHECK_KEYS, ...TEXT_KEYS]) if (edited[k] !== base[k]) out[k] = edited[k];
  return out as Override;
}

export const visibleChecks = (t: Trip) =>
  t.checks.filter((c) =>
    c.needs === "care" ? careNeeded(t) : c.needs === "children" ? t.children > 0 : true,
  );

export function blankDestination(id: string): Destination {
  return normaliseDestination({
    id, city: "New destination", hotel: "Hotel candidate", type: "Custom", region: "other",
    care: "Needs verification", club: "Not verified", sitter: "Not verified",
    visa: "Verify current requirements", event: "Verify current programme",
    holiday: "Add activities", route: "Verify flights and transfers",
  });
}

export function newTrip(input: Partial<Trip> & { id: string; title: string }): Trip {
  return normaliseTrip({
    checks: DEFAULT_CHECKS.map(([text, needs], i) => ({ id: `c${i + 1}`, text, needs, done: false })),
    ...input,
  });
}

/* ---------- Validation: everything read from files or requests goes through here ---------- */

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {};
const str = (v: unknown, fallback = "", max = 8000) =>
  typeof v === "string" ? v.slice(0, max) : fallback;
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v.slice(0, 500) : []);
const strings = (v: unknown) => [
  ...new Set(list(v).filter((x): x is string => typeof x === "string" && x.length > 0)),
];
const entries = (v: unknown) =>
  Object.entries(obj(v)).filter(([k]) => k !== "__proto__" && k !== "constructor");
const pair = (v: unknown, fallback: Pair = [0, 0]): Pair =>
  Array.isArray(v) ? [num(v[0]), num(v[1])] : fallback;

export function normaliseDestination(input: unknown): Destination {
  const d = obj(input);
  return {
    id: str(d.id, "", 80), city: str(d.city, "Unnamed", 120), country: str(d.country),
    code: str(d.code, "", 8), type: str(d.type), theme: str(d.theme, "city"),
    region: REGIONS.some(([r]) => r === d.region) ? String(d.region) : "other",
    tag: str(d.tag), hotel: str(d.hotel), hotelUrl: str(d.hotelUrl),
    club: str(d.club), sitter: str(d.sitter), care: str(d.care, "Needs verification"),
    visa: str(d.visa), visaUrl: str(d.visaUrl), extraUrl: str(d.extraUrl),
    event: str(d.event), eventUrl: str(d.eventUrl), eventSource: str(d.eventSource),
    holiday: str(d.holiday), holidayUrl: str(d.holidayUrl), route: str(d.route),
    mode: str(d.mode, "Flight"),
    air: pair(d.air), janAir: pair(d.janAir), room: pair(d.room), jan: pair(d.jan),
    food: pair(d.food), eventCost: pair(d.eventCost), holidayEvent: pair(d.holidayEvent, [300, 500]),
    local: pair(d.local), visaCost: pair(d.visaCost, [150, 250]), careCost: num(d.careCost),
  };
}

function normaliseOverride(input: unknown): Override {
  const o = obj(input);
  const out: Record<string, string | number> = {};
  for (const k of COST_KEYS) if (o[k] !== undefined) out[k] = num(o[k]);
  for (const k of [...CHECK_KEYS, ...TEXT_KEYS, "gateStamp"])
    if (typeof o[k] === "string") out[k] = str(o[k]);
  return out as Override;
}

export function normaliseTrip(input: unknown): Trip {
  const t = obj(input);
  const start = isDate(t.start) ? t.start : new Date().toISOString().slice(0, 10);
  const end = isDate(t.end) && t.end > start ? t.end : addDays(start, 4);
  const people = (v: unknown, min: number) => Math.min(20, Math.max(min, Math.round(num(v))));
  return {
    version: 2,
    id: str(t.id, "", 64),
    title: str(t.title, "", 120).trim() || "Untitled trip",
    icon: str(t.icon, "✦", 8) || "✦",
    kind: t.kind === "event" ? "event" : "holiday",
    keyDate: isDate(t.keyDate) ? t.keyDate : "",
    keyDateLabel: str(t.keyDateLabel, "", 120),
    careWindow: str(t.careWindow, "", 120),
    start, end,
    adults: people(t.adults ?? 2, 1),
    children: people(t.children, 0),
    childAges: str(t.childAges, "", 80),
    budget: num(t.budget),
    origin: t.origin === "DMM" || t.origin === "BAH" ? t.origin : "best",
    notice: str(t.notice), reference: str(t.reference),
    sources: list(t.sources).map((s) => ({ label: str(obj(s).label), url: str(obj(s).url) })),
    reasons: Object.fromEntries(entries(t.reasons).map(([k, v]) => [k, str(v)])),
    notes: str(t.notes, "", 20000),
    choice: str(t.choice),
    checks: list(t.checks).map((c, i) => {
      const { id, text, done, needs } = obj(c);
      return {
        id: str(id) || `c${i + 1}`, text: str(text), done: done === true,
        ...(needs === "children" || needs === "care" ? { needs } : {}),
      };
    }),
    short: strings(t.short),
    overrides: Object.fromEntries(entries(t.overrides).map(([k, v]) => [k, normaliseOverride(v)])),
    custom: list(t.custom).map(normaliseDestination).filter((d) => d.id),
    removed: strings(t.removed),
    archived: t.archived === true,
    updatedAt: str(t.updatedAt, "", 40),
    legacyId: str(t.legacyId, "", 40),
  };
}

/** Overlay one scenario from a version-1 browser backup onto its trip file. */
export function applyLegacy(trip: Trip, input: unknown): Trip {
  const old = obj(input);
  const done = list(old.checks);
  const merged = normaliseTrip({
    ...trip,
    ...Object.fromEntries(
      ["start", "end", "adults", "children", "budget", "origin", "childAges", "notes",
        "choice", "short", "overrides", "custom", "removed"]
        .filter((k) => old[k] !== undefined)
        .map((k) => [k, old[k]]),
    ),
    checks: trip.checks.map((c, i) => ({ ...c, done: done[i] === true })),
  });
  // v1 stamps also carried the scenario id; re-issue those that are still valid.
  const v1Stamp = JSON.stringify([trip.legacyId, ...JSON.parse(stamp(merged))]);
  for (const o of Object.values(merged.overrides))
    if (o.gateStamp === v1Stamp) o.gateStamp = stamp(merged);
  return merged;
}
